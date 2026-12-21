import { newQuickJSWASMModuleFromVariant, newVariant } from 'quickjs-emscripten-core';
import releaseSync from '@jitl/quickjs-wasmfile-release-sync';

// A repair can return anything (BigInt, a circular object, NaN, undefined).
// Convert it to a JSON-safe value so reporting the failed check cannot throw
// in the worker, in postMessage, or when the server serializes the response.
export function jsonSafe(value, seen = new WeakSet()) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[circular]';
  seen.add(value);
  const safe = Array.isArray(value)
    ? value.map((entry) => jsonSafe(entry, seen))
    : Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, jsonSafe(entry, seen)]));
  seen.delete(value);
  return safe;
}


// Structural equality for check results. Unlike JSON.stringify comparison,
// object key order does not matter, -0 equals 0, and floats that differ
// only by rounding (relative tolerance 1e-9) still pass -- while genuinely
// different values, array order, and extra/missing keys still fail.
export function deepEqual(actual, expected) {
  if (typeof actual === 'number' && typeof expected === 'number') {
    if (Number.isNaN(actual) && Number.isNaN(expected)) return true;
    if (!Number.isFinite(actual) || !Number.isFinite(expected)) return actual === expected;
    const scale = Math.max(1, Math.abs(actual), Math.abs(expected));
    return Math.abs(actual - expected) <= 1e-9 * scale;
  }
  if (actual === expected) return true;
  if (!actual || !expected || typeof actual !== 'object' || typeof expected !== 'object') return false;
  if (Array.isArray(actual) !== Array.isArray(expected)) return false;
  if (Array.isArray(actual)) {
    return actual.length === expected.length &&
      actual.every((entry, index) => deepEqual(entry, expected[index]));
  }
  const actualKeys = Object.keys(actual);
  const expectedKeys = Object.keys(expected);
  return actualKeys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(actual, key) && deepEqual(actual[key], expected[key]));
}

const MAX_CODE_CHARS = 65536;
const MAX_TESTS = 50;
const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

// Validate the grading request up front so malformed input (from a stale
// client or a hand-crafted server payload) returns a reportable error
// instead of throwing inside the worker.
export function validateGradeRequest(request) {
  if (!request || typeof request !== 'object') return 'Grading request is missing.';
  const { code, functionName, tests } = request;
  if (typeof code !== 'string' || !code.trim()) return 'Repair code is empty.';
  if (code.length > MAX_CODE_CHARS) return `Repair code is too large (limit ${MAX_CODE_CHARS} characters).`;
  if (typeof functionName !== 'string' || !IDENTIFIER.test(functionName)) return 'Invalid function name.';
  if (!Array.isArray(tests) || tests.length === 0) return 'No checks to run.';
  if (tests.length > MAX_TESTS) return `Too many checks (limit ${MAX_TESTS}).`;
  if (tests.some((test) => !test || typeof test !== 'object' || !Array.isArray(test.args) || !('expected' in test))) {
    return 'A check is malformed.';
  }
  return null;
}

export async function gradeJavaScript({ code, functionName, tests }, wasmLocation) {
  const invalid = validateGradeRequest({ code, functionName, tests });
  if (invalid) return { error: invalid };
  const variant = wasmLocation ? newVariant(releaseSync, { wasmLocation }) : releaseSync;
  const QuickJS = await newQuickJSWASMModuleFromVariant(variant);
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(16 * 1024 * 1024);
  runtime.setMaxStackSize(512 * 1024);
  const context = runtime.newContext();
  try {
    const results = [];
    for (const test of tests) {
      const deadline = performance.now() + 400;
      runtime.setInterruptHandler(() => performance.now() > deadline);
      const expression = `((${functionName}) => ${functionName}(...${JSON.stringify(test.args)}))`;
      const result = context.evalCode(`(() => {\n${code}\nreturn ${expression}(${functionName});\n})()`, 'solution.js');
      if (result.error) {
        const error = context.dump(result.error);
        result.error.dispose();
        return { error: error?.message ?? String(error) };
      }
      const actual = jsonSafe(context.dump(result.value));
      result.value.dispose();
      results.push({ passed: deepEqual(actual, jsonSafe(test.expected)), actual });
    }
    return { results };
  } finally {
    context.dispose();
    runtime.dispose();
  }
}
