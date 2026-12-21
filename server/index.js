import express from 'express';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { findIncident } from '../src/incidents.js';
import { normalizeLab, patchLab, stepOf } from '../src/lab.js';
import { caseAvailable, expeditionAction, expeditionScore } from '../src/expedition.js';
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
  CREATE TABLE IF NOT EXISTS lab_progress (
    player_id INTEGER PRIMARY KEY REFERENCES players(id) ON DELETE CASCADE,
    data TEXT NOT NULL,
    closed INTEGER NOT NULL,
    closed_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS lab_standings ON lab_progress(closed DESC, closed_at ASC);
`);

const userByName = db.prepare('SELECT * FROM players WHERE username = ?');
const createPlayer = db.prepare('INSERT INTO players(username, password, progress) VALUES (?, ?, ?)');
const deletePlayer = db.prepare('DELETE FROM players WHERE id = ?');
const createSession = db.prepare('INSERT INTO sessions(token, player_id, expires) VALUES (?, ?, ?)');
const sessionUser = db.prepare('SELECT players.* FROM players JOIN sessions ON sessions.player_id = players.id WHERE sessions.token = ? AND sessions.expires > ?');
const deleteSession = db.prepare('DELETE FROM sessions WHERE token = ? OR expires <= ?');
const readLab = db.prepare('SELECT * FROM lab_progress WHERE player_id = ?');
// The original closed count remains the ranking column and now includes trial points.
const saveLab = db.prepare(`
  INSERT INTO lab_progress(player_id, data, closed, closed_at) VALUES (?, ?, ?, ?)
  ON CONFLICT(player_id) DO UPDATE SET data = excluded.data, closed = excluded.closed,
    closed_at = CASE WHEN excluded.closed <> lab_progress.closed THEN excluded.closed_at ELSE lab_progress.closed_at END
`);
const readRanking = db.prepare(`
  SELECT players.username, lab_progress.closed AS score,
    (SELECT COUNT(*) FROM json_each(lab_progress.data, '$.records') AS record
      WHERE json_type(record.value, '$.closed') = 'object') AS closed,
    (SELECT COUNT(*) FROM json_each(lab_progress.data, '$.trials')) AS trials
  FROM lab_progress JOIN players ON players.id = lab_progress.player_id
  WHERE lab_progress.closed > 0 ORDER BY lab_progress.closed DESC, lab_progress.closed_at, players.username LIMIT 50
`);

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

function getLab(player) {
  const result = readLab.get(player.id);
  if (!result) return normalizeLab(null);
  try {
    return normalizeLab(JSON.parse(result.data));
  } catch {
    return normalizeLab(null);
  }
}

function publicPlayer(player, lab) {
  return player ? { username: player.username, lab: lab ?? getLab(player) } : null;
}

function startSession(request, response, player) {
  deleteSession.run(sessionHash(sessionToken(request)), Date.now());
  const token = randomBytes(32).toString('base64url');
  createSession.run(sessionHash(token), player.id, Date.now() + sessionLifetime * 1000);
  response.cookie(cookieName, token, { ...cookie, maxAge: sessionLifetime * 1000 });
  response.json({ player: publicPlayer(player) });
}

function saveOutcome(player, current, outcome) {
  if (outcome.lab) {
    saveLab.run(player.id, JSON.stringify(outcome.lab), expeditionScore(outcome.lab), Date.now());
  }
  return { player: publicPlayer(player, outcome.lab ?? current), message: outcome.message, result: outcome.result };
}

function recordAction(player, incident, action, value) {
  const current = getLab(player);
  return saveOutcome(player, current, patchLab(current, incident, action, value));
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
      createPlayer.run(username, salt + ':' + key.toString('hex'), '{}');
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

const gradingJobs = { javascript: 0, native: 0 };
const configuredJobs = Number(process.env.TIDEBYTE_NATIVE_JOBS ?? 1);
const nativeLimit = Number.isInteger(configuredJobs) && configuredJobs > 0 ? configuredJobs : 1;
app.post('/api/grade', async (request, response) => {
  const { id, language, code } = request.body ?? {};
  const challenge = findIncident(id);
  if (!challenge || !Object.hasOwn(languageNames, language) ||
      typeof code !== 'string' || code.length > 24000 || !code.trim()) {
    return response.status(400).json({ error: 'Choose an incident and provide a repair of up to 24,000 characters.' });
  }
  if (language !== 'javascript' && !nativeRunners.includes(language)) {
    return response.status(503).json({ error: 'Native grading is unavailable. The server needs the Tidebyte runner image.' });
  }
  const player = getPlayer(request);
  if (player && stepOf(getLab(player).records[id]) < 2) {
    return response.status(409).json({ error: 'Reproduce and diagnose the incident before submitting a repair.' });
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
      Object.assign(result, recordAction(current, challenge, 'repair', language));
    }
    return response.json(result);
  } finally {
    gradingJobs[pool] -= 1;
  }
});

app.post('/api/lab/:action', async (request, response) => {
  const player = getPlayer(request);
  if (!player) return response.status(401).json({ error: 'Sign in to save your incident log to your account.' });
  const { action } = request.params;
  const { id, value } = request.body ?? {};
  const incident = findIncident(id);
  if (!incident || !['probe', 'diagnose', 'debrief'].includes(action)) {
    return response.status(400).json({ error: 'Choose an available incident action.' });
  }
  if (!caseAvailable(getLab(player), id)) {
    return response.status(409).json({ error: 'Unlock this sector on the station map first.' });
  }
  if (action === 'probe') {
    if (!Number.isInteger(value) || !incident.probes[value]) {
      return response.status(400).json({ error: 'Choose a probe for this incident.' });
    }
    if (gradingJobs.javascript >= 3) return response.status(429).json({ error: 'The lab is busy. Try again shortly.' });
    gradingJobs.javascript += 1;
    try {
      const result = await grade({ ...incident, tests: [incident.probes[value]] }, 'javascript', incident.starter);
      if (!result.results?.[0]) return response.status(500).json({ error: 'The probe could not run. Try again shortly.' });
      const current = getPlayer(request);
      if (!current) return response.status(401).json({ error: 'Sign in again to save this probe.' });
      return response.json(recordAction(current, incident, action, { index: value, ...result.results[0] }));
    } finally {
      gradingJobs.javascript -= 1;
    }
  }
  if (action === 'debrief' && (!value || typeof value !== 'object')) {
    return response.status(400).json({ error: 'Choose a safeguard for this incident.' });
  }
  return response.json(recordAction(player, incident, action, value));
});

app.post('/api/expedition/:action', (request, response) => {
  const player = getPlayer(request);
  if (!player) return response.status(401).json({ error: 'Sign in to save your expedition progress.' });
  const { action } = request.params;
  const { id, strategy } = request.body ?? {};
  if (!['buy', 'equip', 'trial'].includes(action) || typeof id !== 'string') {
    return response.status(400).json({ error: 'Choose an available expedition action.' });
  }
  const current = getLab(player);
  return response.json(saveOutcome(player, current, expeditionAction(current, action, id, strategy)));
});

app.use('/api', (_request, response) => response.status(404).json({ error: 'Unknown API route.' }));
app.use(express.static(resolve('dist')));
app.use((error, _request, response, _next) => {
  const clientError = error.status === 400 || error.status === 413;
  if (!clientError) console.error(error);
  response.status(clientError ? error.status : 500).json({ error: clientError ? 'Invalid request body.' : 'The server could not complete the request.' });
});

const configuredPort = Number(process.env.PORT ?? 3000);
const port = Number.isInteger(configuredPort) && configuredPort >= 0 && configuredPort <= 65535
  ? configuredPort : 3000;
app.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log(`Tidebyte listening on port ${port}. Native languages: ${nativeRunners.join(', ') || 'none'}.`);
});
