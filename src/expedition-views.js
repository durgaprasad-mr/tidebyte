import { findIncident } from './incidents.js';
import { availableEquipment, caseAvailable, credits, crewStats, equipment, gearOf, isCleared, sectorOpen, sectors, strategies, trialReady } from './expedition.js';
import { icon } from './icons.js';
import { escape } from './html.js';

const statNames = { hull: 'Hull', impact: 'Impact', signal: 'Signal', plating: 'Plating', filtering: 'Filtering' };

function statsView(stats) {
  return `<dl class="crew-stats">${Object.entries(stats).map(([stat, value]) =>
    `<div><dt>${statNames[stat]}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

export function stationMap(lab) {
  return `<main class="shell page"><div class="page-heading"><p class="overline">${icon('map')} Coastal monitoring network</p>
    <h1>Station map</h1><p>Close the incidents in each sector to unlock its trial. A clear trial opens the route to the next sector.</p></div>
    <div class="station-map">${sectors.map((sector) => {
      const open = sectorOpen(lab, sector.id);
      const cleared = isCleared(lab, sector.id);
      const ready = trialReady(lab, sector);
      return `<section class="panel sector ${open ? '' : 'sector-locked'}">
        <header class="sector-heading"><span class="queue-icon ${cleared ? 'resolved' : ''}">${icon(cleared ? 'check' : open ? 'waves' : 'lock')}</span>
          <div><h2>${sector.name}</h2><p>${sector.briefing}</p></div>
          <span class="sector-state">${cleared ? 'Cleared' : open ? 'Open' : 'Locked'}</span></header>
        <div class="sector-grid"><div class="sector-cases">${sector.cases.map((id) => {
          const incident = findIncident(id);
          const available = caseAvailable(lab, id);
          const complete = Boolean(lab.records[id]?.closed);
          const label = `<span class="station-node-icon">${icon(complete ? 'check' : available ? 'activity' : 'lock')}</span>
            <span><strong>${incident.title}</strong><span>${incident.station}${complete ? ' · Closed' : ''}</span></span>`;
          return available ? `<a class="station-node" href="#incident/${id}">${label}</a>` :
            `<div class="station-node node-locked">${label}</div>`;
        }).join('')}</div><span class="station-connector" aria-hidden="true"></span>
          <div class="sector-end">${ready
            ? `<a class="station-node trial-node ${cleared ? 'resolved' : ''}" href="#trial/${sector.id}">${icon(cleared ? 'check' : 'zap')}
                <span><strong>${sector.trial}</strong><span>${cleared ? 'Replay trial' : 'Sector trial'}</span></span></a>`
            : `<div class="station-node trial-node node-locked">${icon('lock')}
                <span><strong>${sector.trial}</strong><span>Close both incidents to enter</span></span></div>`}</div>
        </div></section>`;
    }).join('')}</div></main>`;
}

export function lockedPage(label) {
  return `<main class="shell page"><div class="panel empty"><span class="queue-icon">${icon('lock')}</span>
    <h1>${label} locked</h1><p>Check the station map for the prerequisites.</p>
    <a class="button primary" href="#map">Open station map</a></div></main>`;
}

function bonuses(item) {
  return Object.entries(item.boosts).map(([stat, bonus]) => `+${bonus} ${statNames[stat]}`).join(' · ');
}

export function supplyPage(lab, shopping, message) {
  const gear = gearOf(lab);
  const items = shopping ? equipment : equipment.filter(({ id }) => gear.owned.includes(id));
  return `<main class="shell page">
    <div class="page-heading"><p class="overline">${icon(shopping ? 'store' : 'pack')} Expedition equipment</p>
    <h1>${shopping ? 'Supply shop' : 'Loadout'}</h1><p>${shopping ? 'Spend credits earned from incidents and trials.' : 'Equip one item per slot to change your trial stats.'}</p></div>
    <div class="funds">${icon('coins')} <strong>${credits(lab)}</strong> supply credits</div>
    ${shopping ? '' : statsView(crewStats(lab))}
    ${message ? `<p class="feedback expedition-feedback" role="status">${escape(message)}</p>` : ''}
    ${items.length ? `<div class="gear-grid">${items.map((item) => {
      const owned = gear.owned.includes(item.id);
      const active = gear.equipped[item.slot] === item.id;
      const open = availableEquipment(lab, item);
      const disabled = shopping && (!open || owned || credits(lab) < item.price);
      let label = active ? 'Unequip' : 'Equip';
      if (shopping) {
        if (owned) label = 'Owned';
        else if (!open) label = `Unlock ${sectors.find(({ id }) => id === item.sector).name}`;
        else label = `Buy for ${item.price}`;
      }
      return `<article class="panel gear-card"><span class="overline">${item.slot}${active ? ' · Equipped' : ''}</span><h2>${item.name}</h2>
        <p>${item.description}</p><p class="gear-bonuses">${bonuses(item)}</p>
        <button class="button ${shopping ? 'primary' : 'secondary'}" data-expedition="${shopping ? 'buy' : 'equip'}" data-id="${item.id}" ${disabled ? 'disabled' : ''}>${label}</button></article>`;
    }).join('')}</div>` : `<div class="panel empty"><h2>Your equipment inventory is empty</h2><a class="button primary" href="#shop">Visit supply shop</a></div>`}
  </main>`;
}

function hullMeter(label, current, capacity) {
  return `<div class="hull-meter"><div><strong>${label}</strong><span>${current}/${capacity}</span></div>
    <progress aria-label="${label} hull" value="${current}" max="${capacity}"></progress></div>`;
}

export function trialPage(lab, sector, { result, message, strategy, playing }) {
  const stats = crewStats(lab);
  const threats = result?.threats ?? sector.threats;
  return `<main class="shell page">
    <a class="back" href="#map">${icon('arrowLeft')} Station map</a>
    <div class="incident-header"><div><p class="overline">${icon('zap')} ${sector.name}</p><h1>${sector.trial}</h1></div></div>
    <div class="trial-grid"><section class="panel trial-controls">
      <h2>Response craft</h2>${hullMeter('Your craft', result?.hull ?? stats.hull, result?.maxHull ?? stats.hull)}
      ${statsView(stats)}
      <form id="trial-form" data-id="${sector.id}"><label class="field" for="strategy">Response strategy</label>
        <select id="strategy" name="strategy" ${playing ? 'disabled' : ''}>${Object.entries(strategies).map(([id, plan]) =>
          `<option value="${id}" ${id === strategy ? 'selected' : ''}>${plan.name}</option>`).join('')}</select>
        <p id="strategy-detail" class="muted">${strategies[strategy].description}</p>
        <div class="trial-actions"><button class="button primary" type="submit" ${playing ? 'disabled' : ''}>${icon('play')} ${playing ? 'Running trial…' : result ? 'Run again' : 'Run trial'}</button>
          <a class="button secondary" href="#gear">Review loadout</a></div></form>
    </section><section class="panel trial-display">
      <h2>Simulated threats</h2>
      ${threats.map((threat) => hullMeter(threat.name, threat.remaining ?? threat.hull, threat.hull)).join('')}
      ${message ? `<p class="feedback" role="status">${escape(message)}</p>` : '<p class="muted">Each round the craft engages the first active threat. Surviving threats respond.</p>'}
      ${result ? `<section class="trial-log"><h3>${playing ? 'Rounds in progress' : result.victory ? 'Trial cleared' : 'Trial failed'}</h3>
        <ol>${result.rounds.map(({ round, target, dealt, taken, down }) => `<li>Round ${round} · ${dealt} damage to ${target} · ${taken} damage taken${down ? ' · threat cleared' : ''}</li>`).join('')}</ol></section>` : ''}
      ${result?.victory && !playing ? '<div class="trial-actions"><a class="button primary" href="#map">Continue on station map</a><a class="button secondary" href="#log">Read shift log</a></div>' : ''}
    </section></div>
  </main>`;
}

export function sectorReports(lab) {
  const reports = sectors.filter(({ id }) => isCleared(lab, id));
  if (!reports.length) return '';
  return `<section class="sector-reports"><h2>Sector reports</h2><div class="log-entries">${reports.map((sector) =>
    `<article class="panel log-entry"><p class="overline">${sector.name}</p><h3>${sector.trial}</h3><p>${sector.report}</p></article>`).join('')}</div></section>`;
}
