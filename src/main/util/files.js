'use strict';
const { t } = require('../i18n');
const fs = require('fs');

/** Writes via a temp file + rename, so a crash never leaves a half-written file. */
function writeFileAtomic(file, data) {
  const content = typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2);
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, file);
}

function readJsonFile(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** Throws a readable error when the folder can't be written to. */
function assertWritable(dir) {
  const probe = `${dir}/.fizexte-write-test-${process.pid}`;
  try {
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
  } catch {
    throw new Error(t('main.errors.cantWrite', { dir }));
  }
}

module.exports = { writeFileAtomic, readJsonFile, assertWritable };
