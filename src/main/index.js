'use strict';
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow } = require('electron');
const { Config } = require('./Config');
const { JsonStore } = require('./storage/JsonStore');
const { BackupService } = require('./services/BackupService');
const { ImportService } = require('./services/ImportService');
const { DataFolderService } = require('./services/DataFolderService');
const { ExportService } = require('./services/ExportService');
const { registerIpc } = require('./ipc/registerIpc');
const i18n = require('./i18n');

const RENDERER = path.join(__dirname, '..', 'renderer', 'index.html');
const PRELOAD = path.join(__dirname, '..', 'preload', 'preload.js');
const ICON = path.join(__dirname, '..', 'assets', 'icon.png');

/** Fizexte used to be called Grove: on first run, carry over its settings and data (the old folder is left as is). */
function adoptLegacyUserData() {
  const current = app.getPath('userData');
  const legacy = path.join(app.getPath('appData'), 'Grove');
  const alreadySetUp = ['config.json', 'data'].some((name) => fs.existsSync(path.join(current, name)));
  if (alreadySetUp || !fs.existsSync(legacy)) return;
  fs.mkdirSync(current, { recursive: true });
  for (const name of ['config.json', 'data']) {
    const source = path.join(legacy, name);
    if (fs.existsSync(source)) fs.cpSync(source, path.join(current, name), { recursive: true });
  }
}

function createServices() {
  const config = new Config({ userDataDir: app.getPath('userData'), envDataDir: process.env.FIZEXTE_DATA_DIR }).load();
  i18n.setLanguage(config.language || i18n.matchLanguage(app.getLocale())); // first run: follow the system language
  const store = new JsonStore(config);
  const backups = new BackupService(store, config);
  return {
    config,
    store,
    backups,
    imports: new ImportService(store, backups),
    folders: new DataFolderService(store, config, backups),
    exporter: new ExportService(store),
  };
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 780,
    minWidth: 420,
    minHeight: 480,
    title: 'Fizexte',
    icon: ICON, // window and taskbar icon on Linux and Windows (macOS takes the bundle's)
    backgroundColor: '#e6dfc8',
    autoHideMenuBar: true,
    // no background throttling: a series must move on in time even when the window is minimised
    webPreferences: { preload: PRELOAD, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.loadFile(RENDERER);
}

app.whenReady().then(() => {
  try {
    adoptLegacyUserData();
  } catch (err) {
    console.error('Could not copy data from the old Grove folder', err);
  }
  const services = createServices();
  fs.mkdirSync(services.store.dir, { recursive: true });
  try {
    services.backups.runDaily();
  } catch (err) {
    console.error('Automatic backup failed', err);
  }
  registerIpc(services);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
