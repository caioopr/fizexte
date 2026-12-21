'use strict';
const fs = require('fs');
const path = require('path');
const { STORES } = require('../storage/defaults');
const { assertWritable } = require('../util/files');
const { BACKUP_KIND } = require('./BackupService');
const { t } = require('../i18n');

const samePath = (a, b) => path.resolve(a) === path.resolve(b);

/** Moves Fizexte between data folders. */
class DataFolderService {
  constructor(store, config, backups) {
    this.store = store;
    this.config = config;
    this.backups = backups;
  }

  inspect(dir) {
    return { dir, hasData: this.store.hasData(dir), same: samePath(dir, this.store.dir) };
  }

  /**
   * Switches to `dir`.
   *  mode 'copy': bring the current data (and backups) along, backing up anything it overwrites;
   *  mode 'use':  open whatever is there (fresh defaults if empty).
   */
  switchTo(dir, mode) {
    if (this.config.isDataDirFixed) throw new Error(t('main.errors.dataDirFixed'));
    fs.mkdirSync(dir, { recursive: true });
    assertWritable(dir);
    if (mode === 'copy' && !samePath(dir, this.store.dir)) this.copyCurrentDataTo(dir);
    this.config.setDataDir(dir);
    return this.store.dir;
  }

  copyCurrentDataTo(dir) {
    if (this.store.hasData(dir)) this.backups.create(BACKUP_KIND.beforeReplace, dir);
    for (const name of STORES) {
      const source = this.store.fileFor(name);
      if (fs.existsSync(source)) fs.copyFileSync(source, this.store.fileFor(name, dir));
    }
    const backupDir = this.backups.dirFor();
    if (fs.existsSync(backupDir)) fs.cpSync(backupDir, this.backups.dirFor(dir), { recursive: true });
  }
}

module.exports = { DataFolderService };
