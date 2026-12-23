import { api } from '../services/api.js';
import { migrate } from './migrations.js';

export const COLLECTIONS = ['types', 'timers', 'sessions', 'tasks', 'state'];

/**
 * In-memory copy of the JSON files. Models mutate it, then call save(),
 * which writes through to disk and fires a 'change' event (views re-render on it).
 */
export class Database extends EventTarget {
  types = [];
  timers = [];
  sessions = [];
  tasks = []; // the task list (session tasks live in their session)
  state = {};

  async load() {
    for (const name of COLLECTIONS) this[name] = await api.store.read(name);
    await this.#write(migrate(this));
  }

  async save(...names) {
    await this.#write(names);
    this.dispatchEvent(new Event('change'));
  }

  async #write(names) {
    await Promise.all(names.map((name) => api.store.write(name, this[name])));
  }
}
