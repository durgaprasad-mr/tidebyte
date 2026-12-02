import { parentPort, workerData } from 'node:worker_threads';
import { gradeJavaScript } from '../src/grade-js.js';

try {
  parentPort.postMessage(await gradeJavaScript(workerData));
} catch {
  parentPort.postMessage({ error: 'The JavaScript engine could not complete the run.' });
}
