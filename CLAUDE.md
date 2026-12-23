# CLAUDE.md

Fizexte is a Forest-style focus timer: an Electron desktop app in plain HTML/CSS/JS, with all data in JSON files.
Feature reference: `docs/features_docs_v1_1_0.md`. Overview and code map: `README.md`.

## Commands

```bash
npm install
npm start               # electron . --no-sandbox (on Linux, npm's chrome-sandbox isn't root-owned)
npm run demo            # opens the app on demo-data/ (mock data, generated if missing)
npm run demo:reset      # regenerates demo-data/ with dates ending today
npm run package         # ready-to-run archive in dist/ (ELECTRON_INSTALL_ARCH=arm64 for another CPU)
```

Releases: `.github/workflows/release.yml` runs the checks below, builds Linux/Windows/macOS × x64/arm64, and publishes
a GitHub release when a tag `v<version>` matching `package.json` is pushed. Keep its checks in step with the ones here.
`scripts/package.js` copies only `src/` and a trimmed `package.json` into the app; a new top-level runtime folder must be added there.

There is no build step, no linter and no test suite. Before finishing a change:

```bash
# syntax-check every module
for f in $(find src/renderer/js -name '*.js') src/shared/translate.mjs; do node --check --input-type=module < "$f" || echo "$f"; done
for f in $(find src/main src/preload scripts -name '*.js'); do node --check "$f" || echo "$f"; done
```

Then check behaviour in the real app (see *Verifying changes*).

## Hard rules

- **No runtime dependencies.** Electron is the only package (a devDependency). Don't add npm packages; write small helpers instead (the XLSX/zip writers are hand-made).
- **Never touch the user's real data** (`~/.config/Fizexte/`, or the old `~/.config/Grove/`) when testing.
  Run against a temporary folder: `FIZEXTE_DATA_DIR=/tmp/... npm start`, `npm run demo`, or `app.setPath('userData', tmp)` in a harness.
  Stop only app instances you started yourself.
- **No hard-coded user-facing text.** Every string goes through `t()` and must exist in **both** `src/locales/en.json` and `src/locales/pt-BR.json`
  (see *Translations*). This includes errors thrown by models and services, dialog titles, export headers and the default data.
- **Escape user text** in views with `esc()` from `src/renderer/js/lib/dom.js`. Translation strings are trusted;
  params that carry user text into HTML must be escaped by the caller (e.g. `t('timers.deleteText', { name: `<b>${esc(name)}</b>` })`).
- Keep the security setup: `contextIsolation: true`, `nodeIntegration: false`, the CSP in `index.html`, and the preload bridge as the only way to the main process.

## Architecture

- **Main process** (`src/main/`, CommonJS):
  - `index.js` wires `Config`, `JsonStore` and the services, then opens the window.
  - Services have no UI. Native dialogs live only in `ipc/registerIpc.js`.
  - A new IPC channel needs a handler in `registerIpc.js` **and** an entry in `src/preload/preload.js` (`window.fizexte`).
- **Renderer** (`src/renderer/js/`, native ES modules, MVC):
  - **Models** mutate the in-memory `Database`, then `await this.db.save('types', ...)`.
    `save` writes through IPC and fires `change`, and `AppController` re-renders on that event.
    Validation errors are `ValidationError` (from `lib/errors.js`), and they are shown to the user.
  - **Views** are pure functions: view model in, HTML string out. They never touch the DOM or the models.
  - **Controllers** build view models and expose `actions`, `changes`, `inputs` and `forms` maps.
    The DOM names a handler with `data-action` / `data-change` / `data-input` / `data-form="<controller>.<handler>"`; `data-view="<page>"` navigates.
    Optional hooks: `onEnter()` (on navigation) and `afterRender(root)`.
  - Pages: focus, taskList, timers, types, history, stats, options. `TaskController` serves every task list, by scope (`draft`, `active`, `session:<id>`);
    `TaskListController` is the Tasks page (`tasks.json`). Session tasks copied from it carry `taskId`, and ticking is synced both ways.
  - A text field that must survive re-renders (its text, focus and cursor) needs a unique `data-keep="<key>"`.
  - A series (`state.active.series`) alternates sessions and rests (`active.resting`). `FocusModel` moves it on; each round is its own session record.
- **Data folder**: `types.json`, `timers.json`, `sessions.json`, `tasks.json` (the content, which exports/backups/imports carry) and `state.json` (per-machine UI state).
  - Writes are atomic (temp file + rename), and corrupt files are set aside, never overwritten.
  - Sessions store `timerName` and `typeNames` so history survives renames and deletions.
- **Old data**: `models/migrations.js` upgrades old formats on load. Keep it working whenever the shape of stored data changes.
  `adoptLegacyUserData()` in `main/index.js` copies data from the old app name, Grove.

## Translations

- Dictionaries: `src/locales/<code>.json`, nested keys.
  - Leaves are strings with `{placeholders}`, arrays (e.g. `date.weekdays`), or plural forms `{ "one": ..., "other": ... }`, chosen by `params.count`.
  - Main-process strings live under the `main.*` keys.
- Lookup code: `src/shared/translate.mjs`, shared by both sides. The main process `require`s it; the page `import`s it.
- In the main process, use `t` from `src/main/i18n.js`. It owns the language and sends the dictionaries to the page over IPC (`i18n:get` / `i18n:set`).
- In the page, use `t`, `countOf` and `andList` from `src/renderer/js/lib/i18n.js`.
  Dates and numbers go through `lib/format.js`, which is locale-aware (`formatLongDay`, `formatHours`…). Don't format them by hand.
- Static shell text in `index.html` uses `data-i18n="key"` and is filled in by `NavView.translate()`.
- Adding a language: add `src/locales/<code>.json`, then one line in `LOCALES` in `src/main/i18n.js`.
- After editing the dictionaries, check that both files have the same keys and placeholders:

```bash
node -e 'const f=(o,p="")=>Object.entries(o).flatMap(([k,v])=>v&&typeof v==="object"&&!Array.isArray(v)?f(v,p+k+"."):[[p+k,v]]);
const a=new Map(f(require("./src/locales/en.json"))),b=new Map(f(require("./src/locales/pt-BR.json")));
const ph=s=>JSON.stringify((String(s).match(/\{\w+\}/g)||[]).filter(x=>x!=="{count}").sort());
for(const k of a.keys()) if(!b.has(k)) console.log("missing in pt-BR:",k); else if(ph(a.get(k))!==ph(b.get(k))) console.log("placeholders differ:",k);
for(const k of b.keys()) if(!a.has(k)) console.log("missing in en:",k)'
```

## Styling

- Retro look: monospace font, `border-radius: 0` everywhere, 2px ink borders, hard offset shadows (`--shadow`), and the colors in `:root` of `base.css`.
- `css/base.css` holds the theme, controls, utilities and scrollbars; `layout.css` the shell, dialogs, toasts and shell breakpoints;
  `components.css` reusable pieces; `pages.css` page styles and their breakpoints.
- **Load order matters:** a media query that changes a page grid must sit in `pages.css`, after the rule it overrides.
  A rule in `layout.css` would be silently overridden.
- Breakpoints: 1050 / 960 / 760 (sidebar becomes a top bar) / 600 / 520 px wide, and 760 px tall. The minimum window size is 420×480.
- A box that scrolls on its own gets the classes `scroll-area` plus a max-height, and a unique `data-scroll="<key>"`,
  so `AppController` keeps its scroll position across renders. Add `data-scroll-stick` to keep it pinned to the end.
- Long lists: paginate with `lib/paginate.js` + `views/components/pager.js`, or load batches on scroll (see `HistoryController.afterRender`).

## Verifying changes

- Drive the real app headlessly from a throwaway Electron script, kept outside the repo:
  - point `userData` / `FIZEXTE_DATA_DIR` at a temp folder seeded with `scripts/demo/generateDemoData.js`;
  - `require('src/main/index.js')`;
  - on `did-finish-load`, use `webContents.executeJavaScript` to click through the pages;
  - save screenshots with `capturePage()`;
  - collect `console-message` errors (there should be none).
- Check layouts at 1280, 960, 683 and 420 px wide. `main.scrollWidth - main.clientWidth` should be 0 (no sideways scrolling).
- Check UI text changes in both languages (switch on the Options page).
- XLSX output can be checked with `soffice --headless --convert-to csv`.

## Docs

When a feature changes, update `docs/features_docs_v1_1_0.md` and the README.
README screenshots live in `docs/screenshots/` and are taken from demo data at a 1280×800 window, with the data path shown as `~/.config/Fizexte/data`.
