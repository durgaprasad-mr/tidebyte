# Tidebyte

Tidebyte is a debugging game set in a coastal monitoring network. Six simulated incidents take you from a faulty signal to a tested code repair. The cases cover missing readings, alarm thresholds, duplicate packets, clock rollover, and rolling windows.

![Tidebyte’s incident desk with the six coastal cases and shift status](docs/images/incident-desk.webp)

## How a shift works

1. **Reproduce.** Run the deployed function on a probe that exposes the failure. Compare the actual and expected outputs.
2. **Diagnose.** Use that evidence and the deployed code to identify the cause.
3. **Repair.** Edit the code and run five checks, including the failing probe and edge cases.
4. **Debrief.** Choose a safeguard that would catch the bug next time. Add an optional note and close the incident to record it in your shift log.

Open the incident desk to pick any case or resume an investigation. Crew standings rank signed-in players by incidents closed.

<details>
<summary>See Tidebyte’s repair workspace</summary>

![The deployed water-level function fails three checks, with the probe evidence alongside the editor](docs/images/repair-workspace.webp)

</details>

## Play locally

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
```

Open the local address printed in the terminal. Guest play includes all six incidents, JavaScript grading in a Web Worker, and browser-local progress and code drafts.

## Run the full app

Use Node.js 22.13 or newer and a running Docker daemon.

```sh
npm ci
npm run runner:build
npm run build
npm start
```

Open [Tidebyte on port 3000](http://localhost:3000). The server supports accounts, synced incident records, shared crew standings, and grading in JavaScript, Python, C, C++, C#, Go, Java, and Rust. The probe always runs the deployed JavaScript function. For repairs in other languages, the editor shows how to read the input and print a JSON result.

Docker builds separate images for the native runners so the app can use only the languages you need. For example, `npm run runner:build -- python cpp` enables Python, C, and C++. Restart the app after building new runner images. Each native submission compiles and runs inside an isolated container with resource limits and networking disabled.

The default database is `data/tidebyte.db`. Set `TIDEBYTE_DB` to change its location, `PORT` to change the listening port, and `TIDEBYTE_NATIVE_JOBS` to change the number of native submissions that may run concurrently (default 1). Use `TIDEBYTE_SECURE_COOKIE=1` when serving through HTTPS. Existing sign-ins still work. The incident log starts fresh.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for all visitors, then rebuild. You can rename the GitHub repository in its repository settings.

## Credits

Thanks to Dylan Vidal, Leonard Gofman, and Luke Cullen for the early design inspiration. [Lootcode](https://github.com/Lootcode-Dev/lootcode)
