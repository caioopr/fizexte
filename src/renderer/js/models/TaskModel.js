import { uid } from '../lib/util.js';
import { markDone } from './TaskListModel.js';

/**
 * Session to-do lists. A scope names the list:
 *   'draft'          tasks for the next session
 *   'active'         the running session
 *   'session:<id>'   a finished session
 * A task that came from the task list keeps its id in `taskId`; ticking one ticks the other.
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
    if (task.taskId) markDone(this.db, task.taskId, done);
    await this.db.save(...new Set(task.taskId ? [collection, 'tasks', 'state'] : [collection]));
  }

  async remove(scope, id) {
    const { tasks, collection } = this.#resolve(scope);
    const index = tasks?.findIndex((t) => t.id === id) ?? -1;
    if (index < 0) return;
    tasks.splice(index, 1);
    await this.db.save(collection);
  }

  /** Open task-list entries that aren't in this list yet, newest first. */
  addable(scope) {
    const present = new Set((this.#resolve(scope).tasks ?? []).map((task) => task.taskId));
    return this.db.tasks.filter((entry) => !entry.done && !present.has(entry.id)).reverse();
  }

  /** Copies task-list entries into a list, skipping those already there. Returns how many were added. */
  async addFromTaskList(scope, ids) {
    const { tasks, collection } = this.#resolve(scope);
    if (!tasks) return 0;
    const entries = this.addable(scope).filter((entry) => ids.includes(entry.id));
    if (!entries.length) return 0;
    tasks.push(...entries.map(({ id, text }) => ({ id: uid(), text, done: false, taskId: id })));
    await this.db.save(collection);
    return entries.length;
  }

  /** Unfinished tasks of a list that aren't already planned for the next session. */
  carryable(scope) {
    const planned = new Set(this.db.state.draftTasks.map((task) => task.text));
    const finished = new Set(this.db.tasks.filter((entry) => entry.done).map((entry) => entry.id));
    return (this.#resolve(scope).tasks ?? [])
      .filter((task) => !task.done && !planned.has(task.text) && !finished.has(task.taskId));
  }

  /** Copies the carryable tasks into the next session's list; the originals stay as they are. Returns how many. */
  async carryOver(scope) {
    const copies = this.carryable(scope).map(({ text, taskId }) => ({ id: uid(), text, done: false, ...(taskId && { taskId }) }));
    if (!copies.length) return 0;
    this.db.state.draftTasks.push(...copies);
    await this.db.save('state');
    return copies.length;
  }
}
