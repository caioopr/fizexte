import { esc, list } from '../lib/dom.js';
import { formatDuration } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { chips } from './components/chips.js';
import { taskPanel } from './components/taskPanel.js';
import { tree } from './components/tree.js';

const details = (s) => `<div class="hist-tasks">
    <div class="row tight"><span class="muted">${t('history.typesLabel')}</span>${chips(s.chips)}
      <button class="mini-btn" data-action="history.editTypes" data-id="${s.id}">${t('history.editTypes')}</button></div>
    ${taskPanel({ tasks: s.tasks, scope: s.taskScope })}
    ${s.carryCount ? `<div class="row end"><button class="mini-btn" data-action="tasks.carry" data-scope="${s.taskScope}">${t('tasks.carry', { count: s.carryCount })}</button></div>` : ''}
  </div>`;

const sessionRow = (s) => `<div class="hist-item">
    ${tree({ growth: 1, color: s.color, withered: s.withered, size: 'mini' })}
    <div class="hist-info">
      <div class="row tight"><b>${esc(s.timerName)}</b>${chips(s.chips)}</div>
      <div class="muted tiny">${s.timeRange} · ${s.statusLabel} · ${s.modeLabel}${s.roundLabel ? ` · ${s.roundLabel}` : ''}</div>
    </div>
    <div class="hist-dur">${formatDuration(s.seconds)}</div>
    <button data-action="history.toggle" data-id="${s.id}">${t('history.tasksButton', { done: s.tasksDone, total: s.tasks.length })} ${s.open ? '▲' : '▼'}</button>
    <button class="icon" data-action="history.remove" data-id="${s.id}" title="${t('history.deleteHint')}">×</button>
  </div>
  ${s.open ? details(s) : ''}`;

const day = (d) => `<h3 class="day-head">${d.label} <span class="muted">${formatDuration(d.seconds)}</span></h3>
  <section class="card list">${list(d.sessions, sessionRow)}</section>`;

const loadMore = (shown, total) => {
  if (shown < total) return `<div class="load-more muted" data-load-more>${t('history.loadingMore', { shown, total })}</div>`;
  return total ? `<div class="load-more muted tiny">${t('history.allShown', { count: total })}</div>` : '';
};

export const historyView = ({ days, filter, shown, total }) => `<div class="page-head"><h1>${t('history.title')}</h1>${filter}</div>
  ${list(days, day, `<section class="card"><p class="muted">${t('history.empty')}</p></section>`)}
  ${loadMore(shown, total)}`;
