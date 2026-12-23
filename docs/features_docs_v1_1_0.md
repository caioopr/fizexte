# Fizexte 1.1.0: feature documentation

This document describes every feature of Fizexte 1.1.0: what it does, the rules behind it, and where its data goes.
For installation and a visual tour, see the [README](../README.md).

## Contents

1. [Concepts](#1-concepts)
2. [App layout and navigation](#2-app-layout-and-navigation)
3. [Focus: running a session](#3-focus-running-a-session)
4. [Session tasks](#4-session-tasks)
5. [Full-screen timer](#5-full-screen-timer)
6. [Timers](#6-timers)
7. [Types and subtypes](#7-types-and-subtypes)
8. [History](#8-history)
9. [Statistics](#9-statistics)
10. [Options](#10-options)
11. [Language](#11-language)
12. [Data storage](#12-data-storage)
13. [Responsive layout and scrolling](#13-responsive-layout-and-scrolling)
14. [Keyboard and mouse](#14-keyboard-and-mouse)
15. [Demo data](#15-demo-data)
16. [Limits and validation](#16-limits-and-validation)
17. [Privacy and security](#17-privacy-and-security)

---

## 1. Concepts

| Term | Meaning |
|---|---|
| **Type** | A category of work, such as Study or Work, with a color. |
| **Subtype** | A type inside a top-level type, such as Study › Cybersecurity. Only one level of nesting. |
| **Timer** | A named preset: a *countdown* with a fixed length, or an open-ended *stopwatch*. It has one or more types. |
| **Series** | Several countdown sessions in a row, with a rest between them, such as 3 × 50 min with 5 min rest. |
| **Session** | One run of a timer. When it ends it is recorded as *completed* or *abandoned* (given up), with its duration, types and tasks. |
| **Task** | A to-do item, in a session or kept for later in the task list. |
| **Task list** | The tasks on the **Tasks** page, which can be searched and added to a session. |
| **Tree** | The pixel-art picture of a session. It grows while the session runs and withers if you give up. |
| **Forest** | All the trees of the sessions in a statistics period. |

## 2. App layout and navigation

- A **sidebar** on the left holds the pages: **Focus**, **Tasks**, **Timers**, **Types**, **History**, **Statistics** and **Options**.
- While a session runs, the **Focus** entry shows a live clock, so you can see the time from any page. It turns yellow during a rest.
- At the bottom of the sidebar, **Open data folder** opens the data folder in the system file manager. The folder's path is shown underneath.
- Short messages (for example "Backup created.") appear as **toasts** in the bottom-right corner for 7 seconds. Some have a button, such as *Show* after an export.
- Dialogs open in the middle of the window. Problems with what you entered (for example a missing name) are shown inside the dialog, which stays open.

## 3. Focus: running a session

### Before the session

- **Choose a timer** from the picker. Each card shows the timer's name, its length (or "stopwatch") and its types. The selected card is highlighted.
- The left panel shows the selected timer, its types as colored chips, a sprout and the clock at its starting value.
- **Edit** (next to the chips) changes the types for the **next session only**. The timer keeps its own types.
  Choosing another timer, or editing the timer, resets this choice to the timer's types.
- **Edit** (next to the length, for countdowns) changes the length, the number of sessions in a row and the rest for the **next session only**, in the same way.
- **Tasks for this session** lists the tasks you plan to do (see [Session tasks](#4-session-tasks)). They are kept until you start, even across restarts.
- **Today so far** shows the total focus time recorded today.
- **▶ Plant & start** starts the session. At least one type is required.

### While the session runs

- The clock counts **down** for a countdown and **up** for a stopwatch. A progress bar fills as the time passes.
- The **tree grows** with the session: a countdown reaches a full tree at its end; a stopwatch reaches a full tree after one hour.
- The tree's color is the color of the session's first type.
- The types can still be changed with **Edit** next to the chips.
- **Pause / Resume**: paused time doesn't count. "PAUSED" blinks under the clock while paused.
- Countdown buttons:
  - **Finish early**: after confirming, saves the session as completed with the time spent so far.
  - **Give up**: after confirming, saves the session as abandoned with the time spent so far. The tree withers.
- Stopwatch buttons:
  - **Stop & save**: saves the session as completed with the elapsed time.
  - **Discard**: after confirming, throws the session away without saving it.
- **⛶ Full screen** opens the [full-screen timer](#5-full-screen-timer).

### Series: several sessions in a row

- A countdown with two or more **sessions in a row** runs as a series: session, rest, session… up to the last session. There is no rest after the last one.
  Set it on the [timer](#6-timers), or with **Edit** for the next session only. The Focus page then shows, for example, "3 × 50 min, 5 min rest · 2h 40m in total".
- Everything moves on **by itself**, with a chime and a notification at each step. Squares under the types show which sessions are done, running and still to come.
- **Each session is recorded on its own**, with its own tree, so history, statistics and the forest count it like any other. Rests are not recorded.
- With a rest of 0, the next session starts as soon as the previous one ends.
- During a rest:
  - **Pause / Resume** holds the rest.
  - **Skip rest** starts the next session now.
  - **End series**: after confirming, stops here. The finished sessions stay saved.
- During a session:
  - **Finish early** asks whether to go on with the series or end it there.
  - **Give up** withers this tree and ends the series.
- **Tasks**: a finished session keeps the tasks ticked in it, and the open ones move to the next session, so each task is counted once.
  When the series ends, the tasks still open stay with its last session.
- When the series ends, one summary covers all of it: a tree per session, the total time, how many sessions were completed, and the tasks.

### When the session ends

- A countdown that reaches zero **ends by itself** and is saved as completed with its **full planned length**.
- When a session completes (by itself, finished early, or stopped), Fizexte plays a short **8-bit chime** and shows a **desktop notification**
  ("Deep work finished · 52m · Work › Coding. A new tree was planted.").
- A **summary** dialog shows the tree, the timer, the types, the duration and how many tasks were done.
  For a session you gave up, it shows a withered tree and notes that the time still counts.
  If tasks were left unfinished, a button carries them to the next session (see [Session tasks](#4-session-tasks)).

### Closing the app during a session

- The running session is saved continuously. When you reopen Fizexte, it picks up where it was, including a pause.
- A countdown that ran out while the app was closed is recorded as completed, with its end time set to when it actually ran out.
- A series doesn't run on without you. If a rest ended more than 2 minutes before Fizexte noticed (the app was closed or the computer was asleep),
  the next session waits: the page says "Rest is over" and offers **▶ Start next session**.

## 4. Session tasks

- Type in **Add a task…** and press **Add** or `Enter`. Tasks can be up to 200 characters.
- **+ From list** opens a search over the open tasks of the [task list](#the-task-list). Tick one or more and press **Add**.
  Ticked tasks stay visible while you search for others, and tasks already in the session are left out.
- Tick the checkbox to mark a task done (it is crossed out); click **×** to remove it.
- The header shows how many are done, for example **2/4 done**.
- Tasks can be edited:
  - before a session (the planned tasks),
  - while it runs (on the Focus page and in full screen),
  - after it ends (from [History](#8-history)).
- When a session starts, the planned tasks move into it and the planning list starts empty again.
- **Carry N tasks to next session** copies a finished session's unticked tasks into the planned tasks.
  - It is offered in the summary when a session ends, and in [History](#8-history) when a session is opened.
  - The original tasks stay unticked in the past session, so a carried task counts once per session in the statistics.
  - Tasks already in the planned list (same text) are not copied again; the button is hidden when nothing is left to carry.
  - Tasks already ticked in the task list are not carried.
- Long lists scroll inside their box. When you add a task at the bottom of a long list, the list stays scrolled to the end so the new task is visible.

### The task list

The **Tasks** page keeps tasks that don't belong to a session yet.

- Write a task and press **Add** or `Enter` (up to 200 characters). An open task with the same text can't be added twice.
- **Search** filters as you type. It ignores case and accents and finds all the words in any order. **Open / Done / All** choose which tasks are shown, newest first, 20 per page.
- **+ Next session** adds a task to the planned tasks. While a session runs, the button is **+ Current session**. Tasks already there show "In session".
- **Ticking is shared**: ticking a task in a session ticks it here, and ticking it here ticks it in the planned and running sessions. Unticking works the same way. Finished sessions only change when you edit them in History.
- **Edit** renames a task, also in the planned and running sessions. **×** deletes it after confirmation; sessions keep their copy.
- Tasks typed directly into a session are not added to the task list.

## 5. Full-screen timer

- Opened with **⛶ Full screen** while a session runs. It fills the whole screen with the session's name, types, a large tree, a large clock and the progress bar.
- It has the same controls as the Focus page, plus **Show/Hide tasks (done/total)** when the session has tasks, and **Exit full screen**.
- The task panel can be used to tick tasks off and add new ones. Whether it is shown is remembered for next time.
- Keyboard shortcuts (not while typing in a field):

  | Key | Action |
  |---|---|
  | `Space` | Pause or resume |
  | `T` | Show or hide the task panel (only when the session has tasks) |
  | `Esc` | Exit full screen |

- Full screen closes by itself when the session ends.
- On narrow windows the task panel moves below the timer.

## 6. Timers

- The **Timers** page lists every timer with its types, mode, duration, number of sessions and total time recorded.
- **+ New timer** and **Edit** open the timer form:
  - **Name** (required, up to 60 characters).
  - **Types**: a checklist grouped by type, with subtypes next to their parent. Pick one or more.
  - **Mode**: *Countdown (fixed length)* or *Stopwatch (open-ended)*.
  - **Duration of each session (minutes)**: 1 to 720, for countdowns only.
  - **Sessions in a row**: 1 to 12, for countdowns only. More than one makes a [series](#series-several-sessions-in-a-row).
  - **Rest between sessions (minutes)**: 0 to 120, 5 by default. Shown when there is more than one session.
- **Delete** asks for confirmation. Past sessions of the timer keep their records and still count in statistics. A running timer can't be deleted.
- The list shows **10 timers per page**, with *Prev* / *Next*. After creating a timer, the page jumps to the last page, where it appears.

## 7. Types and subtypes

- The **Types** page shows one card per top-level type. Each card has:
  - its color, name, number of timers and sessions, and total hours, including its subtypes;
  - its subtypes, each with its own timer count and hours, and **Edit** and **×** buttons.
- **+ New type**, **+ Subtype** (on a card) and **Edit** open the type form:
  - **Name** (required, up to 40 characters). Two types with the same parent can't share a name (case is ignored).
  - **Parent type**: *None* for a top-level type, or a top-level type to make it a subtype.
    A type that has subtypes stays top-level, so nesting is only one level deep.
  - **Color**. New types get a suggested color; new subtypes get a shade of their parent's color.
- **Renaming** a type updates the label stored on every past session.
- **Deleting** a type:
  - is blocked while it has subtypes ("Delete or move them first"), or while timers use it ("Remove it from those timers first");
  - otherwise asks for confirmation. Past sessions keep the type's name and still count in statistics.
- The page shows **8 top-level types per page**. A long subtype list scrolls inside its card.
- **How subtypes count:** a session tagged with a subtype also counts toward the parent type, but only once,
  even when it is tagged with both the parent and one of its subtypes.

## 8. History

- Sessions are grouped **by day**, newest first. Each day heading shows the day's total time.
- Each row shows:
  - a small tree (withered for a session you gave up);
  - the timer name and type chips;
  - the start and end times, *completed* or *gave up*, the planned length (or *stopwatch*), and its place in a series (*Session 2 of 3*);
  - the duration, and a **Tasks done/total** button.
- **Tasks done/total** opens the session to show its types, with **Edit types**, and its task list,
  where tasks can be ticked, added and removed, and unfinished ones carried to the next session.
- **×** deletes the session, after confirmation. This removes it and its tasks permanently.
- The **type filter** (top right) shows only sessions with that type or one of its subtypes.
- **Loading as you scroll**: the page first shows about 40 sessions, always whole days. Scrolling near the end loads the next batch.
  The end of the list reads "All N sessions shown". Changing the filter, or coming back to the page, starts again from the top.

## 9. Statistics

### Filters

- **Period**:
  - **Today**.
  - **Week**: Monday to Sunday.
  - **Month**, **Year**.
  - **All time**: from the first session to today.
  - **Custom**: two date fields, both days included. It defaults to the last 30 days; if the dates are reversed, they are swapped.
- **Type filter**: only sessions with that type or one of its subtypes. The range line notes "(incl. subtypes)" when the type has subtypes.
- **Count abandoned**: when unticked, sessions you gave up are left out of the totals, chart, breakdowns and forest.
- The line under the filters shows the exact date range. The top-right corner shows the **all-time** hours and session count.

### Summary cards

| Card | Shows |
|---|---|
| Time focused | Total hours (e.g. `301.6 h`) and the same as hours and minutes |
| Sessions | Number of sessions, with how many were completed and given up |
| Avg session | Average session length, and the best day (or month) with its time |
| Tasks done | Tasks done out of all tasks in the period, and the completion percentage |

### Over time

- A stacked bar chart:
  - Ranges up to 62 days get one bar per day, labelled by weekday for 7 days or less, and by day/month otherwise.
  - Longer ranges get one bar per month.
- Each bar is split by the session's **first type**. The legend lists the colors and the peak bar's time.
- Hovering a bar shows its date, its total, and the time per type.

### By type and by timer

- **By type** lists every type with time in the period, in order of hours: top-level types with their subtypes nested underneath.
  Each row has a bar, the hours and the share of the total.
  - A session with several types counts fully toward each of them, so the shares can add up to more than 100% (a note says so when it applies).
  - Sessions whose type was deleted are grouped under the stored name, marked "(deleted)".
- **By timer** lists each timer with the number of sessions and the time. It uses the timer's current name, or the stored name if the timer was deleted.
- Both lists scroll inside their card when they are long.

### Your forest

- One tree per session in the period:
  - Trees are colored by the session's first type.
  - Their size depends on how much of the planned time was done (one hour for a stopwatch); even the smallest is a sapling.
  - Trees of sessions you gave up are withered.
- The heading counts the trees of completed sessions.
- **Hovering a tree** shows its date and start time, the timer, its types, the duration, and "gave up" when it withered.
- Trees appear in date order, oldest first. Up to the 400 most recent sessions are drawn (the heading then says how many are shown). The forest scrolls inside its box.

## 10. Options

### Language

- Choose **English** or **Português (Brasil)**. The change applies immediately and is remembered. See [Language](#11-language).

### Data folder

- Shows the current data folder.
- **Change folder…** opens a folder picker, then asks what to do:
  - If the new folder already has Fizexte data:
    - *Open the data that is already there*, or
    - *Replace it with my current data*. The data already there is backed up first.
  - If it has none:
    - *Copy my current data there*. The old folder stays as it is, and the backups come along.
    - *Start with fresh data there*.
- **Use default folder** appears when another folder is in use, and switches back to `~/.config/Fizexte/data`.
- **Open folder** opens it in the file manager.
- The folder can't be changed while a session is running, or when it is set with the `FIZEXTE_DATA_DIR` environment variable
  (the page says so and the button is disabled).
- After switching, the window reloads on the new folder.
- A synced folder (Dropbox, Nextcloud…) works, but Fizexte should only run on one computer at a time.

### Export

A save dialog opens in your Documents folder, with a name like `fizexte-export-2026-12-20.xlsx`. A toast then offers **Show** to reveal the file.

| Format | Contents |
|---|---|
| **JSON** | Everything: `{ app, format: 1, createdAt, types, timers, sessions, tasks }`. It can be imported back. |
| **CSV** | One row per session: date, start, end, timer, types, mode, status, planned minutes, duration (minutes and hours), tasks done, tasks total, the tasks as `[x] text \| [ ] text`, and the place in a series (`2 of 3`). UTF-8 with a byte-order mark, so spreadsheet apps read accents correctly. |
| **Excel .xlsx** | Six sheets: **Sessions** (one row per session, with real date-times), **Tasks** (one row per task), **Daily** (sessions, completed sessions and hours per day), **Types** (every type with its parent, color, sessions and hours including subtypes), **Timers** (every timer with its types, mode, minutes, sessions, hours, sessions in a row and rest), **Task list** (every task, whether it is done, and when it was created). The header row is bold and frozen. |

CSV and XLSX headers, sheet names, and the status, mode and yes/no values follow the app language.

### Backups

- **Back up now** saves a snapshot of your types, timers, sessions and task list in the `backups/` folder inside the data folder.
- **Back up automatically once a day**: when ticked (the default), Fizexte makes a backup when it starts, at most once a day, and keeps the last 14 automatic backups.
- Fizexte also makes a backup automatically before every import, restore, or folder switch that replaces data.
- The list shows each backup's date, kind, number of sessions and size. The kinds are *Manual*, *Automatic*, *Before import*, *Before restore* and *Before replace*.
  - **Restore** replaces your types, timers, sessions and task list with the backup's, after backing up the current ones.
    A backup made before the task list existed leaves your task list as it is. The window then reloads.
  - **Delete** removes the backup file, after confirmation.
- **Open backups folder** opens it in the file manager.

### Import

- **Import from file…** picks a Fizexte JSON export or backup. A plain list of sessions (an old `sessions.json`) is also accepted.
- The file is checked first. If it isn't valid, a dialog explains why: not JSON, not a Fizexte file, empty, items without ids, or sessions without a start time or duration.
- Otherwise a dialog shows what the file contains (sessions, types, timers, tasks and when it was saved) and offers:
  - **Merge**: adds every item whose id you don't already have; nothing you have is changed.
  - **Replace**: your types, timers, sessions and task list become the file's. A file from before the task list existed leaves your task list as it is.
- A backup of your current data is made first. The window then reloads and reports what was added or replaced.

## 11. Language

- Available: **English** and **Português (Brasil)**.
- On the first start Fizexte follows the system language (any Portuguese locale picks Português (Brasil); anything else picks English).
  After you choose one on the Options page, it is saved in `config.json`.
- Translated:
  - every screen, dialog, button, tooltip, toast and error message;
  - desktop notifications, and the titles of the file pickers;
  - exported CSV/XLSX headers, sheet names and values.
- Formats follow the language:
  - day and month names (`Sun, 20 Dec 2026` / `dom, 20 dez 2026`);
  - decimal separators (`301.6 h` / `301,6 h`) and file sizes;
  - plural forms ("1 timer", "2 timers").
- The starter types and timers created in a new, empty data folder use the current language (Study / Estudo, Deep work / Foco profundo…).
- Names you typed yourself (types, timers, tasks) are never translated.

## 12. Data storage

### Where

| Path | Contents |
|---|---|
| `~/.config/Fizexte/config.json` | App settings: data folder, automatic backups on/off, language |
| `<data folder>/types.json` | `[{ id, name, color, parentId }]` |
| `<data folder>/timers.json` | `[{ id, name, typeIds[], mode, minutes, rounds, restMinutes }]` |
| `<data folder>/sessions.json` | Finished sessions: `id, timerId, timerName, typeIds, typeNames, mode, plannedSec, startedAt, endedAt, durationSec, status, tasks[]`, and `series: { id, round, rounds }` for a session of a series |
| `<data folder>/tasks.json` | The task list: `[{ id, text, done, createdAt }]`. Session tasks added from it store its id as `taskId`. |
| `<data folder>/state.json` | The selected timer, planned tasks, types and length, the running session or rest, and whether full screen shows tasks |
| `<data folder>/backups/` | Backup snapshots, named `fizexte-<kind>-<YYYY-MM-DD_HHMMSS>.json` |

The data folder is `~/.config/Fizexte/data` unless you choose another one. The `FIZEXTE_DATA_DIR` environment variable overrides it.

### Safety

- Every file is written **atomically**: to a temporary file first, then renamed over the old one, so a crash never leaves a half-written file.
- A file that can't be read as JSON is **never overwritten**. It is renamed to `<name>.json.corrupt-<timestamp>`, and a fresh file is started.
- Sessions store their timer name and type labels, so renaming or deleting a timer or type never breaks the history.

### Upgrades

- **From Grove** (the app's former name): on the first start, Fizexte copies `~/.config/Grove/config.json` and `~/.config/Grove/data/`
  into `~/.config/Fizexte/`, unless that folder already has data. The old folder is left untouched.
  Old `grove-*.json` backups are recognised, listed and restorable.
- **Older data formats** are updated automatically when loaded:
  - a single `typeId` / `typeName` becomes the `typeIds` / `typeNames` lists;
  - timers get one session in a row and a 5-minute rest;
  - subtypes whose parent is missing become top-level types;
  - missing state fields get their defaults.

## 13. Responsive layout and scrolling

- The window can be as small as **420 × 480**, so two windows fit side by side on a laptop screen.

| Window width | Layout |
|---|---|
| Wider than 1050 px | Full layout: two-column Focus and Statistics, four summary cards in a row |
| 1050 px and below | Focus and the by-type / by-timer cards stack in one column; summary cards in a 2 × 2 grid |
| 960 px and below | Narrower sidebar and margins |
| 760 px and below | The sidebar becomes a **top bar** (scrolls sideways if needed); each Timers table row becomes a compact block with labelled values |
| 600 px and below | History rows wrap onto two lines |
| 520 px and below | Summary cards in a single column |

- Short windows (760 px tall or less) get a smaller tree and clock. In full screen on narrow windows, the task panel moves below the timer.
- The period buttons on Statistics wrap onto two rows when needed. Nothing scrolls sideways.
- **Scrollbars** match the retro style: a square dark thumb on a paper-colored track, green on hover.
- These areas **scroll on their own** and keep their position when the page updates: the timer picker, task lists, subtype lists,
  the statistics breakdowns, the forest and the backups table.
- **Pagination**: Tasks (20 per page), Timers (10 per page) and Types (8 per page). **Loading as you scroll**: History.

## 14. Keyboard and mouse

| Where | Input | Action |
|---|---|---|
| Any dialog | `Esc`, or a click outside the dialog | Close it |
| Any dialog | `Enter` | Submit (save, confirm…) |
| Task field | `Enter` | Add the task (the field keeps focus, so you can keep typing) |
| Full screen | `Space` | Pause or resume |
| Full screen | `T` | Show or hide tasks |
| Full screen | `Esc` | Exit full screen |
| Statistics chart | Hover a bar | Date, total and time per type |
| Forest | Hover a tree | Date, timer, types, duration |

## 15. Demo data

- `npm run demo` opens Fizexte on a separate `demo-data/` folder filled with about four months of generated sessions,
  so you can see a populated app without touching your own data.
- The mock data has:
  - 9 timers, two of them series;
  - a task list;
  - 4 types with subtypes;
  - sessions with several types;
  - countdowns finished early or given up;
  - realistic tasks, some done;
  - weekends and days off.
- `npm run demo:reset` regenerates it with dates ending today. The generator uses a fixed seed, so apart from the dates the data is the same every time.
- In demo mode the data folder is fixed (the Options page says so); exports, backups and import work normally.

## 16. Limits and validation

| Item | Rule |
|---|---|
| Timer name | Required, up to 60 characters |
| Timer types | At least one |
| Countdown length | 1 to 720 minutes |
| Sessions in a row | 1 to 12 |
| Rest between sessions | 0 to 120 minutes (5 by default) |
| Type name | Required, up to 40 characters, unique among types with the same parent (case ignored) |
| Subtype depth | One level; a type with subtypes can't become a subtype |
| Session types | At least one, to start or to save a change |
| Task text | Up to 200 characters; empty tasks are ignored in a session |
| Task list | No two open tasks with the same text (case ignored) |
| Delete a type | Not while it has subtypes or timers use it |
| Delete a timer | Not while it is running |
| Automatic backups kept | 14 |
| Trees drawn in the forest | The 400 most recent per period |

## 17. Privacy and security

- Fizexte works **fully offline**. It makes no network requests, and your data never leaves the folders described above.
- The page runs with Electron's context isolation on and Node.js integration off. It reaches the file system only through a small set of named functions in the preload bridge.
- A Content Security Policy allows only the app's own scripts.
- Backup names passed from the page are reduced to a bare file name, so a backup operation can't reach files outside the backups folder.
