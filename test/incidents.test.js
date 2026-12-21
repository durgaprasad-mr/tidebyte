import assert from 'node:assert/strict';
import test from 'node:test';
import { findIncident, incidents } from '../src/incidents.js';
import { sectors } from '../src/expedition.js';

// Reference repairs: proving each incident's checks are passable also proves
// the probes, checks, and contracts agree with each other.
const solutions = {
  'ghost-zero': 'function validReadings(samples) { return samples.filter((s) => s !== -999); }',
  'red-line': 'function firstAlarm(heights, limit) { return heights.findIndex((h) => h >= limit); }',
  'replay-burst': `function uniquePackets(packets) {
    const seen = new Set(); const readings = [];
    for (const [sequence, reading] of packets) {
      if (!seen.has(sequence)) { seen.add(sequence); readings.push(reading); }
    }
    return readings;
  }`,
  'midnight-clock': `function unrollClock(minutes) {
    let offset = 0;
    return minutes.map((minute, index) => {
      if (index > 0 && minute < minutes[index - 1]) offset += 1440;
      return minute + offset;
    });
  }`,
  'quiet-channel': `function smoothCurrent(samples, width) {
    return samples.map((_, index) => {
      const window = samples.slice(Math.max(0, index - width + 1), index + 1);
      return Math.floor(window.reduce((sum, value) => sum + value, 0) / window.length);
    });
  }`,
  'storm-queue': `function peakTraffic(arrivals, span) {
    let start = 0; let peak = 0;
    for (let end = 0; end < arrivals.length; end++) {
      while (arrivals[end] - arrivals[start] >= span) start++;
      peak = Math.max(peak, end - start + 1);
    }
    return peak;
  }`,
};

const evaluate = (incident, code) =>
  new Function(`${code}\nreturn ${incident.functionName};`)();

test('there are six incidents with unique ids, each placed in exactly one sector', () => {
  assert.equal(incidents.length, 6);
  assert.equal(new Set(incidents.map(({ id }) => id)).size, 6);
  assert.deepEqual(sectors.flatMap(({ cases }) => cases).sort(),
    incidents.map(({ id }) => id).sort());
  assert.equal(findIncident('ghost-zero').title, 'The vanishing zero');
  assert.equal(findIncident('nope'), undefined);
});

test('every incident has five checks and valid answer indexes', () => {
  for (const incident of incidents) {
    assert.equal(incident.probes.length, 3, incident.id);
    assert.equal(incident.checks.length, 2, incident.id);
    assert.equal(incident.tests.length, 5, incident.id);
    assert.ok(incident.hypotheses[incident.cause], incident.id);
    assert.ok(incident.protections[incident.protection], incident.id);
    assert.equal(incident.inputTypes.length, incident.parameters.split(', ').length, incident.id);
  }
});

test('each deployed starter reproduces a failure on at least one probe', () => {
  for (const incident of incidents) {
    const fn = evaluate(incident, incident.starter);
    const probeResults = incident.probes.map(({ args, expected }) =>
      JSON.stringify(fn(...structuredClone(args))) === JSON.stringify(expected));
    assert.ok(probeResults.includes(false), `${incident.id} starter should fail a probe`);
    assert.ok(probeResults.includes(true), `${incident.id} starter should pass a probe`);
  }
});

test('a correct repair passes all five checks for every incident', () => {
  for (const incident of incidents) {
    const fn = evaluate(incident, solutions[incident.id]);
    for (const { label, args, expected } of incident.tests) {
      assert.deepEqual(fn(...structuredClone(args)), expected, `${incident.id}: ${label}`);
    }
  }
});
