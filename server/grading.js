import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { isDeepStrictEqual } from 'node:util';
import { encodeInput } from '../src/languages.js';

const maxOutput = 32 * 1024;
export const runners = {
  python: { image: 'python', file: 'main.py', run: ['python3', '-I', 'main.py'] },
  c: { image: 'cc', file: 'main.c', compile: ['gcc', '-O2', 'main.c', '-o', 'solution', '-lm'], run: ['./solution'] },
  cpp: { image: 'cc', file: 'main.cpp', compile: ['g++', '-std=c++20', '-O2', 'main.cpp', '-o', 'solution'], run: ['./solution'] },
  csharp: { image: 'csharp', file: 'main.cs', compile: ['mcs', '-out:solution.exe', 'main.cs'], run: ['mono', 'solution.exe'] },
  go: { image: 'go', file: 'main.go', compile: ['go', 'build', '-p', '1', '-o', 'solution', 'main.go'], run: ['./solution'] },
  java: {
    image: 'java',
    file: 'Main.java',
    compile: ['javac', '-J-Xmx128m', '-J-XX:ActiveProcessorCount=1', 'Main.java'],
    run: ['java', '-Xmx128m', '-XX:ActiveProcessorCount=1', 'Main'],
  },
  rust: { image: 'rust', file: 'main.rs', compile: ['rustc', '-o', 'solution', 'main.rs'], run: ['./solution'] },
};

function command(args, { input = '', timeout = 12000 } = {}) {
  return new Promise((resolve) => {
    const process = spawn('docker', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let byteCount = 0;
    let limit;
    const timer = setTimeout(() => {
      limit = 'Time limit exceeded.';
      process.kill('SIGKILL');
    }, timeout);
    function capture(stream, append) {
      stream.setEncoding('utf8');
      stream.on('data', (text) => {
        if (limit) return;
        byteCount += Buffer.byteLength(text);
        if (byteCount > maxOutput) {
          limit = 'Output limit exceeded.';
          process.kill('SIGKILL');
          return;
        }
        append(text);
      });
    }
    capture(process.stdout, (text) => { stdout += text; });
    capture(process.stderr, (text) => { stderr += text; });
    process.stdin.on('error', () => {});
    process.stdin.end(input);
    process.on('error', () => { limit = 'Docker is unavailable.'; });
    process.on('close', (code) => {
      clearTimeout(timer);
      resolve({ ok: code === 0 && !limit, stdout, error: limit ?? stderr.trim() });
    });
  });
}

export async function nativeLanguages() {
  const result = await command(['image', 'ls', '--format', '{{.Repository}}:{{.Tag}}'], { timeout: 3000 });
  if (!result.ok) return [];
  const names = result.stdout.trim().split('\n');
  return Object.keys(runners).filter((language) => names.includes(`tidebyte-runner-${runners[language].image}:1`));
}

function gradeJavaScript(challenge, code) {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./javascript-worker.js', import.meta.url), {
      workerData: { code, functionName: challenge.functionName, tests: challenge.tests },
    });
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ error: 'Solution exceeded its time limit.' });
    }, 6000);
    worker.once('message', (payload) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(payload);
    });
    worker.once('error', () => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ error: 'The JavaScript engine could not start.' });
    });
  });
}

export async function grade(challenge, language, code) {
  if (language === 'javascript') return gradeJavaScript(challenge, code);
  const config = runners[language];
  if (!config) return { error: 'Unsupported language.' };
  const container = `tidebyte-${randomUUID()}`;
  try {
    const create = await command([
      'run', '-d', '--rm', '--pull', 'never', '--name', container,
      '--network', 'none', '--read-only', '--log-driver', 'none', '--cap-drop', 'ALL', '--security-opt', 'no-new-privileges',
      '--user', '65534:65534', '--pids-limit', '48', '--cpus', '1', '--memory', '384m', '--memory-swap', '384m',
      '--tmpfs', '/work:rw,exec,size=128m,mode=1777', '--tmpfs', '/tmp:rw,noexec,size=64m,mode=1777',
      '--ulimit', 'nofile=128:128', '--ulimit', 'fsize=33554432:33554432',
      ...['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'NO_PROXY', 'FTP_PROXY'].flatMap((name) =>
        [`--env=${name}=`, `--env=${name.toLowerCase()}=`]),
      '--env', 'GOCACHE=/work/cache', '--env', 'GOPROXY=off', '--env', 'GOSUMDB=off', '--env', 'GOMAXPROCS=1',
      `tidebyte-runner-${config.image}:1`, 'sleep', '120',
    ]);
    if (!create.ok) {
      console.error(`Could not start ${language} runner:`, create.error);
      return { error: 'The native runner could not start.' };
    }
    const write = await command(['exec', '-i', container, 'sh', '-c', `cat > "${config.file}"`], { input: code });
    if (!write.ok) return { error: 'The native runner could not load the solution.' };
    if (config.compile) {
      const compile = await command(['exec', container, ...config.compile], { timeout: 45000 });
      if (!compile.ok) return { error: compile.error || 'Compilation failed.' };
    }
    const results = [];
    for (const test of challenge.tests) {
      const result = await command(['exec', '-i', container, ...config.run], {
        input: encodeInput(test.args), timeout: 4000,
      });
      if (!result.ok) {
        results.push({ passed: false, error: result.error || 'The process exited with an error.' });
        if (result.error.endsWith('limit exceeded.')) break;
        continue;
      }
      try {
        const actual = JSON.parse(result.stdout);
        results.push({ passed: isDeepStrictEqual(actual, test.expected), actual });
      } catch {
        results.push({ passed: false, error: 'The program must print a valid JSON value.' });
      }
    }
    return { results };
  } finally {
    await command(['rm', '--force', container], { timeout: 6000 });
  }
}
