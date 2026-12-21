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

export async function gradeJavaScript({ code, functionName, tests }, wasmLocation) {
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
      results.push({ passed: JSON.stringify(actual) === JSON.stringify(test.expected), actual });
    }
    return { results };
  } finally {
    context.dispose();
    runtime.dispose();
  }
}
