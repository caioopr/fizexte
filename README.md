# Fizexte

A Forest-style focus timer for the desktop. Pick a timer, list what you want to get done, and grow a pixel-art tree while you focus.
Fizexte tracks where your time goes by type and subtype, and keeps everything in plain JSON files that you own.

Built with Electron and plain HTML/CSS/JS: Electron is the only dependency, and there is no build step.

![A focus session in progress: the tree grows as the countdown runs, next to the session's task list](docs/screenshots/focus-running.png)

For a complete description of every feature, see **[docs/features_docs_v1_0_0.md](docs/features_docs_v1_0_0.md)**.

## Run

```bash
npm install
npm start
```

On Linux, `npm start` passes `--no-sandbox` because Electron's `chrome-sandbox` helper must be owned by root.
To keep Chromium's sandbox on, run this once and then use `npm run start:sandboxed`:

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

### Demo data

To try the app with about four months of made-up sessions, without touching your own data:

```bash
npm run demo          # creates demo-data/ the first time, then opens Fizexte on it
npm run demo:reset    # rebuilds demo-data/ with dates ending today
```

## Features at a glance

### Focus

Choose a timer, adjust the session's types if needed, add tasks, and press **Plant & start**.
A countdown ends by itself with a chime and a desktop notification. A stopwatch runs until you stop it.
You can pause, finish early, or give up, which makes the tree wither. A running session survives closing the app.

![The Focus screen before a session: the selected timer, the timer picker and the task list](docs/screenshots/focus.png)

| Session complete | Full-screen timer |
|---|---|
| ![The summary shown when a session ends](docs/screenshots/session-complete.png) | ![The full-screen timer with the task panel open](docs/screenshots/fullscreen.png) |

In full screen, `Space` pauses or resumes, `T` shows or hides the tasks, and `Esc` exits.

### Timers and types

Timers are named presets, either a countdown (1–720 minutes) or a stopwatch. Each timer has one or more types.
Types have a color and can have subtypes, such as Study › Cybersecurity. A subtype counts toward its parent in statistics.

![The Timers page: every timer with its types, mode, duration, session count and total time](docs/screenshots/timers.png)

| New timer | Types and subtypes |
|---|---|
| ![The timer form with the type checklist](docs/screenshots/timer-form.png) | ![Type cards with their subtypes and hours](docs/screenshots/types.png) |

### History

Past sessions grouped by day, newest first, loaded in batches as you scroll. You can filter by type,
open a session to check off or add tasks, change its types, or delete it.

![The History page with one session opened to show its tasks](docs/screenshots/history.png)

### Statistics

Totals, sessions, average length and task completion for today, this week, this month, this year, all time or a custom range.
The page also has a stacked chart over time, breakdowns by type (subtypes nested) and by timer, and your forest:
one tree per session. Hover a tree to see its date, timer and duration.

![The Statistics page for all time: summary cards and the stacked chart](docs/screenshots/stats.png)

![The by-type and by-timer breakdowns and the forest](docs/screenshots/forest.png)

### Options

The app language, the data folder, export to JSON, CSV or Excel `.xlsx`, backups (manual and daily automatic) with restore, and import.

![The Options page](docs/screenshots/options.png)

### Any window size, two languages

The layout works down to about 420 px wide, so two windows fit side by side. Below 760 px the sidebar becomes a top bar.
The app is available in English and Português (Brasil).

| Split screen | Português (Brasil) |
|---|---|
| ![Fizexte at half the screen width, with the navigation in a top bar](docs/screenshots/split-screen.png) | ![The Statistics page in Portuguese](docs/screenshots/pt-br.png) |

## Language

Pick a language on the **Options** screen. On the first start Fizexte follows the system language.
The choice is saved in `config.json` and applies everywhere: screens, dialogs, error messages, exported CSV/XLSX headers and sheet names,
and the default types and timers created for a new data folder. Names you typed yourself are never translated.

All text lives in `src/locales/<code>.json`. To add a language, copy `en.json`, translate the values (keep the keys and the `{placeholders}`),
and add one line to `LOCALES` in `src/main/i18n.js`. Entries like `{ "one": …, "other": … }` are plural forms (chosen with `Intl.PluralRules`),
and any key missing in a language falls back to English.

## Data

Everything is stored as JSON in the data folder, which defaults to `~/.config/Fizexte/data/`.
You can change it on the **Options** screen. You can either copy your current data to the new folder or open the Fizexte data already there.
The choice is saved in `~/.config/Fizexte/config.json`. You can also run `FIZEXTE_DATA_DIR=/path npm start` to force a folder.

| File            | Contents                                                        |
|-----------------|-----------------------------------------------------------------|
| `types.json`    | `[{ id, name, color, parentId }]`: `parentId` marks a subtype     |
| `timers.json`   | `[{ id, name, typeIds[], mode: "countdown"\|"stopwatch", minutes }]` |
| `sessions.json` | finished sessions: times, `typeIds`, `durationSec`, `status`, `tasks[]` |
| `state.json`    | selected timer, draft tasks and types, and the running session, if any |
| `backups/`      | backup snapshots (`fizexte-<kind>-<date>.json`)                    |

Files are written atomically (to a temp file, then renamed). If a file cannot be parsed, it is renamed to `*.corrupt-<timestamp>` rather than overwritten.

The app used to be called Grove. On its first start, Fizexte copies `~/.config/Grove/config.json` and `~/.config/Grove/data/` into
`~/.config/Fizexte/` (only if that folder has no data yet) and leaves the old folder untouched. Old `grove-*.json` backups are still listed and can be restored.

### Export, backup, import (Options screen)

- **Export** to JSON (complete, can be imported again), CSV (one row per session) or Excel `.xlsx` (sheets: Sessions, Tasks, Daily, Types, Timers).
  The `.xlsx` file is built in `src/main/exporters/` with no extra packages.
- **Backups**: click *Back up now*, or let Fizexte back up automatically once a day when it starts (it keeps the last 14). Any backup can be restored.
  Fizexte also makes a backup before every import or restore.
- **Import** a Fizexte JSON export or backup. *Merge* adds anything with an id you don't already have. *Replace* swaps in the file's types, timers and sessions.

## Code structure

```
src/
  main/                     Electron main process (CommonJS)
    index.js                app start: builds the services, registers IPC, opens the window
    Config.js               config.json: data folder, auto-backup and language settings
    i18n.js                 loads src/locales/*.json; t() for the main process; sends dictionaries to the page
    storage/                JsonStore (the JSON files), defaults, snapshot file validation
    services/               Backup, Import, DataFolder and Export services (no UI)
    exporters/              CSV, XLSX and zip writers
    ipc/registerIpc.js      IPC channels → services; native dialogs live here
    util/                   atomic file writes, timestamps
  locales/                  en.json, pt-BR.json: every piece of text in the app
  shared/translate.mjs      the lookup/placeholder/plural function, used by both processes
  preload/preload.js        the only bridge to the page: window.fizexte
  renderer/                 the page (ES modules, no build step)
    index.html, css/        base · layout · components · pages
    js/main.js              entry point
    js/models/              MODEL: data and business rules (Database, Type, Timer, Session, Focus, Task, Stats)
    js/views/               VIEW: functions that turn view models into HTML; Modal, toast and nav widgets
    js/controllers/         CONTROLLER: one per page, plus Tasks; AppController routes events and renders
    js/lib/, js/services/   helpers (i18n, dates, locale-aware formatting, DOM escaping) and the IPC/alert wrappers
scripts/
  demo.js, demo/            mock-data generator and launcher for npm run demo
docs/
  features_docs_v1_0_0.md   every feature in detail
  screenshots/              the images in this README
```

How it fits together:
- **Models** hold the data and the rules, such as validation, the running-session state machine and statistics.
  They save through `Database`, which writes the JSON files through IPC and fires a `change` event.
- **Views** don't use the DOM or the models. Each one takes a plain view model and returns an HTML string.
- **Controllers** build view models from the models, open dialogs, and handle user input.
  Elements name their handler with `data-action`, `data-change` or `data-form` set to `"<controller>.<handler>"`.
  `AppController` sends each event to that handler and re-renders the page whenever the database changes.
