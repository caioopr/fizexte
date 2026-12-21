'use strict';
const path = require('path');
const { parseSnapshotFile, countsOf } = require('../storage/snapshotFile');
const { BACKUP_KIND } = require('./BackupService');

/** Imports a Fizexte JSON export or backup, merging or replacing the current content. */
class ImportService {
  constructor(store, backups) {
    this.store = store;
    this.backups = backups;
  }

  /** What the file contains, or { error } when it can't be imported. */
  preview(file) {
    try {
      const snapshot = parseSnapshotFile(file);
      return { file, createdAt: snapshot.createdAt, counts: countsOf(snapshot) };
    } catch (err) {
      return { file, error: err.message };
    }
  }

  apply(file, mode) {
    const snapshot = parseSnapshotFile(file);
    const safety = path.basename(this.backups.create(BACKUP_KIND.beforeImport));
    return { counts: this.store.apply(snapshot, mode === 'replace' ? 'replace' : 'merge'), safety };
  }
}

module.exports = { ImportService };
