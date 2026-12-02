import { gradeJavaScript } from './grade-js.js';
import wasmLocation from '@jitl/quickjs-wasmfile-release-sync/wasm?url';

self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await gradeJavaScript(data, wasmLocation));
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
