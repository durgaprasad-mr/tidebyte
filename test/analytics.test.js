import assert from 'node:assert/strict';
import test from 'node:test';
import { progressAnalytics } from '../src/analytics.js';
import { deepEqual, gradeJavaScript, validateGradeRequest } from '../src/grade-js.js';
import { newLab } from '../src/lab.js';

test('deepEqual ignores object key order but not values or extra keys', () => {
  assert.equal(deepEqual({ a: 1, b: [2, 3] }, { b: [2, 3], a: 1 }), true);
  assert.equal(deepEqual({ a: 1 }, { a: 1, b: 2 }), false);
  assert.equal(deepEqual([1, 2], [2, 1]), false);
  assert.equal(deepEqual({ a: { b: 1 } }, { a: { b: 2 } }), false);
});

test('deepEqual tolerates float rounding, not real differences', () => {
  assert.equal(deepEqual(0.1 + 0.2, 0.3), true);
  assert.equal(deepEqual(-0, 0), true);
  assert.equal(deepEqual(1.000001, 1), false);
  assert.equal(deepEqual(Number.NaN, Number.NaN), true);
  assert.equal(deepEqual('1', 1), false);
  assert.equal(deepEqual(null, undefined), false);
});

test('validateGradeRequest rejects malformed requests with a message', () => {
  const good = { code: 'function f() {}', functionName: 'f', tests: [{ args: [], expected: 1 }] };
  assert.equal(validateGradeRequest(good), null);
  assert.match(validateGradeRequest(null), /missing/);
  assert.match(validateGradeRequest({ ...good, code: '  ' }), /empty/);
  assert.match(validateGradeRequest({ ...good, code: 'x'.repeat(70000) }), /too large/);
  assert.match(validateGradeRequest({ ...good, functionName: 'f;evil()' }), /Invalid function/);
  assert.match(validateGradeRequest({ ...good, tests: [] }), /No checks/);
  assert.match(validateGradeRequest({ ...good, tests: [{ args: 'no' }] }), /malformed/);
});

test('grader returns validation errors instead of throwing', async () => {
  assert.match((await gradeJavaScript({ code: '', functionName: 'f', tests: [] })).error, /empty/);
  assert.match((await gradeJavaScript(null ?? {})).error, /.+/);
});

test('grader passes key-reordered and float-rounded object results', async () => {
  const result = await gradeJavaScript({
    code: 'function f() { return { total: 0.1 + 0.2, count: 2 }; }',
    functionName: 'f',
    tests: [{ args: [], expected: { count: 2, total: 0.3 } }],
  });
  assert.deepEqual(result.results, [{ passed: true, actual: { total: 0.30000000000000004, count: 2 } }]);
});

test('progressAnalytics reports a fresh lab honestly', () => {
  const stats = progressAnalytics(newLab());
  assert.equal(stats.closed, 0);
  assert.equal(stats.totalCases, 6);
  assert.equal(stats.completionPercent, 0);
  assert.equal(stats.probeHitRate, null);
  assert.equal(stats.nextSector, 'harbor');
});

test('progressAnalytics counts closed cases, trials, probes, and credits', () => {
  const lab = newLab();
  lab.records['ghost-zero'] = {
    probes: [{ index: 0, mismatch: true }, { index: 1, mismatch: false }],
    diagnosed: true, repair: { language: 'javascript' }, closed: { notes: '', time: 1 },
  };
  lab.records['red-line'] = { probes: [{ index: 0, mismatch: true }], closed: { notes: '', time: 2 } };
  lab.trials.harbor = true;
  const stats = progressAnalytics(lab);
  assert.equal(stats.closed, 2);
  assert.equal(stats.trialsCleared, 1);
  assert.equal(stats.completionPercent, 33.3);
  assert.equal(stats.probeHitRate, 0.667);
  assert.equal(stats.credits, 2 * 35 + 30);
  assert.equal(stats.sectors[0].complete, true);
  assert.equal(stats.nextSector, 'relay');
});

test('progressAnalytics survives corrupt saved progress', () => {
  for (const junk of [null, undefined, 42, 'x', { records: 'no', trials: [], gear: 1 }]) {
    const stats = progressAnalytics(junk);
    assert.equal(stats.closed, 0);
    assert.equal(stats.totalCases, 6);
  }
});
