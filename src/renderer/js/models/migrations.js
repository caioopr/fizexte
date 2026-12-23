import { DEFAULT_REST_MINUTES } from '../lib/plan.js';

/**
 * Brings data written by older versions up to date. Returns the collections it changed.
 *  - timers/sessions had a single typeId/typeName → typeIds/typeNames lists
 *  - timers gained rounds/restMinutes (sessions in a row)
 *  - types gained parentId (subtypes); orphaned subtypes become top-level
 *  - state gained draftTasks/active defaults
 */
export function migrate(db) {
  const changed = new Set();
  const mark = (name) => changed.add(name);

  const toTypeLists = (item) => {
    item.typeIds = item.typeId ? [item.typeId] : [];
    if ('typeName' in item) item.typeNames = item.typeName ? [item.typeName] : [];
    delete item.typeId;
    delete item.typeName;
  };

  const typeIds = new Set(db.types.map((t) => t.id));
  for (const type of db.types) {
    if (type.parentId === undefined || (type.parentId && !typeIds.has(type.parentId))) {
      type.parentId = null;
      mark('types');
    }
  }
  for (const timer of db.timers) if (!Array.isArray(timer.typeIds)) { toTypeLists(timer); mark('timers'); }
  for (const timer of db.timers) {
    if (timer.rounds === undefined) {
      Object.assign(timer, { rounds: 1, restMinutes: DEFAULT_REST_MINUTES });
      mark('timers');
    }
  }
  for (const session of db.sessions) if (!Array.isArray(session.typeIds)) { toTypeLists(session); mark('sessions'); }

  const { state } = db;
  if (!Array.isArray(state.draftTasks)) { state.draftTasks = []; mark('state'); }
  if (state.active === undefined) { state.active = null; mark('state'); }
  if (state.active && !Array.isArray(state.active.typeIds)) { toTypeLists(state.active); mark('state'); }

  return [...changed];
}
