import express from 'express';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { chapters } from '../src/campaign.js';
import { applyGear, awardBattle, awardSolve, newProgress } from '../src/game.js';
import { languageNames } from '../src/languages.js';
import { grade, nativeLanguages } from './grading.js';

const app = express();
const deriveKey = promisify(scrypt);
const sessionLifetime = 60 * 60 * 24 * 30;
const cookieName = 'tidebyte_session';
const cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.TIDEBYTE_SECURE_COOKIE === '1', path: '/' };
const databasePath = resolve(process.env.TIDEBYTE_DB ?? 'data/tidebyte.db');
mkdirSync(dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY,
    username TEXT UNIQUE COLLATE NOCASE NOT NULL,
    password TEXT NOT NULL,
    progress TEXT NOT NULL,
    score INTEGER NOT NULL DEFAULT 0,
    score_time INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS players_ranking ON players(score DESC, score_time ASC, username ASC);
`);

const userByName = db.prepare('SELECT * FROM players WHERE username = ?');
const createPlayer = db.prepare('INSERT INTO players(username, password, progress) VALUES (?, ?, ?)');
const deletePlayer = db.prepare('DELETE FROM players WHERE id = ?');
const createSession = db.prepare('INSERT INTO sessions(token, player_id, expires) VALUES (?, ?, ?)');
const sessionUser = db.prepare('SELECT players.* FROM players JOIN sessions ON sessions.player_id = players.id WHERE sessions.token = ? AND sessions.expires > ?');
const deleteSession = db.prepare('DELETE FROM sessions WHERE token = ? OR expires <= ?');
const save = db.prepare('UPDATE players SET progress = ?, score = ?, score_time = ? WHERE id = ?');
const readRanking = db.prepare('SELECT username, score FROM players WHERE score > 0 ORDER BY score DESC, score_time, username LIMIT 50');

function sessionHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionToken(request) {
  const raw = request.get('cookie')?.split(/;\s*/).find((value) => value.startsWith(cookieName + '='));
  return raw?.slice(cookieName.length + 1) ?? '';
}

function getPlayer(request) {
  const token = sessionToken(request);
  return token ? sessionUser.get(sessionHash(token), Date.now()) : undefined;
}

function publicPlayer(player) {
  return player ? { username: player.username, progress: JSON.parse(player.progress) } : null;
}

function startSession(request, response, player) {
  deleteSession.run(sessionHash(sessionToken(request)), Date.now());
  const token = randomBytes(32).toString('base64url');
  createSession.run(sessionHash(token), player.id, Date.now() + sessionLifetime * 1000);
  response.cookie(cookieName, token, { ...cookie, maxAge: sessionLifetime * 1000 });
  response.json({ player: publicPlayer(player) });
}

function updatePlayer(player, update) {
  const progress = JSON.parse(player.progress);
  if (!update(progress)) return null;
  progress.revision = (progress.revision ?? 0) + 1;
  const score = progress.solved.length + progress.battles.length;
  save.run(JSON.stringify(progress), score, score === player.score ? player.score_time : Date.now(), player.id);
  return { username: player.username, progress };
}

app.disable('x-powered-by');
app.use('/api', express.json({ limit: '48kb' }), (request, response, next) => {
  response.set('Cache-Control', 'no-store');
  if (request.method === 'POST' && !request.is('application/json')) {
    return response.status(415).json({ error: 'Use a JSON request.' });
  }
  next();
});

const nativeRunners = await nativeLanguages();
app.get('/api/profile', (request, response) => response.json({
  player: publicPlayer(getPlayer(request)),
  languages: ['javascript', ...nativeRunners],
}));
app.get('/api/leaderboard', (_request, response) => response.json({ players: readRanking.all() }));

let authJobs = 0;
app.post('/api/auth/:action', async (request, response) => {
  const { action } = request.params;
  if (action === 'logout') {
    deleteSession.run(sessionHash(sessionToken(request)), Date.now());
    response.clearCookie(cookieName, cookie);
    return response.json({ player: null });
  }
  if (!['register', 'login', 'delete'].includes(action)) return response.sendStatus(404);
  const { username, password } = request.body ?? {};
  if ((action !== 'delete' && (typeof username !== 'string' || !/^[a-zA-Z0-9_-]{3,24}$/.test(username))) ||
      typeof password !== 'string' || password.length < 10 || password.length > 128) {
    return response.status(400).json({ error: 'Use a 3–24 character username (letters, numbers, underscore or hyphen) and a 10–128 character password.' });
  }
  if (authJobs >= 4) return response.status(429).json({ error: 'Too many requests. Try again shortly.' });
  authJobs += 1;
  try {
    let player = action === 'delete' ? getPlayer(request) : userByName.get(username);
    if (action === 'register') {
      if (player) return response.status(409).json({ error: 'That username is already taken.' });
      const salt = randomBytes(16).toString('hex');
      const key = await deriveKey(password, salt, 64);
      if (userByName.get(username)) return response.status(409).json({ error: 'That username is already taken.' });
      createPlayer.run(username, salt + ':' + key.toString('hex'), JSON.stringify(newProgress()));
      player = userByName.get(username);
    } else {
      const [salt, hash] = (player?.password ?? (''.padEnd(32, '0') + ':' + ''.padEnd(128, '0'))).split(':');
      const key = await deriveKey(password, salt, 64);
      if (!timingSafeEqual(key, Buffer.from(hash, 'hex')) || !player) {
        return response.status(401).json({ error: 'The username or password is incorrect.' });
      }
    }
    if (action === 'delete') {
      if (!getPlayer(request)) return response.status(401).json({ error: 'Sign in again to delete your account.' });
      deletePlayer.run(player.id);
      response.clearCookie(cookieName, cookie);
      return response.json({ player: null });
    }
    if (!userByName.get(username)) return response.status(401).json({ error: 'The account no longer exists.' });
    return startSession(request, response, player);
  } finally {
    authJobs -= 1;
  }
});

const challenges = chapters.flatMap(({ challenges }) => challenges);
const gradingJobs = { javascript: 0, native: 0 };
const configuredJobs = Number(process.env.TIDEBYTE_NATIVE_JOBS ?? 1);
const nativeLimit = Number.isInteger(configuredJobs) && configuredJobs > 0 ? configuredJobs : 1;
app.post('/api/grade', async (request, response) => {
  const { id, language, code } = request.body ?? {};
  const challenge = challenges.find((entry) => entry.id === id);
  if (!challenge || !Object.hasOwn(languageNames, language) ||
      typeof code !== 'string' || code.length > 24000 || !code.trim()) {
    return response.status(400).json({ error: 'Choose a challenge and provide a solution of up to 24,000 characters.' });
  }
  if (language !== 'javascript' && !nativeRunners.includes(language)) {
    return response.status(503).json({ error: 'Native grading is unavailable. The server needs the Tidebyte runner image.' });
  }
  const player = getPlayer(request);
  if (player && !awardSolve(JSON.parse(player.progress), id)) {
    return response.status(409).json({ error: 'Complete the prerequisite challenges first.' });
  }
  const pool = language === 'javascript' ? 'javascript' : 'native';
  if (gradingJobs[pool] >= (pool === 'native' ? nativeLimit : 3)) {
    return response.status(429).json({ error: 'The grader is busy. Try again shortly.' });
  }
  gradingJobs[pool] += 1;
  try {
    const result = await grade(challenge, language, code);
    const current = player && getPlayer(request);
    if (current && result.results?.length === challenge.tests.length && result.results.every(({ passed }) => passed)) {
      result.player = updatePlayer(current, (progress) => awardSolve(progress, id));
    }
    return response.json(result);
  } finally {
    gradingJobs[pool] -= 1;
  }
});

app.post('/api/progress/:action', (request, response) => {
  const player = getPlayer(request);
  if (!player) return response.status(401).json({ error: 'Sign in to save your progress to your account.' });
  const { action } = request.params;
  const { id, index, moves } = request.body ?? {};
  const updated = updatePlayer(player, (progress) => action === 'battle'
    ? awardBattle(progress, index, moves)
    : applyGear(progress, action, id));
  if (!updated) return response.status(409).json({ error: 'This action is unavailable.' });
  return response.json({ player: updated });
});

app.use('/api', (_request, response) => response.status(404).json({ error: 'Unknown API route.' }));
app.use(express.static(resolve('dist')));
app.use((error, _request, response, _next) => {
  const clientError = error.status === 400 || error.status === 413;
  if (!clientError) console.error(error);
  response.status(clientError ? error.status : 500).json({ error: clientError ? 'Invalid request body.' : 'The server could not complete the request.' });
});

const port = Number(process.env.PORT ?? 3000);
app.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log(`Tidebyte listening on port ${port}. Native languages: ${nativeRunners.join(', ') || 'none'}.`);
});
