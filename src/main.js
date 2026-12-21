import { request } from './api.js';
import { defaultTitle, storageKey } from './brand.js';
import { caseAvailable, expeditionAction, findSector, strategies, trialReady } from './expedition.js';
import { lockedPage, stationMap, supplyPage, trialPage } from './expedition-views.js';
import { escape } from './html.js';
import { findIncident } from './incidents.js';
import { newLab, normalizeLab, patchLab, stepOf } from './lab.js';
import { starter } from './languages.js';
import { accountDialog, crewPage, desk, header, logPage, settingsDialog, standings, testResults, workbench } from './views.js';
import './style.css';

const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const guest = { title: '', lab: newLab(), drafts: {}, languages: {} };
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    if (typeof saved.title === 'string') guest.title = saved.title;
    guest.lab = normalizeLab(saved.lab);
    if (saved.drafts && typeof saved.drafts === 'object' && !Array.isArray(saved.drafts)) guest.drafts = saved.drafts;
    if (saved.languages && typeof saved.languages === 'object' && !Array.isArray(saved.languages)) guest.languages = saved.languages;
  }
} catch {
  // The lab can run for this session without browser storage.
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(guest));
  } catch {
    // Storage limits do not interrupt the current investigation.
  }
}

let account = null;
let online = false;
let languages = ['javascript'];
let view = { phase: null, message: '', result: null };
let expeditionView = { strategy: 'guarded', message: '', result: null };
let editor;
let pending = false;
const formDrafts = new Map();
const repairTimes = new Map();
let repairClock;

const title = () => guest.title || defaultTitle;
const lab = () => account?.lab ?? guest.lab;
const activeLanguage = (id) => languages.includes(guest.languages[id]) ? guest.languages[id] : 'javascript';

function getRoute() {
  const [page, id] = location.hash.slice(1).split('/');
  if (page === 'incident') {
    const incident = findIncident(id);
    if (incident) return { page, incident };
  }
  if (page === 'trial') {
    const sector = findSector(id);
    if (sector) return { page, sector };
  }
  return { page: ['log', 'crew', 'map', 'shop', 'gear'].includes(page) ? page : 'desk' };
}

function incidentStage(record) {
  const available = Math.min(stepOf(record), 3);
  return view.phase === null ? available : Math.min(view.phase, available);
}

function draftKey(incident, phase) {
  return `${incident.id}/${phase}`;
}

function mountEditor(incident) {
  const parent = document.querySelector('#code-editor');
  const language = activeLanguage(incident.id);
  const key = `${incident.id}/${language}`;
  import('./editor.js').then(async ({ createEditor }) => {
    if (!parent.isConnected) return;
    const view = await createEditor(parent, typeof guest.drafts[key] === 'string' ? guest.drafts[key] : starter(incident, language), language, (draft) => {
      guest.drafts[key] = draft;
      persist();
    });
    if (!parent.isConnected) {
      view?.destroy();
      return;
    }
    editor = view;
    document.querySelector('[data-action="grade"]').disabled = Boolean(pending);
  }).catch(() => {
    if (parent.isConnected) parent.textContent = 'The editor could not load. Reload the page and try again.';
  });
}

function loadStandings() {
  const container = document.querySelector('#standings');
  request('leaderboard').then(({ players }) => {
    if (container.isConnected) container.innerHTML = standings(players);
  }).catch((error) => {
    if (container.isConnected) container.textContent = error.message;
  });
}

function repairMilliseconds() {
  return (repairTimes.get(repairClock.id) ?? 0) + performance.now() - repairClock.started;
}

function updateRepairClock() {
  const elapsed = Math.floor(repairMilliseconds() / 1000);
  document.querySelector('#repair-clock').textContent = [Math.floor(elapsed / 60), elapsed % 60]
    .map((value) => String(value).padStart(2, '0')).join(':');
}

function stopRepairClock() {
  if (!repairClock) return;
  repairTimes.set(repairClock.id, repairMilliseconds());
  clearInterval(repairClock.interval);
  repairClock = undefined;
}

function render(focus) {
  stopRepairClock();
  editor?.destroy();
  editor = undefined;
  document.title = title();
  const { page, incident, sector } = getRoute();
  let content;
  let stage;
  if (incident && !caseAvailable(lab(), incident.id)) content = lockedPage('Incident');
  else if (incident) {
    const record = lab().records[incident.id];
    stage = incidentStage(record);
    content = workbench({ incident, record, stage, language: activeLanguage(incident.id), languages,
      message: view.message, formData: formDrafts.get(draftKey(incident, stage)) });
  } else if (page === 'log') content = logPage(lab());
  else if (page === 'crew') content = crewPage(online);
  else if (page === 'map') content = stationMap(lab());
  else if (page === 'shop' || page === 'gear') content = supplyPage(lab(), page === 'shop', expeditionView.message);
  else if (sector) content = trialReady(lab(), sector) ? trialPage(lab(), sector, expeditionView)
    : lockedPage('Trial');
  else content = desk(lab());

  const footer = account ? `Playing as ${escape(account.username)}` : 'Guest progress is saved in this browser.';
  app.innerHTML = `${header(title(), page, account, online, lab())}${content}
    <footer class="footer"><span>${escape(title())}</span><span>${footer}</span></footer>`;
  if (stage === 2) {
    repairClock = { id: incident.id, started: performance.now(), interval: setInterval(updateRepairClock, 250) };
    updateRepairClock();
    mountEditor(incident);
    if (view.result) document.querySelector('#test-results').innerHTML = testResults(incident, view.result);
  }
  if (page === 'crew' && online) loadStandings();
  const heading = app.querySelector(focus === 'stage' ? '.work-panel h2' : 'main h1');
  if (heading && focus) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    if (focus === 'stage') heading.scrollIntoView({ block: 'nearest' });
  }
}

function runJavaScript(incident, code, tests = incident.tests) {
  return new Promise((resolve) => {
    let worker;
    let timer;
    const finish = (result) => {
      clearTimeout(timer);
      worker?.terminate();
      resolve(result);
    };
    try {
      worker = new Worker(new URL('./grader.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = () => finish({ error: 'The JavaScript grader could not start. Try again.' });
      timer = setTimeout(() => finish({ error: 'The code took too long to run.' }), 6000);
      worker.postMessage({ code, functionName: incident.functionName, tests });
    } catch {
      finish({ error: 'The JavaScript grader could not start. Try again.' });
    }
  });
}

function adopt(response) {
  if (response.player && (!account || response.player.lab.revision >= account.lab.revision)) {
    account = response.player;
  }
  if (response.lab) {
    guest.lab = response.lab;
    persist();
  }
}

async function operate(incident, action, value, button) {
  if (pending) return;
  const currentUser = account?.username;
  const phaseAtStart = incidentStage(lab().records[incident.id]);
  pending = true;
  button.disabled = true;
  const feedback = document.querySelector('#feedback');
  if (feedback) {
    feedback.hidden = false;
    feedback.textContent = action === 'repair' ? 'Running repair checks…' : action === 'probe' ? 'Running the probe…' : 'Checking…';
  }

  let response;
  try {
    if (action === 'repair') {
      const { code, language } = value;
      response = (currentUser || language !== 'javascript')
        ? await request('grade', { id: incident.id, code, language })
        : await runJavaScript(incident, code);
      if (!currentUser && response.results?.length === incident.tests.length &&
          response.results.every(({ passed }) => passed)) {
        Object.assign(response, patchLab(guest.lab, incident, action, language));
      }
    } else if (currentUser) {
      response = await request(`lab/${action}`, { id: incident.id, value });
    } else {
      if (action === 'probe') {
        const result = await runJavaScript(incident, incident.starter, [incident.probes[value]]);
        if (!result.results?.[0]) throw new Error(result.error ?? 'The probe could not run.');
        value = { index: value, ...result.results[0] };
      }
      response = patchLab(guest.lab, incident, action, value);
    }
  } catch (error) {
    response = action === 'repair' ? { error: error.message } : { message: error.message };
  } finally {
    pending = false;
    if (button.isConnected) button.disabled = false;
  }
  if (account?.username !== currentUser) {
    const grade = document.querySelector('[data-action="grade"]');
    if (grade && editor) grade.disabled = false;
    return;
  }
  adopt(response);
  const current = getRoute();
  if (current.incident?.id !== incident.id) {
    if (!current.incident && (response.player || response.lab)) render();
    const grade = document.querySelector('[data-action="grade"]');
    if (grade && editor) grade.disabled = false;
    return;
  }
  const step = stepOf(lab().records[incident.id]);
  const advanced = step > phaseAtStart;
  if (advanced) view.phase = null;
  view.message = response.message ?? '';
  if (action === 'repair') view.result = response;
  if (action === 'repair' && !advanced && incidentStage(lab().records[incident.id]) === 2 && editor) {
    document.querySelector('#test-results').innerHTML = testResults(incident, response);
    const currentFeedback = document.querySelector('#feedback');
    currentFeedback.hidden = !view.message;
    currentFeedback.textContent = view.message;
    document.querySelector('[data-action="grade"]').disabled = false;
    return;
  }
  render(advanced ? 'stage' : undefined);
  if (!advanced) {
    const output = document.querySelector('#feedback');
    if (output && view.message) {
      output.tabIndex = -1;
      output.focus({ preventScroll: true });
    }
  }
}

function playTrial(sector, outcome, strategy) {
  const session = { strategy, playing: true, message: '', result: null };
  expeditionView = session;
  const { result } = outcome;
  const threats = sector.threats.map((entry) => ({ ...entry, remaining: entry.hull }));
  const frames = [...result.rounds];
  const delay = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 280;
  const rounds = [];
  function next() {
    if (expeditionView !== session) return;
    const round = frames.shift();
    if (round) {
      threats.find((entry) => entry.name === round.target).remaining = round.remaining;
      rounds.push(round);
      session.result = { ...result, victory: false, threats, rounds, hull: round.hull };
      render();
      setTimeout(next, delay);
      return;
    }
    Object.assign(session, { playing: false, result, message: outcome.message });
    render();
    const resultHeading = document.querySelector('.trial-display h3');
    if (resultHeading) {
      resultHeading.tabIndex = -1;
      resultHeading.focus({ preventScroll: true });
      resultHeading.scrollIntoView({ block: 'nearest' });
    }
  }
  render();
  setTimeout(next, delay);
}

async function runExpeditionAction(action, id, strategy, button) {
  if (pending) return;
  const from = location.hash;
  const currentUser = account?.username;
  pending = true;
  button.disabled = true;
  let outcome;
  try {
    outcome = account ? await request(`expedition/${action}`, { id, strategy })
      : expeditionAction(lab(), action, id, strategy);
  } catch (error) {
    outcome = { message: error.message };
  } finally {
    pending = false;
    if (button.isConnected) button.disabled = false;
  }
  if (account?.username !== currentUser) return;
  adopt(outcome);
  if (location.hash === from) {
    if (action === 'trial' && outcome.result) playTrial(findSector(id), outcome, strategy);
    else {
      expeditionView = { strategy: strategy ?? expeditionView.strategy, message: outcome.message, result: outcome.result };
      render();
    }
  } else if (!getRoute().incident && (outcome.player || outcome.lab)) render();
}

function showDialog(content) {
  dialog.innerHTML = content;
  if (!dialog.open) dialog.showModal();
  dialog.querySelector('input, textarea')?.focus();
}

app.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action], [data-expedition]');
  if (!button || button.disabled) return;
  const { action, index, expedition, id } = button.dataset;
  if (expedition) runExpeditionAction(expedition, id, undefined, button);
  if (action === 'settings') showDialog(settingsDialog(title()));
  if (action === 'account') showDialog(accountDialog(account, false));
  if (action === 'phase') {
    view = { phase: Number(index), message: '', result: view.result };
    render('stage');
  }
  if (action === 'reset-clock' && repairClock) {
    repairTimes.set(repairClock.id, 0);
    repairClock.started = performance.now();
    updateRepairClock();
  }
  if (action === 'reset-code' && editor) {
    const { incident } = getRoute();
    editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: starter(incident, activeLanguage(incident.id)) } });
  }
  if (action === 'grade' && editor) {
    const { incident } = getRoute();
    operate(incident, 'repair', { code: editor.state.doc.toString(), language: activeLanguage(incident.id) }, button);
  }
});

app.addEventListener('change', (event) => {
  if (event.target.id === 'strategy') {
    expeditionView.strategy = event.target.value;
    document.querySelector('#strategy-detail').textContent = strategies[event.target.value].description;
    return;
  }
  if (event.target.id !== 'language') return;
  const { incident } = getRoute();
  guest.languages[incident.id] = event.target.value;
  persist();
  view = { ...view, result: null, message: '' };
  render();
  document.querySelector('#language').focus();
});

function saveForm(form) {
  const { incident } = getRoute();
  const stage = incidentStage(lab().records[incident.id]);
  const data = new FormData(form);
  const selection = data.get('option');
  const result = { option: selection === null ? undefined : Number(selection), notes: data.get('notes') ?? '' };
  formDrafts.set(draftKey(incident, stage), result);
  return result;
}

app.addEventListener('input', (event) => {
  const form = event.target.closest('form[data-task]');
  if (form) saveForm(form);
});

app.addEventListener('submit', (event) => {
  const form = event.target;
  if (form.id === 'trial-form') {
    event.preventDefault();
    const strategy = new FormData(form).get('strategy');
    runExpeditionAction('trial', form.dataset.id, strategy, event.submitter ?? form.querySelector('button'));
    return;
  }
  if (!form.dataset.task) return;
  event.preventDefault();
  const { incident } = getRoute();
  const { option, notes } = saveForm(form);
  const action = form.dataset.task;
  operate(incident, action, action === 'debrief' ? { choice: option, notes } : option, event.submitter ?? form.querySelector('button'));
});

dialog.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button?.dataset.action === 'close') dialog.close();
  if (button?.dataset.action === 'delete-account') showDialog(accountDialog(account, true));
});

dialog.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const data = Object.fromEntries(new FormData(form));
  if (form.id === 'settings-form') {
    const name = data.title.trim();
    if (!name) {
      form.elements.title.value = '';
      form.reportValidity();
      return;
    }
    guest.title = name;
    persist();
    document.title = title();
    app.querySelector('.brand > span:last-child').textContent = title();
    app.querySelector('.footer > span:first-child').textContent = title();
    dialog.close();
    return;
  }
  const buttons = [...form.querySelectorAll('button[type="submit"]')];
  if (buttons.some((button) => button.disabled)) return;
  buttons.forEach((button) => { button.disabled = true; });
  const output = form.querySelector('#account-error');
  try {
    const response = await request(`auth/${event.submitter?.value ?? form.dataset.default}`, data);
    account = response.player;
    expeditionView = { strategy: 'guarded', message: '', result: null };
    view = { phase: null, result: null, message: '' };
    formDrafts.clear();
    if (dialog.open) dialog.close();
    render();
  } catch (error) {
    output.textContent = error.message;
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
});

window.addEventListener('hashchange', () => {
  expeditionView = { strategy: 'guarded', message: '', result: null };
  view = { phase: null, result: null, message: '' };
  render('page');
  window.scrollTo(0, 0);
});

render();
request('profile').then((data) => {
  online = true;
  languages = data.languages;
  account = data.player;
  if (account) view = { phase: null, result: null, message: '' };
  render();
}).catch(() => {
  // A static build supports guest play with JavaScript.
});
