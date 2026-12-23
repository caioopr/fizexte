'use strict';
const { CONTENT, OPTIONAL_CONTENT } = require('./defaults');
const { readJsonFile } = require('../util/files');
const { t } = require('../i18n');

const hasId = (item) => item && typeof item === 'object' && typeof item.id === 'string';
const isSession = (s) => typeof s.startedAt === 'string' && typeof s.durationSec === 'number';

/**
 * Reads and validates a Fizexte export/backup ({ types, timers, sessions, tasks }).
 * A bare sessions.json array is accepted too. Throws a readable Error when invalid.
 * `snapshot.absent` names the optional lists the file doesn't have (they come back empty).
 */
function parseSnapshotFile(file) {
  let raw;
  try {
    raw = readJsonFile(file);
  } catch (err) {
    throw new Error(t('main.errors.invalidJson', { message: err.message }));
  }
  if (Array.isArray(raw)) raw = { sessions: raw };
  if (!raw || typeof raw !== 'object') throw new Error(t('main.errors.unrecognised'));

  const snapshot = { createdAt: raw.createdAt || null, absent: OPTIONAL_CONTENT.filter((name) => raw[name] === undefined) };
  for (const name of CONTENT) snapshot[name] = raw[name] ?? [];

  if (!CONTENT.every((name) => Array.isArray(snapshot[name]))) {
    throw new Error(t('main.errors.notExport'));
  }
  if (!CONTENT.some((name) => snapshot[name].length)) {
    throw new Error(t('main.errors.emptyFile'));
  }
  for (const name of CONTENT) {
    if (!snapshot[name].every(hasId)) throw new Error(t('main.errors.missingIds', { name }));
  }
  if (!snapshot.sessions.every(isSession)) throw new Error(t('main.errors.badSessions'));
  return snapshot;
}

const countsOf = (snapshot) => Object.fromEntries(CONTENT.map((name) => [name, snapshot[name].length]));

module.exports = { parseSnapshotFile, countsOf };
