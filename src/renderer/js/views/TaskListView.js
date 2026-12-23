import { esc, list } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { pager } from './components/pager.js';

const row = (task) => `<li class="${task.done ? 'done' : ''}">
    <label><input type="checkbox" data-action="taskList.toggle" data-id="${task.id}" ${task.done ? 'checked' : ''}>
      <span>${esc(task.text)}</span></label>
    <div class="row tight">
      ${task.done ? '' : `<button class="mini-btn" data-action="taskList.addToSession" data-id="${task.id}" ${task.added ? 'disabled' : ''}>${task.addLabel}</button>`}
      <button class="mini-btn" data-action="taskList.edit" data-id="${task.id}">${t('common.edit')}</button>
      <button class="icon" data-action="taskList.remove" data-id="${task.id}" title="${t('taskList.deleteHint')}">×</button>
    </div>
  </li>`;

export const taskListView = ({ rows, page, query, filters, openCount, emptyText }) => `<div class="page-head"><h1>${t('taskList.title')}</h1>
    <span class="muted">${t('taskList.open', { count: openCount })}</span></div>
  <section class="card">
    <form class="task-add" data-form="taskList.add">
      <input name="text" data-keep="task-list-add" placeholder="${t('taskList.placeholder')}" autocomplete="off" maxlength="200">
      <button type="submit" class="primary">${t('common.add')}</button>
    </form>
    <p class="muted tiny">${t('taskList.note')}</p>
  </section>
  <section class="card">
    <div class="toolbar">
      <input type="search" class="search" data-input="taskList.search" data-keep="task-list-search" value="${esc(query)}"
        placeholder="${t('taskList.search')}" aria-label="${t('taskList.search')}" autocomplete="off">
      <div class="pills">${filters.map((f) => `<button class="pill ${f.active ? 'active' : ''}" data-action="taskList.filter" data-id="${f.id}">${f.label}</button>`).join('')}</div>
    </div>
    <ul class="task-list full">${list(rows, row, `<li class="empty">${emptyText}</li>`)}</ul>
    ${pager(page, 'taskList.page')}
  </section>`;
