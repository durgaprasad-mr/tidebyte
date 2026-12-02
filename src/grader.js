import { gradeJavaScript } from './grade-js.js';

self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await gradeJavaScript(data));
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
