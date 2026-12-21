'use strict';
const fs = require('fs');
const path = require('path');
const { writeFileAtomic, readJsonFile } = require('./util/files');
const { t } = require('./i18n');

/**
 * App settings kept in <userData>/config.json: the chosen data folder, the auto-backup switch and the language.
 * FIZEXTE_DATA_DIR, when set, overrides the data folder and makes it read-only here.
 */
class Config {
  constructor({ userDataDir, envDataDir }) {
    this.userDataDir = userDataDir;
    this.envDataDir = envDataDir || null;
    this.file = path.join(userDataDir, 'config.json');
    this.values = { dataDir: null, autoBackup: true, language: null };
  }

  load() {
    try {
      this.values = { ...this.values, ...readJsonFile(this.file) };
    } catch {
      // first run: keep defaults
    }
    return this;
  }

  save() {
    fs.mkdirSync(this.userDataDir, { recursive: true });
    writeFileAtomic(this.file, this.values);
  }

  get defaultDataDir() {
    return path.join(this.userDataDir, 'data');
  }

  get dataDir() {
    return this.envDataDir || this.values.dataDir || this.defaultDataDir;
  }

  get isDataDirFixed() {
    return Boolean(this.envDataDir);
  }

  setDataDir(dir) {
    if (this.isDataDirFixed) throw new Error(t('main.errors.dataDirFixed'));
    this.values.dataDir = path.resolve(dir) === path.resolve(this.defaultDataDir) ? null : dir;
    this.save();
  }

  get autoBackup() {
    return this.values.autoBackup !== false;
  }

  setAutoBackup(on) {
    this.values.autoBackup = Boolean(on);
    this.save();
  }

  /** The chosen language code, or null to follow the system language. */
  get language() {
    return this.values.language || null;
  }

  setLanguage(code) {
    this.values.language = code;
    this.save();
  }

  /** What the renderer shows on the Options screen. */
  describe() {
    return {
      dataDir: this.dataDir,
      defaultDir: this.defaultDataDir,
      envOverride: this.isDataDirFixed,
      autoBackup: this.autoBackup,
    };
  }
}

module.exports = { Config };
