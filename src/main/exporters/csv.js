'use strict';
const {
  prepare, localDate, localTime, round, taskSummary, column, statusLabel, modeLabel, roundLabel,
} = require('./prepare');

const COLUMNS = ['date', 'start', 'end', 'timer', 'types', 'mode', 'status', 'plannedMin', 'durationMin', 'durationH', 'tasksDone', 'tasksTotal', 'tasks', 'round'];

function cell(value) {
  const text = value == null ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function sessionRow(s) {
  const start = new Date(s.startedAt);
  const end = new Date(s.endedAt);
  return [
    localDate(start), localTime(start), localTime(end), s.timerName, s.labels.join('; '), modeLabel(s.mode), statusLabel(s.status),
    s.plannedSec ? round(s.plannedSec / 60, 1) : '', round(s.durationSec / 60, 1), round(s.durationSec / 3600, 2),
    s.tasks.filter((t) => t.done).length, s.tasks.length, taskSummary(s.tasks), roundLabel(s),
  ];
}

/** One row per session. Starts with a BOM so spreadsheet apps detect UTF-8. */
function toCsv(snapshot) {
  const rows = [COLUMNS.map(column), ...prepare(snapshot).sessions.map(sessionRow)];
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}

module.exports = { toCsv };
