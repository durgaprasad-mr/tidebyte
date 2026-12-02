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

Tidebyte is inspired by [Lootcode](https://github.com/Lootcode-Dev/lootcode) and uses an original campaign, challenges, encounter system, interface, and artwork.
