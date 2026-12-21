import assert from 'node:assert/strict';
import test from 'node:test';
import { incidents } from '../src/incidents.js';
import { gradeJavaScript, jsonSafe } from '../src/grade-js.js';

const [first] = incidents;
const grade = (code, tests = first.tests) =>
  gradeJavaScript({ code, functionName: first.functionName, tests });

test('jsonSafe makes any return value JSON-serializable', () => {
  const circular = { name: 'loop' };
  circular.self = circular;
  assert.deepEqual(jsonSafe(circular), { name: 'loop', self: '[circular]' });
  assert.equal(jsonSafe(10n), '10');
  assert.equal(jsonSafe(Number.NaN), 'NaN');
  assert.equal(jsonSafe(undefined), 'undefined');
  assert.deepEqual(jsonSafe([1, 'a', null, true]), [1, 'a', null, true]);
  assert.doesNotThrow(() => JSON.stringify(jsonSafe(circular)));
});

test('the guest grader passes a correct repair and fails the starter', async () => {
  const fixed = await grade('function validReadings(samples) { return samples.filter((s) => s !== -999); }');
  assert.equal(fixed.results.length, 5);
  assert.ok(fixed.results.every(({ passed }) => passed));

  const starter = await grade(first.starter);
  assert.ok(starter.results.some(({ passed }) => !passed));
  assert.deepEqual(starter.results[1].actual, [4, -2]);
});

test('syntax errors and missing functions report an error, not a crash', async () => {
  assert.match((await grade('function validReadings( {')).error, /.+/);
  assert.match((await grade('const other = 1;')).error, /validReadings/);
});

test('exotic return values fail checks with a reportable actual value', async () => {
  const bigint = await grade('function validReadings() { return 10n; }', [first.tests[0]]);
  assert.deepEqual(bigint.results, [{ passed: false, actual: '10' }]);

  const circular = await grade(
    'function validReadings() { const value = {}; value.self = value; return value; }',
    [first.tests[0]],
  );
  assert.equal(circular.results[0].passed, false);
  assert.doesNotThrow(() => JSON.stringify(circular));
});

test('an infinite loop is interrupted instead of hanging the grader', async () => {
  const result = await grade('function validReadings() { while (true) {} }', [first.tests[0]]);
  assert.match(result.error, /.+/);
});
