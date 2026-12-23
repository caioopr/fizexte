import { esc, list } from '../lib/dom.js';
import { formatDuration } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { chips } from './components/chips.js';
import { pager } from './components/pager.js';

const COLUMNS = ['name', 'types', 'mode', 'duration', 'sessions', 'total'];

const row = (timer) => `<tr>
    <td><b>${esc(timer.name)}</b></td>
    <td><div class="chips">${chips(timer.chips)}</div></td>
    <td data-label="${t('timers.columns.mode')}">${timer.modeLabel}</td>
    <td class="nowrap" data-label="${t('timers.columns.duration')}">${timer.durationLabel}${timer.restLabel ? ` <small class="rest-note muted">${timer.restLabel}</small>` : ''}</td>
    <td data-label="${t('timers.columns.sessions')}">${timer.sessionCount}</td>
    <td class="nowrap" data-label="${t('timers.columns.total')}">${formatDuration(timer.seconds)}</td>
    <td class="actions">
      <button data-action="timers.edit" data-id="${timer.id}">${t('common.edit')}</button>
      <button class="danger-ghost" data-action="timers.remove" data-id="${timer.id}">${t('common.delete')}</button>
    </td>
  </tr>`;

export const timersView = ({ rows, page }) => `<div class="page-head"><h1>${t('timers.title')}</h1>
    <button class="primary" data-action="timers.create">${t('timers.new')}</button></div>
  <section class="card">
    ${rows.length ? `<div class="table-scroll"><table class="table stack">
      <thead><tr>${COLUMNS.map((key) => `<th>${t(`timers.columns.${key}`)}</th>`).join('')}<th></th></tr></thead>
      <tbody>${list(rows, row)}</tbody>
    </table></div>
    ${pager(page, 'timers.page')}` : `<p class="muted">${t('timers.empty')}</p>`}
  </section>`;
