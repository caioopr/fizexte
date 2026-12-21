import { esc } from '../lib/dom.js';
import { availableLanguages, currentLanguage, t } from '../lib/i18n.js';
import { api } from '../services/api.js';
import { toast } from '../views/widgets/toast.js';
import { optionsLoadingView, optionsView } from '../views/OptionsView.js';
import {
  contentCounts, folderSwitchForm, importForm, messageWithPath,
} from '../views/forms.js';

/** The Options page: language, data folder, export, backups and import (file work is done by the main process). */
export class OptionsController {
  info = null; // { config, backups }, loaded from the main process

  constructor(app) {
    this.app = app;
    const { modal } = app;

    this.actions = {
      openFolder: () => api.folder.open(),
      chooseFolder: async () => {
        const dir = await api.folder.choose();
        if (dir) await this.#switchFolder(dir);
      },
      useDefaultFolder: () => this.#switchFolder(this.info.config.defaultDir),
      export: async (el) => {
        const file = await api.exports.save(el.dataset.id);
        if (file) toast(t('options.export.done', { file }), { label: t('options.export.show'), onClick: () => api.shell.showItem(file) });
      },
      backupNow: async () => {
        await api.backups.create();
        toast(t('options.backups.created'));
        await this.#load();
      },
      openBackups: () => api.backups.openFolder(),
      restore: (el) => modal.confirm({
        title: t('options.backups.restoreTitle'),
        message: t('options.backups.restoreText', { name: `<b>${esc(el.dataset.id)}</b>` }),
        confirmLabel: t('options.backups.restore'),
        onConfirm: async () => {
          await api.backups.restore(el.dataset.id);
          app.reloadWith(t('options.backups.restored'));
        },
      }),
      removeBackup: (el) => modal.confirm({
        title: t('options.backups.deleteTitle'),
        message: t('options.backups.deleteText', { name: `<b>${esc(el.dataset.id)}</b>` }),
        onConfirm: async () => {
          await api.backups.remove(el.dataset.id);
          await this.#load();
        },
      }),
      import: () => this.#import(),
    };

    this.changes = {
      language: (el) => app.changeLanguage(el.value),
      autoBackup: async (el) => {
        await api.config.setAutoBackup(el.checked);
        await this.#load();
      },
    };
  }

  onEnter() {
    this.info = null; // always show fresh folder info and backups
  }

  render() {
    if (!this.info) {
      this.#load().catch((err) => this.app.showError(err));
      return optionsLoadingView();
    }
    return optionsView({ ...this.info, language: { language: currentLanguage(), languages: availableLanguages() } });
  }

  async #load() {
    this.info = { config: await api.config.get(), backups: await api.backups.list() };
    if (this.app.page === 'options') this.app.render();
  }

  async #switchFolder(dir) {
    const { modal } = this.app;
    if (this.app.models.focus.active) {
      return modal.alert(t('options.folder.sessionRunningTitle'), `<p>${t('options.folder.sessionRunningText')}</p>`);
    }
    const target = await api.folder.inspect(dir);
    if (target.same) return toast(t('options.folder.alreadyCurrent'));
    return modal.open({
      title: t('options.folder.switchTitle'),
      body: folderSwitchForm(target),
      submitLabel: t('options.folder.switchButton'),
      onSubmit: async (data) => {
        await api.folder.switchTo(dir, data.get('mode'));
        this.app.reloadWith(t('options.folder.changed'));
      },
    });
  }

  async #import() {
    const { modal } = this.app;
    const preview = await api.imports.pick();
    if (!preview) return null;
    if (preview.error) return modal.alert(t('options.import.cantImport'), messageWithPath({ path: preview.file, message: preview.error }));
    return modal.open({
      title: t('options.import.dialogTitle'),
      body: importForm(preview),
      submitLabel: t('options.import.submit'),
      onSubmit: async (data) => {
        const mode = data.get('mode');
        const { counts } = await api.imports.apply(preview.file, mode);
        const what = contentCounts(counts);
        this.app.reloadWith(t(mode === 'replace' ? 'options.import.replaced' : 'options.import.added', { what }));
      },
    });
  }
}
