import assert from 'node:assert/strict';
import test from 'node:test';
import { incidents } from '../src/incidents.js';
import { closedCount, newLab, normalizeLab, patchLab, stepOf } from '../src/lab.js';
import {
  caseAvailable, credits, crewStats, expeditionAction, expeditionScore,
  findSector, sectorOpen, simulateTrial, trialReady,
} from '../src/expedition.js';

const [first] = incidents;
const failingProbe = first.probes.findIndex(({ expected }, index) => index === 1 && expected);

function labWith(closedIds, extra = {}) {
  return {
    revision: 0,
    records: Object.fromEntries(closedIds.map((id) => [id, { probes: [], closed: { notes: '', time: 1 } }])),
    trials: {},
    gear: { owned: [], equipped: {} },
    ...extra,
  };
}

test('an incident walks reproduce -> diagnose -> repair -> debrief -> closed', () => {
  let lab = newLab();
  assert.equal(stepOf(lab.records[first.id]), 0);

  // A matching probe does not advance the incident.
  let outcome = patchLab(lab, first, 'probe', { index: 0, actual: [7, 11, 3], passed: true });
  lab = outcome.lab;
  assert.equal(stepOf(lab.records[first.id]), 0);

  outcome = patchLab(lab, first, 'probe', { index: failingProbe, actual: [4, -2], passed: false });
  lab = outcome.lab;
  assert.equal(stepOf(lab.records[first.id]), 1);
  const revisionAfterProbes = lab.revision;

  // Re-running the same probe is a no-op, and a wrong diagnosis stays put.
  assert.equal(patchLab(lab, first, 'probe', { index: failingProbe, actual: [], passed: false }).lab, undefined);
  const wrongCause = (first.cause + 1) % first.hypotheses.length;
  assert.equal(patchLab(lab, first, 'diagnose', wrongCause).lab, undefined);
  assert.equal(lab.revision, revisionAfterProbes);

  lab = patchLab(lab, first, 'diagnose', first.cause).lab;
  assert.equal(stepOf(lab.records[first.id]), 2);

  // An unsupported repair language is rejected instead of being recorded.
  assert.equal(patchLab(lab, first, 'repair', 'cobol').lab, undefined);
  assert.equal(patchLab(lab, first, 'repair', { language: 'python' }).lab, undefined);
  lab = patchLab(lab, first, 'repair', 'python').lab;
  assert.equal(stepOf(lab.records[first.id]), 3);

  const wrongSafeguard = (first.protection + 1) % first.protections.length;
  assert.equal(patchLab(lab, first, 'debrief', { choice: wrongSafeguard, notes: '' }).lab, undefined);
  lab = patchLab(lab, first, 'debrief', { choice: first.protection, notes: '  watch zero  ' }).lab;
  assert.equal(stepOf(lab.records[first.id]), 4);
  assert.equal(lab.records[first.id].closed.notes, 'watch zero');
  assert.equal(closedCount(lab), 1);
});

test('malformed actions and saved progress do not throw', () => {
  const lab = newLab();
  for (const value of [null, undefined, 'x', 3, []]) {
    assert.ok(patchLab(lab, first, 'probe', value).message);
    assert.ok(patchLab(lab, first, 'debrief', value).message);
  }
  assert.equal(stepOf({ diagnosed: true }), 2);
  assert.equal(stepOf({ probes: 'nope' }), 0);
  assert.equal(closedCount({}), 0);
  assert.equal(closedCount(null), 0);

  assert.deepEqual(normalizeLab(null), { revision: 0, records: {}, trials: {}, gear: { owned: [], equipped: {} } });
  const normalized = normalizeLab({
    revision: -2,
    records: { 'ghost-zero': { closed: { notes: '', time: 1 } }, junk: 'x' },
    gear: { owned: ['coil', 7], equipped: 'nope' },
  });
  assert.equal(normalized.revision, 0);
  assert.deepEqual(normalized.records['ghost-zero'].probes, []);
  assert.equal(normalized.records.junk, undefined);
  assert.deepEqual(normalized.gear, { owned: ['coil'], equipped: {} });
});

test('sectors unlock in order and trials need both incidents closed', () => {
  const fresh = labWith([]);
  assert.equal(sectorOpen(fresh, 'harbor'), true);
  assert.equal(sectorOpen(fresh, 'relay'), false);
  assert.equal(caseAvailable(fresh, 'ghost-zero'), true);
  assert.equal(caseAvailable(fresh, 'replay-burst'), false);
  assert.equal(caseAvailable(fresh, 'unknown-case'), false);
  assert.equal(trialReady(fresh, findSector('harbor')), false);

  const harborDone = labWith(['ghost-zero', 'red-line']);
  assert.equal(trialReady(harborDone, findSector('harbor')), true);
  assert.equal(sectorOpen(harborDone, 'relay'), false);

  const cleared = expeditionAction(harborDone, 'trial', 'harbor', 'guarded');
  assert.equal(cleared.result.victory, true);
  assert.equal(sectorOpen(cleared.lab, 'relay'), true);
  assert.equal(expeditionScore(cleared.lab), 3);
  // Replaying a cleared trial awards no second reward.
  const replay = expeditionAction(cleared.lab, 'trial', 'harbor', 'guarded');
  assert.equal(replay.lab, undefined);
  assert.equal(credits(cleared.lab), 2 * 35 + 30);

  assert.match(expeditionAction(harborDone, 'trial', 'harbor', 'bogus').message, /strategy/);
  assert.throws(() => simulateTrial(harborDone, findSector('harbor'), 'bogus'), /strategy/);
});

test('credits, buying, and equipping respect prices, sectors, and slots', () => {
  const broke = labWith(['ghost-zero']); // 35 credits
  assert.equal(credits(broke), 35);
  assert.equal(expeditionAction(broke, 'buy', 'damper').lab, undefined); // costs 42
  assert.equal(expeditionAction(broke, 'buy', 'lining').lab, undefined); // relay sector locked
  assert.equal(expeditionAction(broke, 'equip', 'coil').lab, undefined); // not owned
  assert.equal(expeditionAction(broke, 'buy', 'nope').lab, undefined);

  let lab = labWith(['ghost-zero', 'red-line']); // 70 credits
  lab = expeditionAction(lab, 'buy', 'coil').lab;
  assert.equal(credits(lab), 40);
  assert.equal(expeditionAction(lab, 'buy', 'coil').lab, undefined); // already owned
  lab = expeditionAction(lab, 'buy', 'tuner').lab;
  assert.equal(credits(lab), 5);

  lab = expeditionAction(lab, 'equip', 'coil').lab;
  assert.equal(crewStats(lab).impact, 13 + 2 + 8);
  // Equipping another Module replaces the first; equipping it again removes it.
  lab = expeditionAction(lab, 'equip', 'tuner').lab;
  assert.deepEqual(lab.gear.equipped, { Module: 'tuner' });
  lab = expeditionAction(lab, 'equip', 'tuner').lab;
  assert.deepEqual(lab.gear.equipped, {});
});

test('the offshore trial needs gear, and a geared craft can clear it', () => {
  const all = incidents.map(({ id }) => id);
  const bare = labWith(all, { trials: { harbor: true, relay: true } });
  for (const strategy of ['impulse', 'carrier', 'guarded']) {
    assert.equal(simulateTrial(bare, findSector('offshore'), strategy).victory, false, strategy);
  }
  const geared = labWith(all, {
    trials: { harbor: true, relay: true },
    gear: { owned: ['buffer', 'tuner', 'damper'], equipped: { Hull: 'buffer', Module: 'tuner', Control: 'damper' } },
  });
  const result = simulateTrial(geared, findSector('offshore'), 'carrier');
  assert.equal(result.victory, true);
  assert.ok(result.hull > 0 && result.rounds.length <= 40);
});
