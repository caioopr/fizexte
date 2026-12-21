'use strict';
const fs = require('fs');
const path = require('path');
const { writeFileAtomic, readJsonFile } = require('../util/files');
const { dateStamp, fileStamp } = require('../util/timestamp');
const { parseSnapshotFile } = require('../storage/snapshotFile');

const AUTO_BACKUPS_KEPT = 14;
const PREFIX = 'fizexte';
const LEGACY_PREFIXES = ['grove']; // backups made before the app was renamed
const NAME_PATTERN = new RegExp(`^(?:${[PREFIX, ...LEGACY_PREFIXES].join('|')})-([a-z]+)-`);
const kindOf = (name) => (name.match(NAME_PATTERN) || [])[1] || 'other';
const stampOf = (name) => name.replace(NAME_PATTERN, ''); // timestamp part, sortable

/** Kinds of backup, used in file names: <prefix>-<kind>-<timestamp>.json */
const KIND = {
  manual: 'manual',
  auto: 'auto',
  beforeImport: 'preimport',
  beforeRestore: 'prerestore',
  beforeReplace: 'prereplace',
};

/** Snapshot files in <data folder>/backups. */
class BackupService {
  constructor(store, config) {
    this.store = store;
    this.config = config;
  }

  dirFor(dataDir = this.store.dir) {
    return path.join(dataDir, 'backups');
  }

  /** Resolves a backup name inside the backups folder only (no path traversal). */
  pathOf(name) {
    return path.join(this.dirFor(), path.basename(name));
  }

  /** Writes a snapshot of the data in `dataDir` (default: the current folder). Returns the file path. */
  create(kind, dataDir = this.store.dir) {
    const dir = this.dirFor(dataDir);
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${PREFIX}-${kind}-${fileStamp()}.json`);
    writeFileAtomic(file, this.store.snapshot(dataDir));
    return file;
  }

  /** Once a day, when enabled and there is data: back up, then keep only the newest automatic backups. */
  runDaily() {
    if (!this.config.autoBackup || !this.store.hasData()) return;
    const dir = this.dirFor();
    const autoBackups = () => (fs.existsSync(dir) ? fs.readdirSync(dir) : []).filter((name) => kindOf(name) === KIND.auto);
    if (!autoBackups().some((name) => stampOf(name).startsWith(dateStamp()))) this.create(KIND.auto);
    autoBackups()
      .sort((a, b) => stampOf(b).localeCompare(stampOf(a))) // newest first
      .slice(AUTO_BACKUPS_KEPT)
      .forEach((name) => fs.unlinkSync(path.join(dir, name)));
  }

  list() {
    const dir = this.dirFor();
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => this.describe(name))
      .sort((a, b) => b.mtime - a.mtime);
  }

  describe(name) {
    const file = path.join(this.dirFor(), name);
    const { size, mtimeMs } = fs.statSync(file);
    let sessions = null;
    try { sessions = readJsonFile(file).sessions?.length ?? null; } catch { /* unreadable backup */ }
    return { name, kind: kindOf(name), size, mtime: mtimeMs, sessions };
  }

  remove(name) {
    fs.unlinkSync(this.pathOf(name));
  }

  /** Replaces the content with a backup's, after backing up the current content. */
  restore(name) {
    const snapshot = parseSnapshotFile(this.pathOf(name));
    const safety = path.basename(this.create(KIND.beforeRestore));
    return { counts: this.store.apply(snapshot, 'replace'), safety };
  }

  openFolder(shell) {
    fs.mkdirSync(this.dirFor(), { recursive: true });
    return shell.openPath(this.dirFor());
  }
}

module.exports = { BackupService, BACKUP_KIND: KIND };
