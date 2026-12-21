'use strict';
const path = require('path');
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const { ExportService } = require('../services/ExportService');
const { BACKUP_KIND } = require('../services/BackupService');
const { dateStamp } = require('../util/timestamp');
const i18n = require('../i18n');

const windowOf = (event) => BrowserWindow.fromWebContents(event.sender);

/**
 * Maps IPC channels to services. Channel names match the bridge in src/preload/preload.js.
 * Native dialogs live here, so the services stay free of UI.
 */
function registerIpc({ config, store, backups, imports, folders, exporter }) {
  const handle = (channel, fn) => ipcMain.handle(channel, (event, ...args) => fn(...args, event));

  // stores
  handle('store:read', (name) => store.read(name));
  handle('store:write', (name, data) => { store.write(name, data); return true; });

  // settings & data folder
  handle('config:get', () => config.describe());
  handle('config:setAutoBackup', (on) => { config.setAutoBackup(on); backups.runDaily(); return true; });
  handle('i18n:get', () => i18n.describe());
  handle('i18n:set', (code) => {
    i18n.setLanguage(code);
    config.setLanguage(i18n.getLanguage());
    return i18n.describe();
  });
  handle('folder:current', () => store.dir);
  handle('folder:open', () => shell.openPath(store.dir));
  handle('folder:inspect', (dir) => folders.inspect(dir));
  handle('folder:switch', (dir, mode) => folders.switchTo(dir, mode));
  handle('folder:choose', async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: i18n.t('main.dialogs.chooseFolder'),
      defaultPath: store.dir,
      properties: ['openDirectory', 'createDirectory'],
    });
    return result.canceled ? null : result.filePaths[0];
  });

  // export
  handle('export:save', async (formatName, event) => {
    const { label } = ExportService.format(formatName);
    const result = await dialog.showSaveDialog(windowOf(event), {
      title: i18n.t('main.dialogs.export', { format: label }),
      defaultPath: path.join(app.getPath('documents'), `fizexte-export-${dateStamp()}.${formatName}`),
      filters: [{ name: label, extensions: [formatName] }],
    });
    if (result.canceled || !result.filePath) return null;
    return exporter.write(formatName, result.filePath);
  });

  // backups
  handle('backup:create', () => path.basename(backups.create(BACKUP_KIND.manual)));
  handle('backup:list', () => backups.list());
  handle('backup:remove', (name) => { backups.remove(name); return true; });
  handle('backup:restore', (name) => backups.restore(name));
  handle('backup:openFolder', () => backups.openFolder(shell));

  // import
  handle('import:pick', async (event) => {
    const result = await dialog.showOpenDialog(windowOf(event), {
      title: i18n.t('main.dialogs.import'),
      properties: ['openFile'],
      filters: [{ name: i18n.t('main.dialogs.importFilter'), extensions: ['json'] }],
    });
    return result.canceled ? null : imports.preview(result.filePaths[0]);
  });
  handle('import:apply', (file, mode) => imports.apply(file, mode));

  handle('shell:showItem', (file) => shell.showItemInFolder(file));
}

module.exports = { registerIpc };
