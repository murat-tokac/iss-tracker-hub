# Working on ISS Tracker

Rules for every coding agent (Claude, Gemini in Antigravity, others) and the shared work list.

## Rules

- No backend, no accounts, no API keys. Everything runs in the browser on GitHub Pages.
- Never push to `main` and never merge without Murat's approval. A push to `main` publishes the site.
- One item, one branch, one meaningful commit. Write a test for new logic.
- After every item run `npm test`, `npm run lint` and `npm run build`, then look at the page in a browser at desktop size and at 375x812.
- Say "done" only for what you checked. Write down what you could not check.
- Every new text exists in Turkish and English (`src/i18n.js`) and is readable in the light and the dark theme.
- If a service does not answer, the rest of the page must keep working.
- Add files by name (`git add <path>`), never `git add .`. Leave no temporary files behind.

## Two agents at once

- Each agent works in its own worktree, never in the main checkout:
  `git worktree add ../iss-wt-<agent> -b <branch>` and then `npm ci`.
- Take an item by writing your name and branch in the list below before you change code.
- Two agents never edit the same file at the same time. If a file you need belongs to an open item of the other agent, wait or pick another item.
- `src/main.js`, `src/i18n.js`, `src/style.css` and `index.html` are touched by nearly every feature, so only one agent holds them at a time.
- The reviewing agent does not edit the branch it reviews. It reports findings and the owner fixes them.

## Work list

Branches build on each other in this order, because most of them share files. Merge them in the same order.

| # | Item | Owner | Branch | Files | Status |
| --- | --- | --- | --- | --- | --- |
| 0 | Rules and work list | Claude | `chore/agents-md` | `AGENTS.md` | merged with v2.3.0 |
| A1 | Catch a failed service worker registration | Claude | `fix/sw-register` | `public/registerSW.js` | merged with v2.3.0 |
| A2 | City search shows only towns and cities | Claude | `fix/city-search` | `src/passes.js` | merged with v2.3.0 |
| A3 | Keep the station inside the visible area | Claude | `fix/framing` | `src/scene/camera-rig.js`, `src/scene.js`, `src/main.js` | merged with v2.3.0 |
| B1 | Pass quality: weak, good, very good | Claude | `feat/pass-quality` | `src/pass-quality.js`, `src/passes.js`, `src/main.js`, `src/i18n.js`, `src/style.css`, `index.html` | merged with v2.3.0 |
| B2 | Cloud forecast at pass time | Claude | `feat/pass-weather` | `src/weather.js`, `src/main.js`, `src/i18n.js`, `src/style.css`, `index.html` | merged with v2.3.0 |
| B3 | Chosen city in the address | Claude | `feat/share-link` | `src/city-link.js`, `src/main.js` | merged with v2.3.0 |
| C2 | Tests on every push and pull request | Claude | `ci/tests` | `.github/workflows/test.yml`, `README.md` | merged with v2.3.0 |
| C1 | README: architecture and technical decisions | Claude | `docs/readme` | `README.md` | merged with v2.3.0 |
| C3 | Release notes draft | Claude | `docs/release-notes` | `CHANGELOG.md`, `docs/releases/`, `package.json` | merged with v2.3.0 |
| G1 | Review of A1 to B3, findings only | not assigned | none | none | on hold, do not start |
| G2 | Short GIF of the page for the README | not assigned | `docs/readme-gif` | `docs/demo.gif`, `README.md` | on hold, do not start |

Why this split: A3 to B3 all change `src/main.js`, so one owner does them in a row. A review by a different model and the separate GIF can go on beside that without touching the same files.
