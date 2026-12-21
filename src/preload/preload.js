'use strict';
// The only bridge between the page and the main process: exposed as window.fizexte.
const { contextBridge, ipcRenderer } = require('electron');

const call = (channel) => (...args) => ipcRenderer.invoke(channel, ...args);

contextBridge.exposeInMainWorld('fizexte', {
  store: { read: call('store:read'), write: call('store:write') },
  config: { get: call('config:get'), setAutoBackup: call('config:setAutoBackup') },
  i18n: { get: call('i18n:get'), set: call('i18n:set') },
  folder: {
    current: call('folder:current'),
    open: call('folder:open'),
    choose: call('folder:choose'),
    inspect: call('folder:inspect'),
    switchTo: call('folder:switch'),
  },
  exports: { save: call('export:save') },
  backups: {
    create: call('backup:create'),
    list: call('backup:list'),
    remove: call('backup:remove'),
    restore: call('backup:restore'),
    openFolder: call('backup:openFolder'),
  },
  imports: { pick: call('import:pick'), apply: call('import:apply') },
  shell: { showItem: call('shell:showItem') },
});
