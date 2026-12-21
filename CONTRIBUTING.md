# Contributing to Tidebyte

Thanks for helping improve the coastal coding game. Small, focused changes
are easiest to review: a new incident, a grading fix, a balance tweak, or a
docs correction.

## Set up

Use Git and Node.js 22.13 or newer.

```sh
git clone https://github.com/durgaprasad-mr/tidebyte.git
cd tidebyte
npm ci
npm run dev
```

Guest play (JavaScript grading in a Web Worker) works from the dev server.
Accounts, synced progress, crew standings, and grading in the other seven
languages need the full server plus Docker runner images — see
"Run the full app" in the README.

## Before you open a pull request

```sh
npm test
npm run build
```

- `npm test` runs the Node test runner over `test/`: incident contracts
  (each starter must fail a probe, and a reference repair must pass all five
  checks), the reproduce → diagnose → repair → debrief flow, sector/gear/
  trial progression, the native-grading stdin format, and the JavaScript
  grader.
- Add or update a test when you change game logic, an incident, or grading.
  A new incident needs a reference solution in `test/incidents.test.js` and
  a sector slot in `src/expedition.js`.
- Keep the guest path dependency-light: anything imported by the browser
  bundle ships to every player.

## Ground rules

- Do not weaken the grading sandbox. Native submissions run in isolated
  Docker containers (no network, read-only filesystem, resource limits) and
  JavaScript runs in QuickJS with memory and time limits; changes there need
  a clear reason in the pull request description.
- Incident contracts must state the exact expected behavior, including
  boundary cases, so a repair can be judged from the brief alone.
- Progress saved in browsers and existing databases must keep loading:
  normalize new fields instead of assuming they exist (see `normalizeLab`
  in `src/lab.js`).

## Reporting bugs

Open an issue with the incident or page, what you did, what you expected,
and what happened. For grading bugs, include the language and the smallest
repair code that shows the problem.
