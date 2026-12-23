'use strict';
const { t } = require('../i18n');

/** Every JSON file in the data folder. */
const STORES = ['types', 'timers', 'sessions', 'tasks', 'state'];

/** The user's content: what exports, backups and imports carry (state is per-machine UI state). */
const CONTENT = ['types', 'timers', 'sessions', 'tasks'];

/** Content that files from older versions don't have: replacing from such a file leaves the current data alone. */
const OPTIONAL_CONTENT = ['tasks'];

/** Contents of a store file the first time it is read; names are in the current language. */
function defaultsFor(name) {
  const name_ = (key) => t(`main.defaults.${key}`);
  switch (name) {
    case 'types': return [
      { id: 'type-study', name: name_('study'), color: '#3a7d44', parentId: null },
      { id: 'type-work', name: name_('work'), color: '#2f6db5', parentId: null },
      { id: 'type-reading', name: name_('reading'), color: '#d9822b', parentId: null },
    ];
    case 'timers': return [
      { id: 'timer-pomodoro', name: name_('pomodoro'), typeIds: ['type-study'], mode: 'countdown', minutes: 25, rounds: 1, restMinutes: 5 },
      { id: 'timer-deep', name: name_('deepWork'), typeIds: ['type-work'], mode: 'countdown', minutes: 50, rounds: 1, restMinutes: 5 },
      { id: 'timer-free', name: name_('freeReading'), typeIds: ['type-reading'], mode: 'stopwatch', minutes: 0, rounds: 1, restMinutes: 5 },
    ];
    case 'sessions': return [];
    case 'tasks': return [];
    case 'state': return { selectedTimerId: 'timer-pomodoro', draftTasks: [], active: null };
    default: throw new Error(`Unknown store: ${name}`);
  }
}

module.exports = { STORES, CONTENT, OPTIONAL_CONTENT, defaultsFor };
