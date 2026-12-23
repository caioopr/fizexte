import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { matchesQuery } from '../lib/search.js';
import { uid } from '../lib/util.js';

export const TASK_FILTERS = ['open', 'done', 'all'];

/**
 * Task-list copies that are still in play (planned or in the running session).
 * A copy points at its task-list entry with `taskId`. Copies in finished sessions are history and stay as they are.
 */
const liveCopies = ({ state }, id) => [...state.draftTasks, ...(state.active?.tasks ?? [])].filter((task) => task.taskId === id);

/** Ticks or unticks a task-list entry together with its live copies. */
export function markDone(db, id, done) {
  const entry = db.tasks.find((task) => task.id === id);
  for (const task of [entry, ...liveCopies(db, id)]) if (task) task.done = done;
}

/** The task list: tasks kept outside any session, to be searched and added to one later. */
export class TaskListModel {
  constructor(db) {
    this.db = db;
  }

  get all() { return this.db.tasks; }
  get openCount() { return this.all.filter((task) => !task.done).length; }
  byId(id) { return this.all.find((task) => task.id === id); }

  /** Newest first; filter is one of TASK_FILTERS. */
  search(query = '', filter = 'open') {
    return this.all
      .filter((task) => (filter === 'all' || task.done === (filter === 'done')) && matchesQuery(task.text, query))
      .reverse();
  }

  async add(text) {
    this.all.push({ id: uid(), text: this.#validText(text), done: false, createdAt: new Date().toISOString() });
    await this.db.save('tasks');
  }

  async rename(id, text) {
    const clean = this.#validText(text, id);
    for (const task of [this.byId(id), ...liveCopies(this.db, id)]) task.text = clean;
    await this.db.save('tasks', 'state');
  }

  async setDone(id, done) {
    markDone(this.db, id, done);
    await this.db.save('tasks', 'state');
  }

  /** Copies already added to a session stay there. */
  async remove(id) {
    this.db.tasks = this.all.filter((task) => task.id !== id);
    await this.db.save('tasks');
  }

  #validText(text, id = null) {
    const clean = text.trim();
    if (!clean) throw new ValidationError(t('errors.taskRequired'));
    const duplicate = this.all.some((task) => task.id !== id && !task.done && task.text.toLowerCase() === clean.toLowerCase());
    if (duplicate) throw new ValidationError(t('errors.taskDuplicate'));
    return clean;
  }
}
