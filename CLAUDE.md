# Coffee Lingo (formerly Croissant)

A ten-minute daily reading in a new language: tap words for their meaning, review them in games, finish with a song. Installable web app, live at https://numero-bisbis.github.io/Croissant-/

## Stack
- Plain HTML, CSS and JavaScript. No framework, no build step, no package.json.
- Hosted on GitHub Pages. Pushing to `main` publishes to users immediately.
- Reminders and online backup: one Cloudflare Worker with KV storage (`push-worker/`).

## Where things are
- `index.html`: the whole app (interface, styles, logic)
- `i18n.js`: language settings (`LANGS`) and all interface text (`UI`)
- `content.js` (French), `content-{it,pt,de,fi,da,eu}.js`: `PIECES`, `COMMON_STR`, `SONGS`, `ARTISTS`
- `topics.js`: reading topics
- `sw.js`: offline cache and notifications
- `config.js`: written by the deploy workflow; do not edit by hand
- `tools/`: voice clip recording. Clips live in `audio/` on the `gh-pages` branch only

## Rules
- Work on a branch and open a pull request. Never push straight to `main`.
- One feature or fix per pull request. Agree a short spec before large changes.
- Keep the name "Coffee Lingo" in anything users see.
- Never rename the internal `croissant` keys (localStorage, caches, KV, worker): users would lose their progress.
- Never change the shape of saved data (`croissant.v2*`) without a migration.
- Never reuse or change the `id` of a published reading: history refers to it.
- Never commit API keys, tokens or `push-worker/priv.json`.

## When you change something
- App files: bump `V` in `sw.js`.
- New file the app loads: add it to `SHELL` in `sw.js` AND to the `cp` line in `.github/workflows/pages.yml`, or it will be missing online.
- Interface text: update every language in `UI`.
- New language: `LANGS` and `UI` in `i18n.js`, a content file, topic labels, and both lists above.
- Clip key logic: `clipKey` in `tools/audio-list.js` must match `index.html`.
- Worker: stay within the KV free-plan budget described at the top of `worker.js`.

## Check before merging
- Run locally: `python3 -m http.server 8000`, then open http://localhost:8000
- `node --check` on every changed `.js` file
- `node tools/audio-list.js > /dev/null` runs without error after content changes
- Test on a phone-sized screen: open a reading, tap a word, rate it, play a game, switch language
- Test once as a new user and once with existing saved progress

## Content
- Readings have a level (`lv`) from 1 to 5. Languages with `lvs` in `LANGS` also have 0 (A1) and 6 (B2). Never renumber levels: saved progress stores them. Copy the shape of an existing reading.
- Text must be original, factually accurate and natural to a native speaker.
- Never include song lyrics.
