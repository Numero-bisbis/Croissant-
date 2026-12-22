# Coffee Lingo (formerly Croissant) 🥐

Ten minutes of French every morning, as an installable web app.

- **Lecture du jour**: a short story, article or thought on music, food, fashion, culture, animals or home decor. Tap any word for its meaning and the sentence translation.
- **Mes mots**: tapped words are saved in *À apprendre*; tick them to move them to *Acquis*.
- **Jouer**: flip cards (swipe right = je sais) and a timed 4-choice speed round, from either list or both.
- **Level** adapts with the *trop facile / parfait / trop difficile* rating.
- **Chanson du jour**: a modern French pop song with the artist's photo, bio and a Spotify link.
- **Daily reminder** at a chosen time (needs the reminder service below).

Everything is stored on the device (with a copy/restore backup in Réglages).

## Files
| File | What it is |
|---|---|
| `index.html` | The whole app |
| `i18n.js` | Languages (French, Italian, Brazilian Portuguese, German, Finnish, Danish): interface text, voices and settings. |
| `content.js` | French reading library, common-word glossary, songs and artist bios. Add new readings to `PIECES`. |
| `content-it.js`, `content-pt.js`, `content-de.js`, `content-fi.js`, `content-da.js`, `content-eu.js` | The same for Italian, Portuguese, German, Finnish, Danish (beginner) and Basque (true beginner, interface in English by default). |
| `config.js` | Reminder service URL and public key (written automatically by the deploy workflow) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support, home-screen install, notifications |
| `push-worker/` | Small Cloudflare Worker that sends the daily reminder |
| `tools/audio-list.js`, `tools/make-voices.py` | Human voice: the "Record voice clips" workflow records a neural-voice clip for every sentence and word into `audio/` on gh-pages (only missing clips, so new readings get voices automatically). The app falls back to the device voice for anything without a clip. |

## Hosting
`.github/workflows/pages.yml` copies the app to the `gh-pages` branch on every push to `main`; GitHub Pages serves it at https://numero-bisbis.github.io/Croissant-/
(served from the `gh-pages` branch).

## Reminder service
1. Create a free Cloudflare account and an API token with the **Edit Cloudflare Workers** template (add *Workers KV Storage: Edit*).
2. In GitHub: Settings › Secrets and variables › Actions, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
3. Run the **Deploy the reminder service** workflow. It creates the storage, generates the notification keys, deploys the worker and updates `config.js`.

On iPhone, notifications work once the app is added to the Home Screen (iOS 16.4+).

## Test version
Every pull request is published to a separate test address (`coffee-lingo-test` on Cloudflare) by `.github/workflows/test-site.yml`, so it can be tried on a phone before merging to `main`.

- A purple label shows which pull request is on it. There is one address: the latest pull request to change wins.
- To put another pull request or `main` back on it, re-run or start the **Publish the test version** workflow in the Actions tab.
- Progress is separate from the live app. Reminders and online backup are switched off.
