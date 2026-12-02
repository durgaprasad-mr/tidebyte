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
import './style.css';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const toast = document.querySelector('#toast');
const icons = {
  check, 'code-xml': code, coins, compass, crown, flame, lamp, 'library-big': library,
  lock, map, pack, play, settings, shield, sparkles, store, swords, x,
};
const icon = (name) => icons[name].replace('<svg', '<svg aria-hidden="true" focusable="false"');
const escape = (text) => String(text).replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const format = (value) => escape(JSON.stringify(value) ?? 'undefined');

const state = { title: '', solved: [], gold: 0, owned: [], equipped: '', drafts: {} };
try {
  Object.assign(state, JSON.parse(localStorage.getItem(storageKey)));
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
const isSolved = (id) => state.solved.includes(id);
const isOpen = (index) => index === 0 || isSolved(chapters[index - 1].encounter.challenge);
const isEncounter = (challenge) => challenge.id === challenge.chapter.encounter.challenge;
const encounterOpen = (chapter) => chapter.challenges.slice(0, -1).every(({ id }) => isSolved(id));
const campaignComplete = () => isSolved(chapters.at(-1).encounter.challenge);
const title = () => state.title || defaultTitle;
const chapterCount = (chapter) => chapter.challenges.filter(({ id }) => isSolved(id)).length;
let selectedChapter = Math.max(0, chapters.findLastIndex((_, index) => isOpen(index)));
let editor;
let worker;
let runTimer;
let toastTimer;

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3600);
}

function getRoute() {
  const [page, id] = location.hash.slice(1).split('/');
  if (['inventory', 'merchant'].includes(page)) return { page };
  if (page === 'challenge') return { page, id };
  return { page: 'campaign' };
}

function header(page) {
  const nav = [
    ['campaign', 'Campaign', 'map'],
    ['inventory', 'Inventory', 'pack'],
    ['merchant', 'Merchant', 'store'],
  ];
  return `<header class="top"><div class="top-inner">
    <a class="brand" href="#campaign"><span class="brand-symbol">${icon('compass')}</span><span>${escape(title())}</span></a>
    <nav class="nav" aria-label="Main navigation">${nav.map(([route, label, graphic]) => {
      const current = page === route || (page === 'challenge' && route === 'campaign');
      return `<a class="${current ? 'active' : ''}" href="#${route}" ${current ? 'aria-current="page"' : ''}>${icon(graphic)} ${label}</a>`;
    }).join('')}</nav>
    <div class="top-actions"><span class="gold" title="Gold balance">${icon('coins')} <span>${state.gold}</span></span>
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
          ${!unlocked ? icon('lock') : isSolved(chapter.encounter.challenge) ? icon('check') : '<span class="chapter-dot"></span>'}
        </button>`;
      }).join('')}
    </div>
    <div class="progress-card">
      <p><span>${icon('compass')} Expedition progress</span><strong>${state.solved.length}/${challengeCount}</strong></p>
      <progress value="${state.solved.length}" max="${challengeCount}" aria-label="Campaign challenges completed"></progress>
      <span>${campaignComplete() ? 'The coast is safe again.' : 'Complete challenges to open new chapters.'}</span>
    </div>
  </aside>`;
}

function campaign() {
  const chapter = chapters[selectedChapter];
  const regular = chapter.challenges.slice(0, -1);
  const done = isSolved(chapter.encounter.challenge);
  const unlocked = encounterOpen(chapter);
  const nextChallenge = regular.find(({ id }) => !isSolved(id)) ?? chapter.challenges.at(-1);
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
            : `<a class="button primary" href="#challenge/${nextChallenge.id}">${icon('play')} ${chapterCount(chapter) ? 'Continue quest' : 'Begin quest'}</a>`}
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
          ? `<a class="button secondary" href="#challenge/${chapter.encounter.challenge}">${icon(done ? 'check' : 'swords')} ${done ? 'Revisit' : 'Enter encounter'}</a>`
          : `<span class="locked">${icon('lock')} Locked</span>`}
      </section>
    </div>
  </main>`;
}

function challengePage(challenge) {
  const test = challenge.tests[0];
  return `<main class="shell editor-page">
    <a class="back" href="#campaign">${icon('map')} Back to campaign</a>
    <div class="editor-grid">
      <section class="problem panel">
        <p class="eyebrow">${icon(isEncounter(challenge) ? 'swords' : challenge.chapter.icon)} ${challenge.chapter.name}</p>
        <h1>${challenge.title}</h1>
        <div class="problem-tags"><span class="difficulty ${challenge.level.toLowerCase()}">${challenge.level}</span><span>${challenge.topic}</span><span class="reward">${icon('coins')} ${challenge.reward} gold</span></div>
        <p>${challenge.description}</p>
        <h2>Example</h2>
        <pre><code>${challenge.functionName}(${test.args.map(format).join(', ')})\n→ ${format(test.expected)}</code></pre>
        <p class="muted">Return a value from the provided function. The grader checks ${challenge.tests.length} cases, including the example.</p>
      </section>
      <section class="workspace-editor panel" aria-label="Solution workspace">
        <div class="editor-head"><span>${icon('code-xml')} Solution</span><span>JavaScript</span></div>
        <div id="code-editor" aria-label="JavaScript solution"></div>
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
  const items = shopping ? equipment : equipment.filter(({ id }) => state.owned.includes(id));
  return `<main class="shell gear-page">
    <div class="page-heading"><p class="eyebrow">${icon(shopping ? 'store' : 'pack')} Expedition gear</p>
    <h1>${shopping ? 'The Merchant' : 'Inventory'}</h1>
    <p>${shopping ? 'Trade gold earned on the coast for expedition gear.' : 'Equip a souvenir from your expedition.'}</p></div>
    ${items.length ? `<div class="gear-grid">${items.map((item) => {
      const owned = state.owned.includes(item.id);
      const equipped = state.equipped === item.id;
      const action = shopping ? 'buy' : 'equip';
      const disabled = shopping ? owned || state.gold < item.price : false;
      const label = shopping ? (owned ? 'Owned' : `Buy for ${item.price} gold`) : (equipped ? 'Unequip' : 'Equip');
      return `<article class="panel gear-item"><span class="encounter-icon">${icon(item.icon)}</span><h2>${item.name}</h2>
        <p>${item.description}</p><button class="button secondary" data-action="${action}" data-id="${item.id}" ${disabled ? 'disabled' : ''}>${label}</button>
      </article>`;
    }).join('')}</div>` : `<section class="panel empty"><span class="encounter-icon">${icon('pack')}</span><h2>Your pack is empty</h2><a class="button primary" href="#merchant">${icon('store')} Visit the merchant</a></section>`}
  </main>`;
}

function starter(challenge) {
  return `function ${challenge.functionName}(${challenge.parameters}) {\n  // Write your solution here.\n  \n}\n`;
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
      content = `<main class="shell gear-page"><section class="panel empty"><span class="encounter-icon">${icon('lock')}</span><h1>Challenge unavailable</h1><a class="button primary" href="#campaign">Return to campaign</a></section></main>`;
    } else {
      selectedChapter = index;
      content = challengePage(challenge);
    }
  } else {
    content = page === 'campaign' ? campaign() : gearPage(page);
  }
  app.innerHTML = `${header(page)}${content}<footer class="footer"><span>${escape(title())}</span><span>Progress is saved in this browser.</span></footer>`;
  const container = document.querySelector('#code-editor');
  if (container) {
    import('./editor.js').then(({ createEditor }) => {
      if (!container.isConnected) return;
      editor = createEditor(container, state.drafts[id] ?? starter(challenge), (draft) => {
        state.drafts[id] = draft;
        persist();
      });
    }).catch(() => {
      if (container.isConnected) container.textContent = 'The editor could not load. Reload the page and try again.';
    });
  }
}

function stopRun() {
  clearTimeout(runTimer);
  worker?.terminate();
  worker = undefined;
}

function runTests() {
  const challenge = allChallenges.find(({ id }) => id === getRoute().id);
  const output = document.querySelector('#test-output');
  const button = document.querySelector('[data-action="run"]');
  if (!challenge || !editor || !output || worker) return;
  button.disabled = true;
  output.textContent = 'Running tests…';
  const finish = (data) => {
    stopRun();
    button.disabled = false;
    if (data.error) {
      output.innerHTML = `<strong class="failed">Solution error</strong><pre>${escape(data.error)}</pre>`;
      return;
    }
    const { results } = data;
    const passed = results.filter((result) => result.passed).length;
    if (passed === results.length && !isSolved(challenge.id)) {
      state.solved.push(challenge.id);
      state.gold += challenge.reward;
      if (isEncounter(challenge)) {
        selectedChapter = Math.min(chapters.indexOf(challenge.chapter) + 1, chapters.length - 1);
      }
      persist();
      document.querySelector('.gold span').textContent = state.gold;
      notify(`Challenge complete. +${challenge.reward} gold.`);
    }
    output.innerHTML = `<strong class="${passed === results.length ? 'passed' : 'failed'}">${passed}/${results.length} tests passed</strong>
      <ul>${results.map((result, index) => `<li class="${result.passed ? 'passed' : 'failed'}">
      ${icon(result.passed ? 'check' : 'x')} <span>Case ${index + 1}${result.passed ? ' passed' :
        ` · Expected <code>${format(challenge.tests[index].expected)}</code>, received <code>${format(result.actual)}</code>`}</span></li>`).join('')}</ul>`;
  };

  worker = new Worker(new URL('./grader.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => finish(data);
  worker.onerror = () => finish({ error: 'The grader could not start. Try running your solution again.' });
  runTimer = setTimeout(() => finish({ error: 'The solution took too long to finish.' }), 6000);
  worker.postMessage({ code: editor.state.doc.toString(), functionName: challenge.functionName, tests: challenge.tests });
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

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button || button.disabled) return;
  const { action, index, id } = button.dataset;
  if (action === 'settings') showSettings();
  if (action === 'close') dialog.close();
  if (action === 'chapter') {
    selectedChapter = Number(index);
    render();
    app.querySelector('[aria-current="step"]').focus();
  }
  if (action === 'run') runTests();
  if (action === 'reset-code' && editor) {
    const challenge = allChallenges.find((entry) => entry.id === getRoute().id);
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: starter(challenge) } });
  }
  if (action === 'buy' || action === 'equip') {
    const item = equipment.find((entry) => entry.id === id);
    if (!item) return;
    if (action === 'buy' && !state.owned.includes(id) && state.gold >= item.price) {
      state.gold -= item.price;
      state.owned.push(id);
      notify(`${item.name} added to your inventory.`);
    }
    if (action === 'equip' && state.owned.includes(id)) {
      state.equipped = state.equipped === id ? '' : id;
      notify(state.equipped ? `${item.name} equipped.` : `${item.name} unequipped.`);
    }
    persist();
    render();
  }
});

window.addEventListener('hashchange', () => {
  render();
  window.scrollTo(0, 0);
});

render();
