import { ValidationError } from '../lib/errors.js';
import { uid } from '../lib/util.js';
import { shade } from '../lib/color.js';
import { t } from '../lib/i18n.js';

const PALETTE = ['#3a7d44', '#2f6db5', '#d9822b', '#8a4fb0', '#c2412d', '#1f8a80', '#7a5a3a', '#4f6272'];
const UNKNOWN_COLOR = '#8c8c8c';

/** Types and subtypes (one level deep: a subtype's parent is a top-level type). */
export class TypeModel {
  constructor(db) {
    this.db = db;
  }

  get all() { return this.db.types; }
  get isEmpty() { return this.all.length === 0; }
  byId(id) { return this.all.find((t) => t.id === id); }
  topLevel() { return this.all.filter((t) => !t.parentId); }
  childrenOf(id) { return this.all.filter((t) => t.parentId === id); }

  /** [{ type, children }] in display order. */
  tree() {
    return this.topLevel().map((type) => ({ type, children: this.childrenOf(type.id) }));
  }

  /** Sorts ids so each parent comes before its subtypes. */
  sortIds(ids) {
    const order = this.tree().flatMap(({ type, children }) => [type.id, ...children.map((c) => c.id)]);
    return [...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  color(id) { return this.byId(id)?.color || UNKNOWN_COLOR; }
  firstColor(ids) { return this.color(ids?.[0]); }

  /** "Parent › Child", or the stored name for a deleted type. */
  label(id, storedName) {
    const type = this.byId(id);
    if (!type) return storedName || t('types.deleted');
    const parent = type.parentId && this.byId(type.parentId);
    return parent ? `${parent.name} › ${type.name}` : type.name;
  }

  /** [{ label, color }] for rendering type chips. */
  chips(ids, storedNames) {
    return ids.map((id, i) => ({ label: this.label(id, storedNames?.[i]), color: this.color(id) }));
  }

  /** True when `ids` contains `id` itself or one of its subtypes. */
  matches(ids, id) {
    return ids.some((t) => t === id || this.byId(t)?.parentId === id);
  }

  timersUsing(id) {
    return this.db.timers.filter((timer) => timer.typeIds.includes(id));
  }

  suggestColor(parentId) {
    const parent = parentId && this.byId(parentId);
    if (!parent) return PALETTE[this.topLevel().length % PALETTE.length];
    return shade(parent.color, this.childrenOf(parent.id).length % 2 ? 0.25 : -0.2);
  }

  async save(id, { name, color, parentId }) {
    const existing = id ? this.byId(id) : null;
    const cleanName = name.trim();
    // a type with subtypes stays top-level (only one level of nesting)
    const parent = existing && this.childrenOf(existing.id).length ? null : parentId || null;
    if (!cleanName) throw new ValidationError(t('errors.nameRequired'));
    const duplicate = this.all.some((t) => t !== existing && (t.parentId || null) === parent && t.name.toLowerCase() === cleanName.toLowerCase());
    if (duplicate) throw new ValidationError(t('errors.typeDuplicate'));

    if (existing) Object.assign(existing, { name: cleanName, color, parentId: parent });
    else this.all.push({ id: uid(), name: cleanName, color, parentId: parent });
    this.#refreshStoredNames();
    await this.db.save('types', 'sessions');
  }

  /** Why the type can't be deleted, or null if it can. */
  deleteBlocker(id) {
    const type = this.byId(id);
    const children = this.childrenOf(id);
    if (children.length) return t('errors.typeHasSubtypes', { name: type.name, list: children.map((c) => c.name).join(', ') });
    const timers = this.timersUsing(id);
    if (timers.length) return t('errors.typeInUse', { name: this.label(id), list: timers.map((timer) => timer.name).join(', ') });
    return null;
  }

  async remove(id) {
    const blocker = this.deleteBlocker(id);
    if (blocker) throw new ValidationError(blocker);
    this.#refreshStoredNames(); // sessions keep the name after the type is gone
    this.db.types = this.all.filter((t) => t.id !== id);
    const { state } = this.db;
    if (state.draftTypeIds) state.draftTypeIds = state.draftTypeIds.filter((t) => t !== id);
    await this.db.save('types', 'sessions', 'state');
  }

  /**
   * Sessions store type labels so they survive renames and deletions; keep them current.
   * An unknown name is stored as '' and shown as "Deleted type" in the current language.
   */
  #refreshStoredNames() {
    for (const session of this.db.sessions) {
      session.typeNames = session.typeIds.map((id, i) => (this.byId(id) ? this.label(id) : session.typeNames?.[i] || ''));
    }
  }
}
