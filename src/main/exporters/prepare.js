'use strict';
// Shared, format-independent view of a snapshot for the exporters.
const { t } = require('../i18n');

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const round = (n, decimals) => Math.round(n * 10 ** decimals) / 10 ** decimals;
const hoursOf = (sessions) => round(sessions.reduce((sum, s) => sum + s.durationSec, 0) / 3600, 2);

/** Older files stored a single typeId/typeName; newer ones store lists. */
const typeIdsOf = (item) => item.typeIds || (item.typeId ? [item.typeId] : []);
const typeNamesOf = (item) => item.typeNames || (item.typeName ? [item.typeName] : []);

const taskSummary = (tasks) => tasks.map((t) => `[${t.done ? 'x' : ' '}] ${t.text}`).join(' | ');

function prepare(snapshot) {
  const types = new Map((snapshot.types || []).map((t) => [t.id, t]));

  const label = (id, fallback) => {
    const type = types.get(id);
    if (!type) return fallback || t('main.export.deletedType');
    const parent = type.parentId && types.get(type.parentId);
    return parent ? `${parent.name} › ${type.name}` : type.name;
  };

  const sessions = (snapshot.sessions || [])
    .map((s) => {
      const typeIds = typeIdsOf(s);
      const names = typeNamesOf(s);
      return { ...s, typeIds, labels: typeIds.map((id, i) => label(id, names[i])), tasks: s.tasks || [] };
    })
    .sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));

  const timers = (snapshot.timers || []).map((t) => ({ ...t, typeIds: typeIdsOf(t) }));

  /** Session is tagged with the type or one of its subtypes. */
  const hasType = (session, id) => session.typeIds.some((t) => t === id || types.get(t)?.parentId === id);

  /** Types with each parent followed by its subtypes. */
  const orderedTypes = [...types.values()]
    .filter((t) => !t.parentId || !types.has(t.parentId))
    .flatMap((t) => [t, ...[...types.values()].filter((c) => c.parentId === t.id)]);

  return { types, orderedTypes, label, sessions, timers, taskList: snapshot.tasks || [], hasType };
}

/** Column headers, status and mode labels in the current language. */
const column = (key) => t(`main.export.columns.${key}`);
const statusLabel = (status) => t(`main.export.status.${status}`);
const modeLabel = (mode) => t(`main.export.mode.${mode}`);
/** "2 of 3" for a session that was part of a series, else ''. */
const roundLabel = ({ series }) => (series ? t('main.export.round', { round: series.round, rounds: series.rounds }) : '');
const yesNo = (value) => t(value ? 'main.export.yes' : 'main.export.no');

module.exports = { prepare, localDate, localTime, round, hoursOf, taskSummary, column, statusLabel, modeLabel, roundLabel, yesNo };
