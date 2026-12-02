import { newQuickJSWASMModuleFromVariant, newVariant } from 'quickjs-emscripten-core';
import releaseSync from '@jitl/quickjs-wasmfile-release-sync';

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
      const actual = context.dump(result.value);
      result.value.dispose();
      results.push({ passed: JSON.stringify(actual) === JSON.stringify(test.expected), actual });
    }
    return { results };
  } finally {
    context.dispose();
    runtime.dispose();
  }
}
