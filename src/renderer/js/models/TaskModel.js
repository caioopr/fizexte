import { uid } from '../lib/util.js';

/**
 * Session to-do lists. A scope names the list:
 *   'draft'          tasks for the next session
 *   'active'         the running session
 *   'session:<id>'   a finished session
 */
export class TaskModel {
  constructor(db) {
    this.db = db;
  }

  static sessionScope(id) {
    return `session:${id}`;
  }

  /** The task array for a scope and the collection that persists it. */
  #resolve(scope) {
    const { state, sessions } = this.db;
    if (scope === 'draft') return { tasks: state.draftTasks, collection: 'state' };
    if (scope === 'active') return { tasks: state.active?.tasks, collection: 'state' };
    const id = scope.slice('session:'.length);
    return { tasks: sessions.find((s) => s.id === id)?.tasks, collection: 'sessions' };
  }

  async add(scope, text) {
    const clean = text.trim();
    const { tasks, collection } = this.#resolve(scope);
    if (!clean || !tasks) return;
    tasks.push({ id: uid(), text: clean, done: false });
    await this.db.save(collection);
  }

  async setDone(scope, id, done) {
    const { tasks, collection } = this.#resolve(scope);
    const task = tasks?.find((t) => t.id === id);
    if (!task) return;
    task.done = done;
    await this.db.save(collection);
  }

  async remove(scope, id) {
    const { tasks, collection } = this.#resolve(scope);
    const index = tasks?.findIndex((t) => t.id === id) ?? -1;
    if (index < 0) return;
    tasks.splice(index, 1);
    await this.db.save(collection);
  }

  /** Unfinished tasks of a list that aren't already planned for the next session. */
  carryable(scope) {
    const planned = new Set(this.db.state.draftTasks.map((task) => task.text));
    return (this.#resolve(scope).tasks ?? []).filter((task) => !task.done && !planned.has(task.text));
  }

  /** Copies the carryable tasks into the next session's list; the originals stay as they are. Returns how many. */
  async carryOver(scope) {
    const copies = this.carryable(scope).map(({ text }) => ({ id: uid(), text, done: false }));
    if (!copies.length) return 0;
    this.db.state.draftTasks.push(...copies);
    await this.db.save('state');
    return copies.length;
  }
}
