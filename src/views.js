import { incidents } from './incidents.js';
import { icon } from './icons.js';
import { caseAvailable, credits, incidentReward } from './expedition.js';
import { sectorReports } from './expedition-views.js';
import { escape } from './html.js';
import { closedCount, phases, stepOf } from './lab.js';
import { encodeInput, inputGuide, languageNames } from './languages.js';

const json = (value) => escape(JSON.stringify(value) ?? 'undefined');
const caseLink = (incident) => `#incident/${incident.id}`;
const progressText = (record) => record?.closed ? 'Closed' : record ? phases[stepOf(record)] : 'Unopened';
const checked = (flag) => flag ? 'checked' : '';

export function header(title, page, account, online, lab) {
  const nav = [['desk', 'Incident desk', 'activity'], ['map', 'Map', 'map'], ['shop', 'Shop', 'store'],
    ['gear', 'Loadout', 'pack'], ['log', 'Shift log', 'book'], ['crew', 'Crew', 'users']];
  return `<header class="header"><div class="header-inner">
    <a class="brand" href="#desk"><span class="brand-mark">${icon('radio')}</span><span>${escape(title)}</span></a>
    <nav aria-label="Main navigation">${nav.map(([key, label, graphic]) => {
      const active = page === key || (page === 'incident' && key === 'desk') || (page === 'trial' && key === 'map');
      return `<a href="#${key}" ${active ? 'aria-current="page"' : ''}>${icon(graphic)}${label}</a>`;
    }).join('')}</nav>
    <div class="header-actions">
      <a class="wallet" href="#shop" aria-label="${credits(lab)} supply credits">${icon('coins')}${credits(lab)}</a>
      ${online ? `<button class="account-button" data-action="account" aria-label="${account ? 'Player account' : 'Sign in'}">${icon('user')}<span>${escape(account?.username ?? 'Sign in')}</span></button>` : ''}
      <button class="icon-button" data-action="settings" aria-label="Settings">${icon('settings')}</button>
    </div>
  </div></header>`;
}

export function desk(lab) {
  const closed = closedCount(lab);
  const open = incidents.length - closed;
  const next = incidents.find(({ id }) => lab.records[id] && !lab.records[id].closed)
    ?? incidents.find(({ id }) => caseAvailable(lab, id) && !lab.records[id]?.closed);
  const inProgress = Object.values(lab.records).filter((record) => !record.closed).length;
  return `<main class="shell desk">
    <section class="hero" aria-labelledby="desk-title">
      <div class="hero-copy">
        <p class="overline">${icon('waves')} Coastal monitoring network</p>
        <h1 id="desk-title">Incident desk</h1>
        <p>Faulty signals are coming in from the coast. Reproduce the failure, trace it to the code, and prove your repair.</p>
        <div class="hero-actions">
          ${next ? `<a class="button primary" href="${caseLink(next)}">${icon('flask')}${lab.records[next.id] ? 'Resume investigation' : 'Start investigation'}</a>` : ''}
          <a class="button ${next ? 'secondary' : 'primary'}" href="#map">${icon('map')} Station map</a>
        </div>
      </div>
    </section>
    <div class="desk-grid">
      <section aria-labelledby="queue-title">
        <div class="section-title"><h2 id="queue-title">Incident queue</h2><span>${open} open / ${incidents.length} total</span></div>
        <div class="queue">${incidents.map((incident) => {
          const record = lab.records[incident.id];
          const available = caseAvailable(lab, incident.id);
          const tag = available ? 'a' : 'div';
          return `<${tag} class="queue-row ${available ? '' : 'node-locked'}" ${available ? `href="${caseLink(incident)}"` : ''}>
            <span class="queue-icon ${record?.closed ? 'resolved' : ''}">${icon(record?.closed ? 'check' : available ? 'activity' : 'lock')}</span>
            <span class="row-title"><strong>${incident.title}</strong><span>${incident.station} · ${incident.topic}</span></span>
            <span class="severity ${incident.severity.toLowerCase()}">${incident.severity}</span>
            <span class="row-status">${available ? progressText(record) : 'Locked'}</span>
          </${tag}>`;
        }).join('')}</div>
      </section>
      <aside class="desk-sidebar">
        <section class="panel shift-panel">
          <h2>${icon('clipboard')} Shift status</h2>
          <div class="shift-count"><strong>${closed}<span>/${incidents.length}</span></strong><span>incidents closed</span></div>
          <progress value="${closed}" max="${incidents.length}" aria-label="Closed incidents"></progress>
          <div class="shift-detail"><span>In progress</span><strong>${inProgress}</strong></div>
          <div class="shift-detail"><span>Unopened</span><strong>${open - inProgress}</strong></div>
        </section>
        <section class="panel steps-panel">
          <h2>${icon('radio')} Investigation steps</h2>
          <ol><li><b>Reproduce</b><span>Find an input that exposes the failure.</span></li>
            <li><b>Diagnose</b><span>Explain the mismatch.</span></li>
            <li><b>Repair</b><span>Patch the code and run the checks.</span></li>
            <li><b>Debrief</b><span>Choose a safeguard and log the fix.</span></li></ol>
        </section>
      </aside>
    </div>
  </main>`;
}

function evidence(incident, record) {
  const results = record?.probes ?? [];
  if (!results.length) return '<p class="muted">Run a probe to capture the input and the console’s output.</p>';
  return `<div class="evidence-list">${[...results].reverse().filter(({ index }) => incident.probes[index]).map(({ index, actual, mismatch }) => {
    const probe = incident.probes[index];
    return `<article class="evidence-entry">
      <div class="evidence-heading"><strong>${escape(probe.label)}</strong>
        <span class="${mismatch ? 'failed' : 'passed'}">${mismatch ? 'Mismatch' : 'Match'}</span></div>
      <dl><div><dt>Input</dt><dd><code>${json(probe.args.length === 1 ? probe.args[0] : probe.args)}</code></dd></div>
        <div><dt>Actual</dt><dd><code>${json(actual)}</code></dd></div>
        <div><dt>Expected</dt><dd><code>${json(probe.expected)}</code></dd></div></dl></article>`;
  }).join('')}</div>`;
}

function choices(items, selection, options = {}) {
  const { locked = false, hints = [] } = options;
  return `<div class="choices">${items.map((label, index) => `<label class="choice">
    <input type="radio" name="option" value="${index}" ${checked(selection === index)} ${locked ? 'disabled' : 'required'}>
    <span><strong>${escape(label)}</strong>${hints[index] ? `<code>${json(hints[index])}</code>` : ''}</span>
  </label>`).join('')}</div>`;
}

function instructions(message) {
  return `<p id="feedback" class="feedback" role="status" ${message ? '' : 'hidden'}>${escape(message ?? '')}</p>`;
}

function stageContent(incident, record, stage, language, languages, formData) {
  const step = stepOf(record);
  if (stage === 0) {
    return `<div class="work-heading"><h2>Reproduce the failure</h2><p>Run the current code against one input and compare its output with the contract.</p></div>
      <form data-task="probe">${choices(incident.probes.map(({ label }) => label), formData?.option, { locked: step === 4, hints: incident.probes.map(({ args }) => args) })}
        ${step < 4 ? `<button class="button primary" type="submit">${icon('play')} Run probe</button>` : ''}</form>`;
  }
  if (stage === 1) {
    if (record.diagnosed) {
      return `<div class="work-heading"><h2>Root cause confirmed</h2><p>${escape(incident.hypotheses[incident.cause].feedback)}</p></div>
        <button class="button secondary" data-action="phase" data-index="2">View repair</button>`;
    }
    return `<div class="work-heading"><h2>Diagnose the failure</h2><p>Which behavior in the current code explains the mismatch?</p></div>
      <form data-task="diagnose">${choices(incident.hypotheses.map(({ label }) => label), formData?.option)}
      <button class="button primary" type="submit">Check diagnosis</button></form>`;
  }
  if (stage === 2) {
    return `<div class="work-heading"><h2>${record.repair ? 'Review the repair' : 'Repair the code'}</h2>
      <p>${language === 'javascript' ? 'Keep the function name and return the corrected result.' : escape(inputGuide(incident))}</p></div>
      ${language === 'javascript' ? '' : `<div class="native-example"><span>Example input</span><pre>${escape(encodeInput(incident.probes[0].args))}</pre></div>`}
      <div class="editor-frame">
        <div class="editor-head"><span>${icon('code')} Repair editor</span>
          <div class="editor-controls"><output id="repair-clock" aria-label="Repair elapsed time">00:00</output>
          <button type="button" class="icon-button" data-action="reset-clock" aria-label="Reset repair timer">${icon('timer')}</button>
          <select id="language" aria-label="Programming language">${languages.map((id) =>
            `<option value="${id}" ${language === id ? 'selected' : ''}>${languageNames[id]}</option>`).join('')}</select></div></div>
        <div id="code-editor" aria-label="${languageNames[language]} repair"></div>
      </div>
      <div class="editor-actions"><button class="button secondary" data-action="reset-code">Reset code</button>
        <button class="button primary" data-action="grade" disabled>${icon('play')} Run checks</button></div>
      <div id="test-results" class="test-results" aria-live="polite">${record.repair ? 'Patch checks passed. You can rerun them here.' : 'Checks cover normal inputs, the failure you reproduced, and edge cases.'}</div>`;
  }
  if (record.closed) {
    return `<div class="closure"><span class="closure-icon">${icon('check')}</span>
      <h2>Incident closed</h2><span class="overline">${icon('coins')} +${incidentReward} supply credits</span><p>${escape(incident.lesson)}</p>
      <dl><div><dt>Safeguard</dt><dd>${escape(incident.protections[incident.protection])}</dd></div>
        <div><dt>Repair language</dt><dd>${languageNames[record.repair?.language] ?? 'JavaScript'}</dd></div>
        ${record.closed.notes ? `<div><dt>Shift note</dt><dd>${escape(record.closed.notes)}</dd></div>` : ''}</dl>
      <div class="trial-actions"><a class="button primary" href="#map">Continue on station map</a>
        <a class="button secondary" href="#desk">Back to incident desk</a></div>
    </div>`;
  }
  return `<div class="work-heading"><h2>Close with a debrief</h2><p>All ${incident.tests.length} patch checks passed. Which safeguard would catch this failure next time?</p></div>
    <form data-task="debrief">${choices(incident.protections, formData?.option)}
      <label class="field" for="shift-note">Shift note <span>optional</span>
        <textarea id="shift-note" name="notes" maxlength="480" rows="3" placeholder="What would you watch for on the next shift?">${escape(formData?.notes ?? '')}</textarea></label>
      <button class="button primary" type="submit">Close incident</button>
    </form>`;
}

export function workbench({ incident, record, stage, language, languages, message, formData }) {
  const step = stepOf(record);
  return `<main class="shell workbench">
    <a class="back" href="#desk">${icon('arrowLeft')} Incident desk</a>
    <div class="incident-header"><div>
      <p class="overline">${icon('radio')} ${incident.station}</p>
      <h1>${incident.title}</h1>
    </div><span class="severity ${incident.severity.toLowerCase()}">${incident.severity}</span></div>
    <ol class="phase-nav" aria-label="Investigation steps">${phases.map((label, index) => `<li>
      <button data-action="phase" data-index="${index}" ${index > step ? 'disabled' : ''} ${index === stage ? 'aria-current="step"' : ''}>
        <span>${index < step ? icon('check') : index > step ? icon('lock') : index + 1}</span>${label}
      </button></li>`).join('')}</ol>
    <div class="work-grid">
      <aside class="work-sidebar">
        <section class="panel brief"><h2>Incident brief</h2>
          <p>${incident.brief}</p>
          <dl><div><dt>Signal</dt><dd>${incident.signal} · ${incident.unit}</dd></div>
            <div><dt>Focus</dt><dd>${incident.topic}</dd></div></dl>
          <h3>Expected behavior</h3><p>${incident.contract}</p>
        </section>
        <section class="panel signal"><h2>${icon('activity')} Signal evidence</h2>${evidence(incident, record)}</section>
        <details class="panel deployed" ${stage === 1 ? 'open' : ''}><summary>Deployed function</summary>
          <pre><code>${escape(incident.starter)}</code></pre></details>
      </aside>
      <section class="panel work-panel">
        ${stageContent(incident, record, stage, language, languages, formData)}
        ${instructions(message)}
      </section>
    </div>
  </main>`;
}

export function testResults(incident, result) {
  if (result.error) return `<strong class="failed">The repair could not run</strong><pre>${escape(result.error)}</pre>`;
  const checks = Array.isArray(result.results) ? result.results : [];
  const passed = checks.filter((check) => check.passed).length;
  return `<strong class="${passed === incident.tests.length ? 'passed' : 'failed'}">${passed}/${incident.tests.length} checks passed</strong>
    <ul>${checks.map((check, index) => `<li>${icon(check.passed ? 'check' : 'x')}
      <span>${escape(incident.tests[index]?.label ?? `Check ${index + 1}`)}${check.passed ? '' :
      check.error ? ` · ${escape(check.error)}` : ` · Expected <code>${json(incident.tests[index]?.expected)}</code>, got <code>${json(check.actual)}</code>`}</span></li>`).join('')}</ul>`;
}

export function logPage(lab) {
  const completed = incidents.filter(({ id }) => lab.records[id]?.closed);
  return `<main class="shell page">
    <div class="page-heading"><p class="overline">${icon('book')} Field records</p><h1>Shift log</h1>
      <p>Review the cause, safeguard, and note from each incident you close.</p></div>
    <div class="log-entries">${completed.length ? completed.map((incident) => {
      const record = lab.records[incident.id];
      return `<article class="panel log-entry"><p class="overline">${incident.station}</p><h2>${incident.title}</h2>
        <p>${escape(incident.hypotheses[incident.cause].feedback)}</p>
        <dl><div><dt>Safeguard</dt><dd>${escape(incident.protections[incident.protection])}</dd></div>
          ${record.closed.notes ? `<div><dt>Your note</dt><dd>${escape(record.closed.notes)}</dd></div>` : ''}</dl>
        <a class="button secondary" href="${caseLink(incident)}">Review incident</a>
      </article>`;
    }).join('') : '<div class="panel empty"><h2>No closed incidents yet</h2><a class="button primary" href="#desk">Open the incident desk</a></div>'}</div>
    ${sectorReports(lab)}
  </main>`;
}

export function crewPage(online) {
  return `<main class="shell page"><div class="page-heading"><p class="overline">${icon('users')} Coastal monitoring network</p>
    <h1>Crew standings</h1><p>Each closed incident and cleared trial is worth one point. Ties go to the player who reached the score first.</p></div>
    <section class="panel standings" id="standings" aria-live="polite">${online ? 'Loading standings…' : 'Start the Tidebyte server to use shared standings.'}</section>
  </main>`;
}

export function standings(players) {
  return players.length ? `<table><thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Incidents</th><th scope="col">Trials</th><th scope="col">Points</th></tr></thead>
    <tbody>${players.map(({ username, closed, trials, score }, index) => `<tr><td>${index + 1}</td><td>${escape(username)}</td><td>${closed}</td><td>${trials}</td><td>${score}</td></tr>`).join('')}</tbody></table>`
    : 'Sign in and close an incident to add your name to the standings.';
}

export function settingsDialog(title) {
  return `<form id="settings-form"><div class="dialog-head"><h2>Settings</h2>
    <button type="button" class="icon-button" data-action="close" aria-label="Close settings">${icon('x')}</button></div>
    <label class="field" for="app-title">App name<input id="app-title" name="title" type="text" maxlength="40" value="${escape(title)}" required></label>
    <p class="muted">This name is saved in your browser.</p>
    <button class="button primary" type="submit">Save name</button></form>`;
}

export function accountDialog(account, deleting) {
  const title = deleting ? 'Delete account' : 'Player account';
  let body;
  if (deleting) {
    body = `<p>Deleting your account permanently removes your incident log and standings entry.</p>
      <label class="field">Confirm password<input name="password" type="password" autocomplete="current-password" minlength="10" maxlength="128" required></label>
      <button class="button secondary" type="submit" value="delete">Permanently delete account</button>`;
  } else if (account) {
    body = `<p>Signed in as <strong>${escape(account.username)}</strong>.</p>
      <div class="dialog-actions"><button class="button secondary" type="submit" value="logout">Sign out</button>
        <button class="button secondary" type="button" data-action="delete-account">Delete account</button></div>`;
  } else {
    body = `<p class="muted">Sign in to sync your incident log and join crew standings. Guest records stay in this browser.</p>
      <label class="field">Username<input name="username" autocomplete="username" required minlength="3" maxlength="24" pattern="[a-zA-Z0-9_\\-]{3,24}"></label>
      <label class="field">Password<input type="password" name="password" required minlength="10" maxlength="128" autocomplete="current-password"></label>
      <div class="dialog-actions"><button class="button primary" type="submit" value="login">Sign in</button>
        <button class="button secondary" type="submit" value="register">Create account</button></div>`;
  }
  return `<form id="account-form" data-default="${deleting ? 'delete' : 'login'}"><div class="dialog-head"><h2>${title}</h2>
    <button type="button" class="icon-button" data-action="close" aria-label="Close account">${icon('x')}</button></div>
    ${body}<p class="failed" id="account-error" role="status"></p></form>`;
}
