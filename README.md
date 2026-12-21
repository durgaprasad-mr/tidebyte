# Tidebyte

[![Coastal coding game](https://img.shields.io/badge/coastal-coding_game-0e7c86)](#how-a-shift-works)
[![Built with Vite](https://img.shields.io/badge/built_with-Vite-e9c46a)](https://vite.dev)
[![CodeMirror editor](https://img.shields.io/badge/editor-CodeMirror-14323f)](https://codemirror.net)
[![Docker-isolated grading](https://img.shields.io/badge/grading-Docker_isolated-2a9d6e)](#run-the-full-app)
[![License: MIT](https://img.shields.io/badge/license-MIT-6e8086)](LICENSE)

A coastal coding game where you debug simulated incidents, ship tested repairs, earn gear, and clear sector trials. Investigate six incidents across three sectors of a coastal monitoring network, earn supply credits for every repair that passes its checks, and equip your craft for the trial that guards the next sector.

![Animated checklist: an incident is reported, the repair is debugged, five checks pass, and gear is earned to clear the sector, while a progress ring fills to 100%](docs/images/how-it-works.gif)

![Realtime gameplay: solving The vanishing zero incident — probe, diagnose, repair, checks pass, incident closed](docs/images/live-gameplay.gif)

![Raw screenshot of the running Tidebyte app: the incident desk with cursor visible](docs/images/live-gameplay.png)

![Tidebyte’s incident desk with the six coastal cases and shift status](docs/images/tidebyte-incident-desk.png)

## How a shift works

1. **Reproduce.** Run the deployed function on a probe that exposes the failure. Compare the actual and expected outputs.
2. **Diagnose.** Use that evidence and the deployed code to identify the cause.
3. **Repair.** Edit the code in the CodeMirror editor and run five checks, including the failing probe and edge cases. The repair editor tracks elapsed time.
4. **Debrief.** Choose a safeguard that would catch the bug next time. Add an optional note and close the incident to record it in your shift log.

The **Station map** shows the two incidents and the trial in each sector. Close both incidents to enter its trial. Each incident awards 35 supply credits. Buy equipment in the **Supply shop** and equip it in **Loadout** to improve the craft’s hull, attack, and defenses — the offshore trial is not winnable on a bare craft.

Choose a strategy and run the trial. The craft and simulated threats exchange attacks each round. A first victory opens the next sector and adds credits and a report to your **Shift log**. Crew standings give signed-in players one point per closed incident and one per cleared trial.

## How it works under the hood

- **Guest play** is a static Vite build. JavaScript repairs are graded in a Web Worker running QuickJS (WebAssembly) with memory, stack, and per-check time limits, so submitted code never runs in the page. Progress and code drafts are saved in that browser.
- **The full app** adds an Express server with accounts (scrypt-hashed passwords, hashed session tokens), synced incident records in SQLite (`node:sqlite`), and shared crew standings.
- **Eight-language grading.** Signed-in repairs can be written in JavaScript, Python, C, C++, C#, Go, Java, or Rust. Non-JavaScript submissions compile and run inside isolated Docker containers — no network, read-only filesystem, dropped capabilities, and CPU/memory/process limits. The probe step always runs the deployed JavaScript function; for other languages the editor documents the stdin format and expects one JSON value on stdout.

## Gameplay gallery

Screenshots from the running app. The loadout, trial, and standings use demo accounts.

![Tidebyte station map showing which investigations unlock each trial](docs/images/tidebyte-station-map.png)

![Tidebyte repair editor showing the failed checks alongside their probe evidence](docs/images/tidebyte-repair-editor.png)

![Tidebyte’s offshore storm trial in progress, with craft and threat hull meters](docs/images/tidebyte-trial.png)

![Tidebyte loadout showing equipped gear and craft stats](docs/images/tidebyte-loadout.png)

![Tidebyte crew standings showing three demo accounts with their incident and trial scores](docs/images/tidebyte-crew-standings.png)


## Grading accuracy and progress analytics

Check results are compared structurally (`deepEqual` in
`src/grade-js.js`), not by stringified JSON: object key order does not
matter, `-0` equals `0`, and floats differing only by rounding (relative
tolerance 1e-9, so `0.1 + 0.2` passes against `0.3`) still pass — while
different values, reordered arrays, and extra or missing keys still fail.
Malformed grading requests (empty or oversized code, invalid function
name, missing/malformed checks) return a reportable error instead of
throwing inside the worker.

`src/analytics.js` derives progress analytics from saved lab state —
completion percentage, per-sector progress, probe hit rate (share of
probes that reproduced a failure), score, and credits — defensively, so
corrupt or legacy saves report a fresh lab instead of crashing.

Local performance is measured in [BENCHMARKS.md](BENCHMARKS.md)
(`npm run bench`): a full five-check QuickJS grade took a median
12.76 ms on the benchmark machine. Docker-native grading is slower and
is not covered by those numbers.

## Play locally (guest mode)

Use Git and Node.js 22.13 or newer.

```sh
git clone https://github.com/durgaprasad-mr/tidebyte.git
cd tidebyte
npm ci
npm run dev
```

Open the local address printed in the terminal. Guest play includes the full expedition and JavaScript grading in a Web Worker — no Docker or account needed.

## Run the full app

Start Docker, then run these commands from the cloned Tidebyte directory.

```sh
npm ci
npm run runner:build
npm run build
npm start
```

The server listens on port `3000`. Open it from a browser on the same computer. The server supports accounts, synced incident records, shared crew standings, and grading in JavaScript, Python, C, C++, C#, Go, Java, and Rust.

Docker builds separate images for the native runners so the app can use only the languages you need. For example, `npm run runner:build -- python cpp` enables Python, C, and C++. Restart the app after building new runner images. Languages without a built runner image are simply not offered.

The default database is `data/tidebyte.db`. Set `TIDEBYTE_DB` to change its location, `PORT` to change the listening port, and `TIDEBYTE_NATIVE_JOBS` to change the number of native submissions that may run concurrently (default 1). Use `TIDEBYTE_SECURE_COOKIE=1` when serving through HTTPS. Existing Tidebyte incident records and sign-ins carry forward.

## Tests

```sh
npm test
npm run build
npm run bench
```

`npm test` uses the built-in Node test runner — no extra test dependencies. It covers the incident contracts (every starter fails a probe; a reference repair passes all five checks), the investigation flow, sector/gear/trial progression, the native-grading input format, and the JavaScript grader, including timeouts and exotic return values.

## Limitations

- **Guest mode is JavaScript-only.** The other seven languages, accounts, synced progress, and crew standings need the full server, and native grading needs Docker with the runner images built. Without Docker the server still runs, but only JavaScript grading is available.
- **Guest progress lives in one browser.** Clearing site data loses it; guest records do not merge into an account created later.
- **Six incidents, three trials.** It is a focused debugging exercise, not a full course — each incident teaches one failure mode (falsy zero, boundary conditions, duplicate packets, midnight rollover, rolling windows, half-open intervals).
- **Native repairs are whole programs**, not functions: they read the documented stdin format and print one JSON value, and each check runs the program again inside its container, so grading is slower than the JavaScript path.
- The server is a single Node process with a local SQLite file; it is built for a classroom or small group, not public-scale hosting.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for all visitors, then rebuild. You can rename the GitHub repository in its repository settings.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). In short: `npm ci`, make a focused change, and run `npm test` and `npm run build` before opening a pull request.

## License

[MIT](LICENSE) © 2026 Durgaprasad M R
