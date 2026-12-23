import { esc, list } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

const taskItem = (task, scope) => `<li class="${task.done ? 'done' : ''}">
    <label><input type="checkbox" data-action="tasks.toggle" data-scope="${scope}" data-id="${task.id}" ${task.done ? 'checked' : ''}>
      <span>${esc(task.text)}</span></label>
    <button class="icon" data-action="tasks.remove" data-scope="${scope}" data-id="${task.id}" title="${t('tasks.remove')}">×</button>
  </li>`;

/** Checklist with an add form; `scope` tells TaskController which list it edits. */
export function taskPanel({ tasks, scope, title = t('tasks.title') }) {
  const done = tasks.filter((task) => task.done).length;
  return `<div class="tasks-head"><h3>${title}</h3><span class="muted">${t('tasks.done', { done, total: tasks.length })}</span>
      <button class="mini-btn" data-action="tasks.pick" data-scope="${scope}">${t('tasks.pick')}</button></div>
    <form class="task-add" data-form="tasks.add" data-scope="${scope}">
      <input name="text" data-keep="tasks-${scope}" placeholder="${t('tasks.placeholder')}" autocomplete="off" maxlength="200">
      <button type="submit">${t('common.add')}</button>
    </form>
    <ul class="task-list scroll-area" data-scroll="tasks-${scope}" data-scroll-stick>${list(tasks, (task) => taskItem(task, scope), `<li class="empty">${t('tasks.empty')}</li>`)}</ul>`;
}
