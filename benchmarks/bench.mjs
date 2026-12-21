// Measured micro-benchmarks for Tidebyte's local work: QuickJS grading,
// trial simulation, saved-progress normalization, and result equality.
//   npm run bench          table
//   npm run bench -- --json
// Medians over repeated runs on the executing machine. Native (Docker)
// grading is not measured here; it is dominated by container startup.
import { performance } from 'node:perf_hooks';
import { progressAnalytics } from '../src/analytics.js';
import { sectors, simulateTrial, strategies } from '../src/expedition.js';
import { deepEqual, gradeJavaScript } from '../src/grade-js.js';
import { incidents } from '../src/incidents.js';
import { newLab, normalizeLab } from '../src/lab.js';

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function bench(label, fn, iterations, repeats = 5) {
  const samples = [];
  for (let repeat = 0; repeat < repeats; repeat += 1) {
    const start = performance.now();
    for (let i = 0; i < iterations; i += 1) await fn();
    samples.push((performance.now() - start) / iterations);
  }
  return {
    benchmark: label,
    iterations_per_repeat: iterations,
    median_ms_per_op: Math.round(median(samples) * 10000) / 10000,
    min_ms_per_op: Math.round(Math.min(...samples) * 10000) / 10000,
  };
}

const [first] = incidents;
const reference = 'function validReadings(samples) { return samples.filter((s) => s !== -999); }';
const graded = await gradeJavaScript({ code: reference, functionName: first.functionName, tests: first.tests });
if (!graded.results?.every(({ passed }) => passed)) throw new Error('benchmark fixture must pass grading');

const lab = newLab();
for (const sector of sectors) {
  lab.trials[sector.id] = true;
  for (const id of sector.cases) {
    lab.records[id] = { probes: [{ index: 0, mismatch: true }], closed: { notes: '', time: 1 } };
  }
}
const nested = { a: [1, 2.5, { b: 'x', c: [true, null] }], d: { e: [3, 4, 5] } };

const rows = [
  await bench('gradeJavaScript: 5 checks, QuickJS WASM', () =>
    gradeJavaScript({ code: reference, functionName: first.functionName, tests: first.tests }), 20),
  await bench('simulateTrial: all 3 sectors x 3 strategies', () => {
    for (const sector of sectors) {
      for (const strategy of Object.keys(strategies)) simulateTrial(lab, sector, strategy);
    }
  }, 1000),
  await bench('progressAnalytics: completed lab', () => progressAnalytics(lab), 1000),
  await bench('normalizeLab: completed lab', () => normalizeLab(structuredClone(lab)), 1000),
  await bench('deepEqual: nested result object', () => deepEqual(nested, structuredClone(nested)), 10000),
];

const payload = { node: process.version, platform: `${process.platform}/${process.arch}`, results: rows };
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(payload, null, 2));
} else {
  console.log(`Node ${payload.node} on ${payload.platform}`);
  for (const row of rows) {
    console.log(`${row.benchmark.padEnd(48)} median ${String(row.median_ms_per_op).padStart(9)} ms/op` +
      `  (min ${row.min_ms_per_op}, n=${row.iterations_per_repeat}x5)`);
  }
}
