import book from 'lucide/icons/book-open.svg?raw';
import trophy from 'lucide/icons/trophy.svg?raw';
import user from 'lucide/icons/user-round.svg?raw';
import check from 'lucide/icons/check.svg?raw';
import code from 'lucide/icons/code-xml.svg?raw';
import coins from 'lucide/icons/coins.svg?raw';
import compass from 'lucide/icons/compass.svg?raw';
import crown from 'lucide/icons/crown.svg?raw';
import flame from 'lucide/icons/flame.svg?raw';
import lamp from 'lucide/icons/lamp.svg?raw';
import library from 'lucide/icons/library-big.svg?raw';
import lock from 'lucide/icons/lock-keyhole.svg?raw';
import map from 'lucide/icons/map.svg?raw';
import pack from 'lucide/icons/backpack.svg?raw';
import play from 'lucide/icons/play.svg?raw';
import settings from 'lucide/icons/settings.svg?raw';
import shield from 'lucide/icons/shield.svg?raw';
import sparkles from 'lucide/icons/sparkles.svg?raw';
import store from 'lucide/icons/store.svg?raw';
import swords from 'lucide/icons/swords.svg?raw';
import x from 'lucide/icons/x.svg?raw';
import { chapters, challengeCount, equipment } from './campaign.js';
import { defaultTitle, storageKey } from './brand.js';
import { request } from './api.js';
import { encodeInput, inputGuide, languageNames, starter } from './languages.js';
import { applyGear, awardBattle, awardSolve, canFight, chapterOpen, itemAvailable, newProgress, nextIntent, playerStats, rivals, startBattle, tactics, takeTurn } from './game.js';
import './style.css';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const icons = {
  check, 'code-xml': code, coins, compass, crown, flame, lamp, 'library-big': library,
  lock, map, pack, play, settings, shield, sparkles, store, swords, x, book, trophy, user,
};
const icon = (name) => icons[name].replace('<svg', '<svg aria-hidden="true" focusable="false"');
const escape = (text) => String(text).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const format = (value) => escape(JSON.stringify(value) ?? 'undefined');

const state = { ...newProgress(), title: '', drafts: {}, languages: {} };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  Object.assign(state, saved);
  if (saved && !Array.isArray(saved.battles)) {
    state.battles = chapters.flatMap(({ encounter }, index) => state.solved.includes(encounter.challenge) ? [index] : []);
    const item = equipment.find(({ id }) => id === saved.equipped);
    state.equipped = item ? { [item.slot]: item.id } : {};
  }
} catch {
  // Practice can continue for the current session without local storage.
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // An unavailable storage quota does not interrupt practice.
  }
}

const allChallenges = chapters.flatMap((chapter) => chapter.challenges.map((item) => ({ ...item, chapter })));
const isSolved = (id) => progress.solved.includes(id);
const isOpen = (index) => chapterOpen(progress, index);
const isEncounter = (challenge) => challenge.id === challenge.chapter.encounter.challenge;
const encounterOpen = (chapter) => chapter.challenges.slice(0, -1).every(({ id }) => isSolved(id));
const campaignComplete = () => progress.battles.length === chapters.length;
const title = () => state.title || defaultTitle;
const chapterCount = (chapter) => chapter.challenges.filter(({ id }) => isSolved(id)).length;
const levelCount = challengeCount + chapters.length;
const completed = () => progress.solved.length + progress.battles.length;
let progress = state;
let player = null;
let serverAvailable = false;
let languages = ['javascript'];
const activeLanguage = (id) => languages.includes(state.languages[id]) ? state.languages[id] : 'javascript';
const currentChapter = () => chapters.findLastIndex((_, index) => isOpen(index));
let selectedChapter = currentChapter();
let battle;
let editor;
let worker;
let runTimer;
let remoteRun = false;
let toastTimer;

function adoptPlayer(account) {
  if (account && account.username === player?.username &&
      (account.progress.revision ?? 0) < (progress.revision ?? 0)) return;
  player = account;
  progress = account?.progress ?? state;
}

function refreshBalance() {
  document.querySelector('.gold span').textContent = progress.gold;
}

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function getRoute() {
  const [page, id] = location.hash.slice(1).split('/');
  if (['inventory', 'merchant', 'journal', 'leaderboard'].includes(page)) return { page };
  if (['challenge', 'battle'].includes(page)) return { page, id };
  return { page: 'campaign' };
}

function header(page) {
  const nav = [
    ['campaign', 'Campaign', 'map'],
    ['inventory', 'Inventory', 'pack'],
    ['merchant', 'Merchant', 'store'],
    ['journal', 'Journal', 'book'],
    ['leaderboard', 'Leaderboard', 'trophy'],
  ];
  return `<header class="top"><div class="top-inner">
    <a class="brand" href="#campaign"><span class="brand-symbol">${icon('compass')}</span><span>${escape(title())}</span></a>
    <nav class="nav" aria-label="Main navigation">${nav.map(([route, label, graphic]) => {
      const current = page === route || (['challenge', 'battle'].includes(page) && route === 'campaign');
      return `<a class="${current ? 'active' : ''}" href="#${route}" ${current ? 'aria-current="page"' : ''}>${icon(graphic)} ${label}</a>`;
    }).join('')}</nav>
    <div class="top-actions"><span class="gold" title="Gold balance">${icon('coins')} <span>${progress.gold}</span></span>
    ${serverAvailable ? `<button class="icon-button" data-action="account" aria-label="${player ? 'Player account' : 'Sign in'}" title="${escape(player?.username ?? 'Sign in')}">${icon('user')}</button>` : ''}
    <button class="icon-button" data-action="settings" aria-label="Settings">${icon('settings')}</button></div>
  </div></header>`;
}

function sidebar() {
  return `<aside class="sidebar">
    <h2 class="small-heading">Campaign route</h2>
    <div class="chapter-list">
      ${chapters.map((chapter, index) => {
        const active = selectedChapter === index;
        const unlocked = isOpen(index);
        return `<button class="chapter-nav ${active ? 'current' : ''}" data-action="chapter" data-index="${index}"
          ${unlocked ? '' : 'disabled'} ${active ? 'aria-current="step"' : ''}>
          <span class="chapter-icon">${icon(chapter.icon)}</span>
          <span class="chapter-nav-text"><strong>${chapter.name}</strong><span>${chapter.topic}</span></span>
          ${!unlocked ? icon('lock') : progress.battles.includes(index) ? icon('check') : '<span class="chapter-dot"></span>'}
        </button>`;
      }).join('')}
    </div>
    <div class="progress-card">
      <p><span>${icon('compass')} Expedition progress</span><strong>${completed()}/${levelCount}</strong></p>
      <progress value="${completed()}" max="${levelCount}" aria-label="Campaign challenges completed"></progress>
      <span>${campaignComplete() ? 'The coast is safe again.' : 'Complete challenges to open new chapters.'}</span>
    </div>
  </aside>`;
}

function campaign() {
  const chapter = chapters[selectedChapter];
  const regular = chapter.challenges.slice(0, -1);
  const done = progress.battles.includes(selectedChapter);
  const unlocked = encounterOpen(chapter);
  const canBattle = canFight(progress, selectedChapter);
  const nextChallenge = regular.find(({ id }) => !isSolved(id)) ?? chapter.challenges.at(-1);
  const nextRoute = canBattle ? `battle/${selectedChapter}` : `challenge/${nextChallenge.id}`;
  return `<main class="shell campaign-shell">
    ${sidebar()}
    <div class="campaign-content">
      <section class="hero">
        <div class="hero-copy">
          <div class="eyebrow">${icon(chapter.icon)} Chapter ${['I', 'II', 'III'][selectedChapter]}</div>
          <h1>${chapter.name}</h1>
          <p>${chapter.description}</p>
          ${done
            ? `<span class="complete-label">${icon('check')} Chapter complete</span>`
            : `<a class="button primary" href="#${nextRoute}">${icon('play')} ${chapterCount(chapter) ? 'Continue quest' : 'Begin quest'}</a>`}
        </div>
      </section>
      <section class="challenges" aria-labelledby="challenges-title">
        <div class="section-heading"><div><h2 id="challenges-title">Chapter challenges</h2><p>Write solutions to earn gold and unlock the encounter.</p></div>
          <span class="section-count">${regular.filter(({ id }) => isSolved(id)).length} of ${regular.length} solved</span></div>
        <div class="challenge-list">
          ${regular.map((challenge) => `<a class="challenge-row" href="#challenge/${challenge.id}">
            <span class="challenge-icon ${isSolved(challenge.id) ? 'solved' : ''}">${icon(isSolved(challenge.id) ? 'check' : 'code-xml')}</span>
            <span class="challenge-name"><strong>${challenge.title}</strong><span>${challenge.topic}</span></span>
            <span class="difficulty ${challenge.level.toLowerCase()}">${challenge.level}</span>
            <span class="reward">${icon('coins')} ${challenge.reward}</span>
            <span class="challenge-open">${icon('play')}</span>
          </a>`).join('')}
        </div>
      </section>
      <section class="encounter">
        <span class="encounter-icon">${icon('swords')}</span>
        <div><p class="eyebrow">Chapter encounter</p><h2>${chapter.encounter.name}</h2><p>${chapter.encounter.description}</p></div>
        ${unlocked
          ? `<a class="button secondary" href="#${canBattle ? `battle/${selectedChapter}` : `challenge/${chapter.encounter.challenge}`}">${icon(done ? 'check' : 'swords')} ${done ? 'Replay battle' : canBattle ? 'Enter battle' : 'Solve encounter puzzle'}</a>`
          : `<span class="locked">${icon('lock')} Locked</span>`}
      </section>
    </div>
  </main>`;
}

function challengePage(challenge) {
  const test = challenge.tests[0];
  const language = activeLanguage(challenge.id);
  const isJavaScript = language === 'javascript';
  const battleLink = isEncounter(challenge) && isSolved(challenge.id)
    ? `<a class="button secondary battle-link" href="#battle/${chapters.indexOf(challenge.chapter)}">${icon('swords')} Enter battle</a>`
    : '';
  return `<main class="shell editor-page">
    <a class="back" href="#campaign">${icon('map')} Back to campaign</a>
    <div class="editor-grid">
      <section class="problem panel">
        <p class="eyebrow">${icon(isEncounter(challenge) ? 'swords' : challenge.chapter.icon)} ${challenge.chapter.name}</p>
        <h1>${challenge.title}</h1>
        <div class="problem-tags"><span class="difficulty ${challenge.level.toLowerCase()}">${challenge.level}</span><span>${challenge.topic}</span><span class="reward">${icon('coins')} ${challenge.reward} gold</span></div>
        <p>${challenge.description}</p>
        <h2>Example</h2>
        <pre><code>${isJavaScript ? `${challenge.functionName}(${test.args.map(format).join(', ')})` : `Input\n${escape(encodeInput(test.args))}`}\n→ ${format(test.expected)}</code></pre>
        <p class="muted">${isJavaScript ? 'Return a value from the provided function.' : escape(inputGuide(challenge))}</p>
        <p class="muted">The grader checks ${challenge.tests.length} cases, including the example.</p>
        <div id="battle-link">${battleLink}</div>
      </section>
      <section class="workspace-editor panel" aria-label="Solution workspace">
        <div class="editor-head"><span>${icon('code-xml')} Solution</span>
          <select aria-label="Programming language" id="language">${languages.map((id) => `<option value="${id}" ${language === id ? 'selected' : ''}>${languageNames[id]}</option>`).join('')}</select>
        </div>
        <div id="code-editor" aria-label="${languageNames[language]} solution"></div>
        <div class="editor-actions">
          <button type="button" class="button secondary" data-action="reset-code">Reset code</button>
          <button type="button" class="button primary" data-action="run">${icon('play')} Run tests</button>
        </div>
        <div class="test-output" id="test-output" aria-live="polite">${isSolved(challenge.id) ? 'Challenge completed. You can run your solution again.' : 'Run your solution to see the test results.'}</div>
      </section>
    </div>
  </main>`;
}

function gearPage(page) {
  const shopping = page === 'merchant';
  const items = shopping ? equipment.filter((item) => itemAvailable(progress, item))
    : equipment.filter(({ id }) => progress.owned.includes(id));
  return `<main class="shell gear-page">
    <div class="page-heading"><p class="eyebrow">${icon(shopping ? 'store' : 'pack')} Expedition gear</p>
    <h1>${shopping ? 'The Merchant' : 'Inventory'}</h1>
    <p>${shopping ? 'Trade gold earned on the coast for expedition gear.' : 'Equip a souvenir from your expedition.'}</p></div>
    ${!shopping ? statsStrip(playerStats(progress)) : ''}
    ${items.length ? `<div class="gear-grid">${items.map((item) => {
      const owned = progress.owned.includes(item.id);
      const equipped = progress.equipped[item.slot] === item.id;
      const action = shopping ? 'buy' : 'equip';
      const disabled = shopping ? owned || progress.gold < item.price : false;
      const label = shopping ? (owned ? 'Owned' : `Buy for ${item.price} gold`) : (equipped ? 'Unequip' : 'Equip');
      return `<article class="panel gear-item"><span class="encounter-icon">${icon(item.icon)}</span><h2>${item.name}</h2>
        <p>${item.description}</p><p class="gear-bonus">${item.slot} · ${Object.entries(item.bonuses).map(([key, value]) => `+${value} ${key}`).join(' · ')}</p><button class="button secondary" data-action="${action}" data-id="${item.id}" ${disabled ? 'disabled' : ''}>${label}</button>
      </article>`;
    }).join('')}</div>` : `<section class="panel empty"><span class="encounter-icon">${icon('pack')}</span><h2>Your pack is empty</h2><a class="button primary" href="#merchant">${icon('store')} Visit the merchant</a></section>`}
  </main>`;
}

function statsStrip(stats) {
  return `<dl class="stat-strip">${Object.entries(stats).map(([stat, value]) =>
    `<div><dt>${stat}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

function battlePage() {
  const { index, enemy, stats, health, enemyHealth, resolve, log, round, saved, saving } = battle;
  const winning = enemyHealth === 0;
  const lost = health === 0;
  const intent = nextIntent(battle);
  const complete = winning || lost;
  return `<main class="shell gear-page battle-page">
    <a class="back" href="#campaign">${icon('map')} Back to campaign</a>
    <div class="page-heading"><p class="eyebrow">${icon('swords')} ${chapters[index].name}</p>
      <h1>${enemy.name}</h1>
      <p>${complete ? (winning ? 'Encounter won.' : 'Your expedition was defeated. You can buy or equip gear and try again.') :
        'Use the enemy’s incoming move to choose when to strike, channel, or brace.'}</p>
    </div>
    <div class="battle-grid">
      <section class="panel combatant"><h2>Your expedition</h2>
        <div><span>Health</span><strong>${health}/${stats.health}</strong></div>
        <progress value="${health}" max="${stats.health}" aria-label="Your health"></progress>
        <p>Resolve ${resolve}/3</p>
      </section>
      <section class="panel combatant"><h2>${enemy.name}</h2>
        <div><span>Health</span><strong>${enemyHealth}/${enemy.health}</strong></div>
        <progress value="${enemyHealth}" max="${enemy.health}" aria-label="Enemy health"></progress>
        <p>${complete ? 'Encounter ended' : `Incoming ${intent.name} · ${intent.kind}`}</p>
      </section>
    </div>
    ${statsStrip(stats)}
    <div class="battle-actions">
      ${complete ? `${winning && !saved ? `<button class="button primary" data-action="record-battle" ${saving ? 'disabled' : ''}>${saving ? 'Saving victory…' : 'Save victory'}</button>` :
        '<a class="button primary" href="#campaign">Return to campaign</a>'}
        <button class="button secondary" data-action="retry-battle" ${saving ? 'disabled' : ''}>Rematch</button>` :
        Object.entries(tactics).map(([id, tactic]) => `<button class="button ${id === 'strike' ? 'primary' : 'secondary'}"
          data-action="turn" data-id="${id}" ${id === 'channel' && !resolve ? 'disabled' : ''} title="${tactic.description}">${tactic.name}</button>`).join('')}
    </div>
    <section class="panel battle-log" aria-live="polite"><h2>Battle log</h2>
      ${round ? `<ol>${log.map((entry) => `<li>${escape(entry)}</li>`).join('')}</ol>` : '<p>Choose a move to start the encounter.</p>'}
    </section>
  </main>`;
}

function journalPage() {
  return `<main class="shell gear-page">
    <div class="page-heading"><p class="eyebrow">${icon('book')} Expedition records</p><h1>Journal</h1>
    <p>Recover a record each time you defeat a chapter encounter.</p></div>
    <div class="gear-grid">${chapters.map((chapter, index) => `<article class="panel gear-item">
      <span class="encounter-icon">${icon(progress.battles.includes(index) ? chapter.icon : 'lock')}</span><h2>${chapter.name}</h2>
      <p>${progress.battles.includes(index) ? chapter.lore : 'Record undiscovered.'}</p>
    </article>`).join('')}</div>
  </main>`;
}

function leaderboardPage() {
  return `<main class="shell gear-page">
    <div class="page-heading"><p class="eyebrow">${icon('trophy')} Expedition standings</p><h1>Leaderboard</h1>
    <p>One point per solved problem and one per defeated encounter. Ties go to the player who reached the score first.</p></div>
    <section class="panel standings" id="standings" aria-live="polite">${serverAvailable ?
      'Loading scores…' : 'Start the Tidebyte server to use the shared leaderboard.'}</section>
  </main>`;
}

function loadLeaderboard() {
  const section = document.querySelector('#standings');
  request('leaderboard').then(({ players }) => {
    if (!section.isConnected) return;
    section.innerHTML = players.length ? `<table><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Score</th></tr></thead>
      <tbody>${players.map(({ username, score }, index) => `<tr><td>${index + 1}</td><td>${escape(username)}</td><td>${score}</td></tr>`).join('')}</tbody></table>` :
      'The first expedition is still underway. Sign in and solve a challenge to appear here.';
  }).catch((error) => { section.textContent = error.message; });
}

function unavailable(label) {
  return `<main class="shell gear-page"><section class="panel empty"><span class="encounter-icon">${icon('lock')}</span>
    <h1>${label} unavailable</h1><a class="button primary" href="#campaign">Return to campaign</a></section></main>`;
}

function render() {
  editor?.destroy();
  editor = undefined;
  stopRun();
  document.title = title();
  const { page, id } = getRoute();
  const challenge = allChallenges.find((entry) => entry.id === id);
  let content;
  if (page === 'challenge') {
    const index = challenge ? chapters.indexOf(challenge.chapter) : -1;
    if (index < 0 || !isOpen(index) || (isEncounter(challenge) && !encounterOpen(challenge.chapter))) {
      content = unavailable('Challenge');
    } else {
      selectedChapter = index;
      content = challengePage(challenge);
    }
  } else if (page === 'battle') {
    const index = id ? Number(id) : -1;
    if (!canFight(progress, index)) content = unavailable('Battle');
    else {
      if (battle?.index !== index) battle = startBattle(progress, index);
      content = battlePage();
    }
  } else if (page === 'campaign') {
    if (!isOpen(selectedChapter)) selectedChapter = currentChapter();
    content = campaign();
  } else if (page === 'journal') content = journalPage();
  else if (page === 'leaderboard') content = leaderboardPage();
  else content = gearPage(page);

  app.innerHTML = `${header(page)}${content}<footer class="footer"><span>${escape(title())}</span>
    <span>${player ? `Playing as ${escape(player.username)}` : 'Guest progress is saved in this browser.'}</span></footer>`;
  if (page === 'leaderboard' && serverAvailable) loadLeaderboard();
  const container = document.querySelector('#code-editor');
  if (container) {
    const language = activeLanguage(id);
    const key = `${id}/${language}`;
    import('./editor.js').then(async ({ createEditor }) => {
      if (!container.isConnected) return;
      const oldDraft = language === 'javascript' ? state.drafts[id] : undefined;
      const view = await createEditor(container, state.drafts[key] ?? oldDraft ?? starter(challenge, language), language, (draft) => {
        state.drafts[key] = draft;
        persist();
      });
      if (container.isConnected) editor = view;
      else view?.destroy();
    }).catch(() => {
      if (container.isConnected) container.textContent = 'The editor could not load. Reload the page and try again.';
    });
  }
}

function stopRun() {
  clearTimeout(runTimer);
  worker?.terminate();
  worker = undefined;
  remoteRun = false;
}

function runTests() {
  const { id } = getRoute();
  const challenge = allChallenges.find((entry) => entry.id === id);
  const output = document.querySelector('#test-output');
  const button = document.querySelector('[data-action="run"]');
  if (!challenge || !editor || !output || worker || remoteRun) return;
  const language = activeLanguage(id);
  const code = editor.state.doc.toString();
  const wasSolved = isSolved(id);
  const runUsername = player?.username ?? null;
  button.disabled = true;
  output.textContent = 'Running tests…';
  const finish = (data) => {
    const currentAccount = (player?.username ?? null) === runUsername;
    if (currentAccount && data.player) adoptPlayer(data.player);
    if (!output.isConnected) {
      if (currentAccount && (data.player || (!player && data.results?.length === challenge.tests.length &&
          data.results.every(({ passed }) => passed) && awardSolve(progress, id)))) {
        if (!player) persist();
        refreshBalance();
        if (['campaign', 'inventory', 'merchant', 'journal', 'leaderboard'].includes(getRoute().page)) render();
      }
      return;
    }
    stopRun();
    button.disabled = false;
    if (data.error) {
      output.innerHTML = `<strong class="failed">Solution error</strong><pre>${escape(data.error)}</pre>`;
      return;
    }
    const { results } = data;
    const passed = results.filter((result) => result.passed).length;
    if (passed === challenge.tests.length && !wasSolved) {
      if (!player && awardSolve(progress, id)) persist();
      if (isSolved(id)) {
        refreshBalance();
        notify(`Challenge complete. +${challenge.reward} gold.`);
        if (isEncounter(challenge)) {
          document.querySelector('#battle-link').innerHTML = `<a class="button secondary battle-link" href="#battle/${chapters.indexOf(challenge.chapter)}">${icon('swords')} Enter battle</a>`;
        }
      }
    }
    output.innerHTML = `<strong class="${passed === challenge.tests.length ? 'passed' : 'failed'}">${passed}/${challenge.tests.length} tests passed</strong>
      <ul>${results.map((result, index) => `<li class="${result.passed ? 'passed' : 'failed'}">
      ${icon(result.passed ? 'check' : 'x')} <span>Case ${index + 1}${result.passed ? ' passed' :
        ` · ${result.error ? escape(result.error) : `Expected <code>${format(challenge.tests[index].expected)}</code>, received <code>${format(result.actual)}</code>`}`}</span></li>`).join('')}</ul>`;
  };

  if (player || language !== 'javascript') {
    remoteRun = true;
    request('grade', { id, language, code }).then(finish).catch((error) => finish({ error: error.message }));
    return;
  }
  worker = new Worker(new URL('./grader.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => finish(data);
  worker.onerror = () => finish({ error: 'The grader could not start. Try running your solution again.' });
  runTimer = setTimeout(() => finish({ error: 'The solution took too long to finish.' }), 6000);
  worker.postMessage({ code, functionName: challenge.functionName, tests: challenge.tests });
}

function renderBattle() {
  const page = document.querySelector('.battle-page');
  if (!page) return;
  const next = document.createElement('template');
  next.innerHTML = battlePage();
  page.replaceWith(next.content);
}

async function recordBattle() {
  const result = battle;
  if (!result || result.saving || result.saved || result.enemyHealth > 0) return;
  const alreadyWon = progress.battles.includes(result.index);
  result.saving = true;
  renderBattle();
  try {
    if (player) {
      const data = await request('progress/battle', { index: result.index, moves: result.moves });
      adoptPlayer(data.player);
    } else {
      if (!awardBattle(progress, result.index, result.moves)) throw new Error('This victory could not be saved.');
      persist();
    }
    result.saved = true;
    if (!alreadyWon) {
      selectedChapter = Math.min(result.index + 1, chapters.length - 1);
      notify(`Victory. +${rivals[result.index].reward} gold. Journal updated.`);
    }
    refreshBalance();
  } catch (error) {
    notify(error.message);
  } finally {
    result.saving = false;
    if (battle === result) renderBattle();
  }
}

function showAccount() {
  dialog.innerHTML = player
    ? `<form id="account-form"><div class="dialog-head"><h2>Player account</h2>
        <button class="icon-button" type="button" data-action="close" aria-label="Close account">${icon('x')}</button></div>
        <p>Signed in as <strong>${escape(player.username)}</strong>.</p>
        <div class="battle-actions"><button class="button secondary" type="submit" value="logout">Sign out</button>
          <button class="button secondary" type="button" data-action="delete-account">Delete account</button></div>
        <p class="failed" id="account-error" role="status"></p></form>`
    : `<form id="account-form"><div class="dialog-head"><h2>Player account</h2>
        <button class="icon-button" type="button" data-action="close" aria-label="Close account">${icon('x')}</button></div>
        <p class="muted">Sign in to save ranked progress across browsers. Guest progress stays on this device.</p>
        <label for="username">Username</label><input id="username" name="username" autocomplete="username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9_\\-]{3,24}">
        <label for="password">Password</label><input id="password" type="password" name="password" required minlength="10" maxlength="128" autocomplete="current-password">
        <div class="battle-actions"><button class="button primary" type="submit" value="login">Sign in</button>
        <button class="button secondary" type="submit" value="register">Create account</button></div>
        <p class="failed" id="account-error" role="status"></p></form>`;
  dialog.showModal();
}

function showDeleteAccount() {
  dialog.innerHTML = `<form id="account-form"><div class="dialog-head"><h2>Delete account</h2>
    <button class="icon-button" type="button" data-action="close" aria-label="Close account">${icon('x')}</button></div>
    <p>Deleting your account permanently removes your ranked progress and leaderboard entry.</p>
    <label for="delete-password">Confirm password</label>
    <input id="delete-password" name="password" type="password" autocomplete="current-password" minlength="10" maxlength="128" required>
    <button class="button secondary" type="submit" value="delete">Permanently delete account</button>
    <p class="failed" id="account-error" role="status"></p></form>`;
  dialog.querySelector('input').focus();
}

async function submitAccount(form, action) {
  const errorOutput = form.querySelector('#account-error');
  const buttons = [...form.querySelectorAll('[type="submit"]')];
  if (buttons.some((button) => button.disabled)) return;
  const data = Object.fromEntries(new FormData(form));
  buttons.forEach((button) => { button.disabled = true; });
  errorOutput.textContent = '';
  try {
    const { player: account } = await request(`auth/${action}`, data);
    adoptPlayer(account);
    selectedChapter = currentChapter();
    battle = undefined;
    if (dialog.open) dialog.close();
    render();
  } catch (error) {
    errorOutput.textContent = error.message;
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
}

function showSettings() {
  dialog.innerHTML = `<form id="settings-form"><div class="dialog-head"><h2>Settings</h2>
    <button class="icon-button" type="button" data-action="close" aria-label="Close settings">${icon('x')}</button></div>
    <label for="app-title">App name</label><input id="app-title" name="title" type="text" maxlength="40" value="${escape(title())}" required>
    <p class="muted">This name is saved in your browser.</p>
    <button class="button primary" type="submit">Save name</button></form>`;
  dialog.showModal();
  dialog.querySelector('input').focus();
}

dialog.addEventListener('submit', (event) => {
  event.preventDefault();
  if (event.target.id === 'account-form') {
    submitAccount(event.target, event.submitter?.value ??
      (event.target.querySelector('[value="delete"]') ? 'delete' : 'login'));
    return;
  }
  const name = new FormData(event.target).get('title').trim();
  if (!name) {
    const input = dialog.querySelector('input');
    input.value = '';
    input.reportValidity();
    return;
  }
  state.title = name;
  persist();
  dialog.close();
  const brand = document.querySelector('.brand span:last-child');
  brand.textContent = name;
  document.querySelector('.footer span').textContent = name;
  document.title = name;
  notify('App name saved.');
});

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const { action, index, id } = button.dataset;
  if (action === 'settings') showSettings();
  if (action === 'account') showAccount();
  if (action === 'delete-account' && player) showDeleteAccount();
  if (action === 'close') dialog.close();
  if (action === 'chapter') {
    selectedChapter = Number(index);
    render();
    app.querySelector('[aria-current="step"]').focus();
  }
  if (action === 'run') runTests();
  if (action === 'reset-code' && editor) {
    const challenge = allChallenges.find((entry) => entry.id === getRoute().id);
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: starter(challenge, activeLanguage(challenge.id)) } });
  }
  if (action === 'turn' && battle && takeTurn(battle, id)) {
    renderBattle();
    if (battle.enemyHealth === 0) recordBattle();
    else document.querySelector(`[data-action="turn"][data-id="${id}"]:not(:disabled)`)?.focus();
  }
  if (action === 'record-battle') recordBattle();
  if (action === 'retry-battle' && battle) {
    battle = startBattle(progress, battle.index);
    renderBattle();
  }
  if (action === 'buy' || action === 'equip') {
    const item = equipment.find((entry) => entry.id === id);
    if (!item) return;
    button.disabled = true;
    try {
      if (player) {
        const data = await request(`progress/${action}`, { id });
        adoptPlayer(data.player);
      } else {
        if (!applyGear(progress, action, id)) throw new Error('This action is unavailable.');
        persist();
      }
      notify(action === 'buy' ? `${item.name} added to your inventory.` :
        `${item.name} ${progress.equipped[item.slot] === id ? 'equipped' : 'unequipped'}.`);
      render();
    } catch (error) {
      notify(error.message);
      button.disabled = false;
    }
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id !== 'language') return;
  const { id } = getRoute();
  state.languages[id] = event.target.value;
  persist();
  render();
  document.querySelector('#language').focus();
});

window.addEventListener('hashchange', () => {
  battle = undefined;
  render();
  window.scrollTo(0, 0);
});

render();
request('profile').then((data) => {
  serverAvailable = true;
  languages = data.languages;
  adoptPlayer(data.player);
  if (player) selectedChapter = currentChapter();
  render();
}).catch(() => {
  // A static build can still play the campaign as a guest.
});
