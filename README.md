# Tidebyte

Tidebyte is a debugging game set in a coastal monitoring network. Six simulated incidents take you from a faulty signal to a tested code repair. The cases cover missing readings, alarm thresholds, duplicate packets, clock rollover, and rolling windows.

## How a shift works

1. **Reproduce.** Run the deployed function on a probe that exposes the failure. Compare the actual and expected outputs.
2. **Diagnose.** Use that evidence and the deployed code to identify the cause.
3. **Repair.** Edit the code and run five checks, including the failing probe and edge cases.
4. **Debrief.** Choose a safeguard that would catch the bug next time. Add an optional note and close the incident to record it in your shift log.

Open the incident desk to pick any case or resume an investigation. Crew standings rank signed-in players by incidents closed.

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

## Play without a server

Run `npm ci` and `npm run dev` for the local guest version. It offers all six incidents and JavaScript grading in a Web Worker. Guest progress, code drafts, and your display name are saved in that browser.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for all visitors, then rebuild. You can rename the GitHub repository in its repository settings.

## Lootcode credits and references

Lootcode, a fantasy coding game by Dylan Vidal, Leonard Gofman, and Luke Cullen, inspired Tidebyte’s initial approach to coding practice. These references document that original project. [Dylan Vidal’s Lootcode project page](https://www.dvidal.dev/projects?selected=lootcode)

### Videos from the Lootcode team

- The original Lootcode demo explains how the team built the game and shows its map, coding workspace, combat, inventory, and leaderboard. [Watch Lootcode Demo](https://www.youtube.com/watch?v=gGHtOWyCOKs)
- Jump to a feature in the demo. [Map (3:44)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=224s) · [Code editor (5:00)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=300s) · [Combat (6:42)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=402s) · [Inventory (7:29)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=449s) · [Leaderboard (8:29)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=509s)
- The team shared another video while discussing solution input and output. [Developer discussion on Reddit](https://www.reddit.com/r/compsci/comments/1cwz1te/comment/l560rw1/)

### Project and coverage

- Explore the original game and its source code. [Lootcode website](https://www.lootcode.dev/) · [Lootcode GitHub repository](https://github.com/Lootcode-Dev/lootcode)
- Read the team’s submission, which placed first in the Spring 2024 KnightHacks Projects Competition. [Lootcode on Devpost](https://devpost.com/software/lootcode)
- Read about Lootcode’s quests and the team’s design process in the August 2024 issue of *Linux Magazine*. [FOSSPicks feature, issue 285, page 86 (PDF)](https://www.dvidal.dev/features/lootcode.pdf)
- Find the original project’s community and updates. [YouTube](https://www.youtube.com/@Lootcode-Dev) · [Instagram](https://www.instagram.com/lootcode.dev/) · [Discord](https://discord.com/invite/7G7kJzc4pd)
