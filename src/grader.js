import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import releaseSync from '@jitl/quickjs-wasmfile-release-sync';

self.onmessage = async ({ data: { code, functionName, tests } }) => {
  let runtime;
  let context;
  try {
    const QuickJS = await newQuickJSWASMModuleFromVariant(releaseSync);
    runtime = QuickJS.newRuntime();
    runtime.setMemoryLimit(16 * 1024 * 1024);
    runtime.setMaxStackSize(512 * 1024);
    context = runtime.newContext();
    const results = [];

    for (const test of tests) {
      const deadline = performance.now() + 400;
      runtime.setInterruptHandler(() => performance.now() > deadline);
      const expression = `((${functionName}) => ${functionName}(...${JSON.stringify(test.args)}))`;
      const result = context.evalCode(`(() => {\n${code}\nreturn ${expression}(${functionName});\n})()`, 'solution.js');
      if (result.error) {
        const error = context.dump(result.error);
        result.error.dispose();
        self.postMessage({ error: error?.message ?? String(error) });
        return;
      }
      const actual = context.dump(result.value);
      result.value.dispose();
      results.push({ passed: JSON.stringify(actual) === JSON.stringify(test.expected), actual });
    }
    self.postMessage({ results });
  } catch (error) {
    self.postMessage({ error: error.message });
  } finally {
    context?.dispose();
    runtime?.dispose();
  }
};
