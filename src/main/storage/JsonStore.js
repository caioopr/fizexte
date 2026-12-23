'use strict';
const fs = require('fs');
const path = require('path');
const { STORES, CONTENT, defaultsFor } = require('./defaults');
const { writeFileAtomic, readJsonFile } = require('../util/files');

/**
 * The JSON files in the data folder. The folder comes from Config,
 * so switching folders takes effect on the next read or write.
 */
class JsonStore {
  constructor(config) {
    this.config = config;
  }

  get dir() {
    return this.config.dataDir;
  }

  fileFor(name, dir = this.dir) {
    if (!STORES.includes(name)) throw new Error(`Unknown store: ${name}`);
    return path.join(dir, `${name}.json`);
  }

  /** Reads a store, creating it with defaults when missing. A corrupt file is set aside, never overwritten. */
  read(name) {
    const file = this.fileFor(name);
    if (!fs.existsSync(file)) return this.reset(name);
    try {
      return readJsonFile(file);
    } catch (err) {
      const aside = `${file}.corrupt-${Date.now()}`;
      fs.renameSync(file, aside);
      console.error(`Could not parse ${file}; moved to ${aside}`, err);
      return this.reset(name);
    }
  }

  write(name, data) {
    writeFileAtomic(this.fileFor(name), data);
  }

  reset(name) {
    const fresh = defaultsFor(name);
    this.write(name, fresh);
    return fresh;
  }

  /** True when the folder holds any Fizexte content. */
  hasData(dir = this.dir) {
    return fs.existsSync(dir) && CONTENT.some((name) => fs.existsSync(this.fileFor(name, dir)));
  }

  /** The user's content, in the format used by exports and backups. */
  snapshot(dir = this.dir) {
    const snap = { app: 'fizexte', format: 1, createdAt: new Date().toISOString() };
    for (const name of CONTENT) {
      if (dir === this.dir) snap[name] = this.read(name);
      else {
        try { snap[name] = readJsonFile(this.fileFor(name, dir)); } catch { snap[name] = []; }
      }
    }
    return snap;
  }

  /**
   * Writes snapshot content. 'replace' overwrites; 'merge' only adds items whose id is new;
   * lists the file doesn't have (snapshot.absent) are left alone. Returns counts written/added.
   */
  apply(snapshot, mode) {
    const counts = {};
    for (const name of CONTENT) {
      const incoming = snapshot[name];
      if (snapshot.absent?.includes(name)) {
        counts[name] = 0;
        continue;
      }
      if (mode === 'replace') {
        this.write(name, incoming);
        counts[name] = incoming.length;
      } else {
        const current = this.read(name);
        const known = new Set(current.map((item) => item.id));
        const added = incoming.filter((item) => !known.has(item.id));
        this.write(name, [...current, ...added]);
        counts[name] = added.length;
      }
    }
    return counts;
  }
}

module.exports = { JsonStore };
