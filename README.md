# Tidebyte

Tidebyte is a coastal coding expedition. Investigate six simulated incidents, earn supply credits by shipping tested repairs, and equip your craft for three sector trials.

![Tidebyte’s incident desk with the six coastal cases and shift status](docs/images/tidebyte-incident-desk.png)

## How a shift works

1. **Reproduce.** Run the deployed function on a probe that exposes the failure. Compare the actual and expected outputs.
2. **Diagnose.** Use that evidence and the deployed code to identify the cause.
3. **Repair.** Edit the code and run five checks, including the failing probe and edge cases. The repair editor tracks elapsed time.
4. **Debrief.** Choose a safeguard that would catch the bug next time. Add an optional note and close the incident to record it in your shift log.

The **Station map** shows the two incidents and the trial in each sector. Close both incidents to enter its trial. Each incident awards 35 supply credits. Buy equipment in the **Supply shop** and equip it in **Loadout** to improve the craft’s hull, attack, and defenses.

Choose a strategy and run the trial. The craft and simulated threats exchange attacks each round. A first victory opens the next sector and adds credits and a report to your **Shift log**. Crew standings give signed-in players one point per closed incident and one per cleared trial.

## Gameplay gallery

<details>
<summary>View Tidebyte screenshots</summary>

Screenshots from the running app. The loadout, trial, and standings use demo accounts.

![Tidebyte station map showing which investigations unlock each trial](docs/images/tidebyte-station-map.png)

![Tidebyte repair editor showing the failed checks alongside their probe evidence](docs/images/tidebyte-repair-editor.png)

![Tidebyte’s offshore storm trial in progress, with craft and threat hull meters](docs/images/tidebyte-trial.png)

![Tidebyte loadout showing equipped gear and craft stats](docs/images/tidebyte-loadout.png)

![Tidebyte crew standings showing three demo accounts with their incident and trial scores](docs/images/tidebyte-crew-standings.png)

</details>

## Play locally

Use Git and Node.js 22.13 or newer.

```sh
git clone https://github.com/durgaprasad-mr/tidebyte.git
cd tidebyte
npm ci
npm run dev
```

Open the local address printed in the terminal. Guest play includes the full expedition and JavaScript grading in a Web Worker. Progress and code drafts are saved in that browser.

## Run the full app

Start Docker, then run these commands from the cloned Tidebyte directory.

```sh
npm ci
npm run runner:build
npm run build
npm start
```

The server listens on port `3000`. Open it from a browser on the same computer. The server supports accounts, synced incident records, shared crew standings, and grading in JavaScript, Python, C, C++, C#, Go, Java, and Rust. The probe always runs the deployed JavaScript function. For repairs in other languages, the editor shows how to read the input and print a JSON result.

Docker builds separate images for the native runners so the app can use only the languages you need. For example, `npm run runner:build -- python cpp` enables Python, C, and C++. Restart the app after building new runner images. Each native submission compiles and runs inside an isolated container with resource limits and networking disabled.

The default database is `data/tidebyte.db`. Set `TIDEBYTE_DB` to change its location, `PORT` to change the listening port, and `TIDEBYTE_NATIVE_JOBS` to change the number of native submissions that may run concurrently (default 1). Use `TIDEBYTE_SECURE_COOKIE=1` when serving through HTTPS. Existing Tidebyte incident records and sign-ins carry forward.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for all visitors, then rebuild. You can rename the GitHub repository in its repository settings.
