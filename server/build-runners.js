import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runners } from './grading.js';

const packages = {
  python: 'python3',
  cc: 'gcc g++',
  csharp: 'mono-mcs',
  go: 'golang-go',
  java: 'openjdk-17-jdk-headless',
  rust: 'rustc gcc',
};
const argumentsList = process.argv.slice(2);
const selected = argumentsList.length ? argumentsList.map((language) => runners[language]?.image) : Object.keys(packages);
if (selected.includes(undefined)) {
  console.error('Choose one or more of: python c cpp csharp go java rust.');
  process.exit(1);
}
const directory = fileURLToPath(new URL('.', import.meta.url));
const dockerfile = fileURLToPath(new URL('./runner.Dockerfile', import.meta.url));
for (const language of new Set(selected)) {
  const result = spawnSync('docker', [
    'build', '--build-arg', `PACKAGES=${packages[language]}`, '-f', dockerfile,
    '-t', `tidebyte-runner-${language}:1`, directory,
  ], { stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}
