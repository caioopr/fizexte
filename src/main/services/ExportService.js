'use strict';
const fs = require('fs');
const { toCsv } = require('../exporters/csv');
const { toXlsx } = require('../exporters/xlsx');
const { t } = require('../i18n');

const FORMATS = {
  json: { render: (snapshot) => JSON.stringify(snapshot, null, 2) },
  csv: { render: toCsv },
  xlsx: { render: toXlsx },
};

/** Writes the current content to a file as JSON, CSV or XLSX. */
class ExportService {
  constructor(store) {
    this.store = store;
  }

  static format(name) {
    const format = FORMATS[name];
    if (!format) throw new Error(t('main.errors.unknownFormat', { name }));
    return { ...format, label: t(`main.formats.${name}`) };
  }

  write(formatName, file) {
    const { render } = ExportService.format(formatName);
    fs.writeFileSync(file, render(this.store.snapshot()));
    return file;
  }
}

module.exports = { ExportService };
