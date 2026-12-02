# Tidebyte

Tidebyte is a coastal fantasy campaign for practicing data structures and algorithms in JavaScript. Solve nine challenges across three chapters, unlock encounters, and spend earned gold on expedition gear.

## Run locally

Use Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Create a production build with `npm run build` and serve the output with `npm run preview`.

## Rename the app

Open **Settings → App name** to set a name for the current browser. Edit `defaultTitle` in `src/brand.js` to change the default for every visitor, then rebuild. The GitHub repository name can be changed in its repository settings.

## Progress and grading

Progress, code drafts, gold, equipment, and the personal name are saved in browser storage. Each solution runs locally in a QuickJS sandbox inside a Web Worker. The app requires no sign-in, database, or grading server.

Tidebyte is inspired by [Lootcode](https://github.com/Lootcode-Dev/lootcode). It has an original campaign, challenges, interface, and artwork.
