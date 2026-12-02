# Tidebyte

Tidebyte is a coastal fantasy campaign for practicing data structures and algorithms. Solve nine original challenges across three chapters, buy and equip gear, defeat the chapter encounters, and recover the expedition journal.

## Run the full app

Use Node.js 22.13 or newer and a running Docker daemon.

```sh
npm ci
npm run runner:build
npm run build
npm start
```

Open [Tidebyte on port 3000](http://localhost:3000). The server enables accounts, shared standings, synced progress, and grading for JavaScript, Python, C, C++, C#, Go, Java, and Rust. A player earns one point for each first solve and each first victory.

Docker builds separate images for the native runners so the app can use only the languages you need. For example, `npm run runner:build -- python cpp` enables Python, C, and C++. Restart the app after building new runner images. Each native submission compiles and runs inside an isolated container with resource limits and networking disabled.

The default database is `data/tidebyte.db`. Set `TIDEBYTE_DB` to change its location, `PORT` to change the listening port, and `TIDEBYTE_NATIVE_JOBS` to change the number of native submissions that may run concurrently (default 1). Use `TIDEBYTE_SECURE_COOKIE=1` when serving through HTTPS.

## Play without a server

Run `npm ci` and `npm run dev` for the local guest version. It offers the full campaign, combat, journal, and JavaScript grading in a Web Worker. Guest progress is saved in that browser. Code drafts are browser-local in both versions.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for all visitors, then rebuild. You can rename the GitHub repository in its repository settings.

## Lootcode credits and references

Tidebyte was inspired by Lootcode, the fantasy coding game created by Dylan Vidal, Leonard Gofman, and Luke Cullen. Tidebyte has its own campaign, challenges, encounters, and artwork. [Dylan Vidal’s Lootcode project page](https://www.dvidal.dev/projects?selected=lootcode)

### Videos from the Lootcode team

- The original Lootcode demo explains how the team built the game and shows its map, coding workspace, combat, inventory, and leaderboard. [Watch Lootcode Demo](https://www.youtube.com/watch?v=gGHtOWyCOKs)
- Jump to a feature in the demo. [Map (3:44)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=224s) · [Code editor (5:00)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=300s) · [Combat (6:42)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=402s) · [Inventory (7:29)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=449s) · [Leaderboard (8:29)](https://www.youtube.com/watch?v=gGHtOWyCOKs&t=509s)
- The team shared another video while discussing solution input and output. [Developer discussion on Reddit](https://www.reddit.com/r/compsci/comments/1cwz1te/comment/l560rw1/)

### Project and coverage

- Explore the original game and its source code. [Lootcode website](https://www.lootcode.dev/) · [Lootcode GitHub repository](https://github.com/Lootcode-Dev/lootcode)
- Read the team’s submission, which placed first in the Spring 2024 KnightHacks Projects Competition. [Lootcode on Devpost](https://devpost.com/software/lootcode)
- Read about Lootcode’s quests and the team’s design process in the August 2024 issue of *Linux Magazine*. [FOSSPicks feature, issue 285, page 86 (PDF)](https://www.dvidal.dev/features/lootcode.pdf)
- Find the original project’s community and updates. [YouTube](https://www.youtube.com/@Lootcode-Dev) · [Instagram](https://www.instagram.com/lootcode.dev/) · [Discord](https://discord.com/invite/7G7kJzc4pd)
