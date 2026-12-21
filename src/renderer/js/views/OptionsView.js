import { esc, list } from '../lib/dom.js';
import { formatDateTime, formatSize } from '../lib/format.js';
import { t } from '../lib/i18n.js';

const EXPORT_FORMATS = ['json', 'csv', 'xlsx'];
const exportTitle = (format) => (format === 'xlsx' ? t('options.export.xlsxTitle') : format.toUpperCase());

const languageSection = ({ language, languages }) => `<section class="card">
    <h3>${t('options.language.title')}</h3>
    <label class="field-inline">${t('options.language.label')}
      <select data-change="options.language">
        ${languages.map((l) => `<option value="${l.code}" ${l.code === language ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}
      </select>
    </label>
    <p class="muted tiny">${t('options.language.note')}</p>
  </section>`;

const folderSection = (c) => `<section class="card">
    <h3>${t('options.folder.title')}</h3>
    <p class="path">${esc(c.dataDir)}</p>
    ${c.envOverride ? `<p class="muted tiny">${t('options.folder.envOverride')}</p>` : ''}
    <div class="row">
      <button data-action="options.chooseFolder" ${c.envOverride ? 'disabled' : ''}>${t('options.folder.change')}</button>
      ${c.dataDir !== c.defaultDir && !c.envOverride ? `<button data-action="options.useDefaultFolder">${t('options.folder.useDefault')}</button>` : ''}
      <button data-action="options.openFolder">${t('options.folder.open')}</button>
    </div>
    <p class="muted tiny">${t('options.folder.note')}</p>
  </section>`;

const exportSection = () => `<section class="card">
    <h3>${t('options.export.title')}</h3>
    <div class="export-grid">${EXPORT_FORMATS.map((format) =>
      `<button data-action="options.export" data-id="${format}"><b>${exportTitle(format)}</b><small>${t(`options.export.${format}`)}</small></button>`).join('')}</div>
  </section>`;

const backupKind = (kind) => (['manual', 'auto', 'preimport', 'prerestore', 'prereplace'].includes(kind) ? t(`options.backups.kinds.${kind}`) : esc(kind));

const backupRow = (b) => `<tr>
    <td>${formatDateTime(new Date(b.mtime))}</td><td>${backupKind(b.kind)}</td>
    <td>${b.sessions ?? '?'}</td><td>${formatSize(b.size)}</td>
    <td class="actions">
      <button data-action="options.restore" data-id="${esc(b.name)}">${t('options.backups.restore')}</button>
      <button class="danger-ghost" data-action="options.removeBackup" data-id="${esc(b.name)}">${t('common.delete')}</button>
    </td>
  </tr>`;

const BACKUP_COLUMNS = ['date', 'kind', 'sessions', 'size'];

const backupSection = (c, backups) => `<section class="card">
    <h3>${t('options.backups.title')}</h3>
    <div class="row">
      <button class="primary" data-action="options.backupNow">${t('options.backups.now')}</button>
      <button data-action="options.openBackups">${t('options.backups.openFolder')}</button>
      <label class="check"><input type="checkbox" data-change="options.autoBackup" ${c.autoBackup ? 'checked' : ''}> ${t('options.backups.auto')}</label>
    </div>
    <p class="muted tiny">${t('options.backups.note')}</p>
    ${backups.length ? `<div class="table-scroll tall" data-scroll="backups"><table class="table">
      <thead><tr>${BACKUP_COLUMNS.map((key) => `<th>${t(`options.backups.columns.${key}`)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${list(backups, backupRow)}</tbody>
    </table></div>` : `<p class="muted">${t('options.backups.empty')}</p>`}
  </section>`;

const importSection = () => `<section class="card">
    <h3>${t('options.import.title')}</h3>
    <p class="muted">${t('options.import.text')}</p>
    <button data-action="options.import">${t('options.import.button')}</button>
  </section>`;

export const optionsLoadingView = () => `<p class="muted">${t('common.loading')}</p>`;

export const optionsView = ({ config, backups, language }) => `<div class="page-head"><h1>${t('options.title')}</h1></div>
  ${languageSection(language)}${folderSection(config)}${exportSection()}${backupSection(config, backups)}${importSection()}`;
