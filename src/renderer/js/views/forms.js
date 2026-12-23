// Bodies of the dialogs opened by the controllers.
import { esc } from '../lib/dom.js';
import { formatLongDay } from '../lib/format.js';
import { andList, countOf, t } from '../lib/i18n.js';
import { planFields } from './components/plan.js';
import { typeChecklist } from './components/typeInputs.js';

const radios = (name, options) => options.map(([value, label], i) =>
  `<label class="radio"><input type="radio" name="${name}" value="${value}" ${i ? '' : 'checked'}> ${label}</label>`).join('');

export const timerForm = ({ timer, tree }) => `
  <label>${t('timers.form.name')}<input name="name" required maxlength="60" value="${esc(timer?.name || '')}" placeholder="${t('timers.form.namePlaceholder')}"></label>
  <div class="field"><span class="field-label">${t('timers.form.types')}</span>${typeChecklist(tree, timer?.typeIds || [])}</div>
  <label>${t('timers.form.mode')}<select name="mode">
    <option value="countdown" ${timer?.mode !== 'stopwatch' ? 'selected' : ''}>${t('timers.form.countdown')}</option>
    <option value="stopwatch" ${timer?.mode === 'stopwatch' ? 'selected' : ''}>${t('timers.form.stopwatch')}</option>
  </select></label>
  ${planFields(timer)}`;

/** Plan of the next session only. */
export const planForm = (plan) => `<p class="muted tiny">${t('focus.draftPlanNote')}</p>${planFields(plan)}`;

/** "Finish early" inside a series: go on with it or end it. */
export const finishRoundForm = () => `<p>${t('focus.confirmFinishText')}</p>
  ${radios('next', [['continue', t('focus.finishContinue')], ['end', t('focus.finishEndSeries')]])}`;

export const taskForm = (task) => `<label>${t('taskList.form.text')}<input name="text" required maxlength="200" value="${esc(task.text)}"></label>`;

/** Search box over a checklist of task-list entries. Submits as `taskIds`; TaskController filters the rows. */
export const taskPicker = (tasks) => `
  <label>${t('tasks.pickSearch')}<input name="query" type="search" autocomplete="off"></label>
  <div class="pick-list scroll-area">
    ${tasks.map((task) => `<label><input type="checkbox" name="taskIds" value="${task.id}"> <span>${esc(task.text)}</span></label>`).join('')}
    <p class="pick-none muted" hidden>${t('taskList.noMatch')}</p>
  </div>`;

export const typeForm = ({ type, parents, parentId, color, lockParent, isSubtype }) => `
  <label>${t('types.form.name')}<input name="name" required maxlength="40" value="${esc(type?.name || '')}" placeholder="${t(isSubtype ? 'types.form.subtypePlaceholder' : 'types.form.typePlaceholder')}"></label>
  <label>${t('types.form.parent')}<select name="parentId" ${lockParent ? 'disabled' : ''}>
    <option value="">${t('types.form.parentNone')}</option>
    ${parents.map((p) => `<option value="${p.id}" ${parentId === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
  </select>${lockParent ? `<span class="muted tiny">${t('types.form.parentLocked')}</span>` : ''}</label>
  <label>${t('types.form.color')}<input name="color" type="color" value="${color}"></label>`;

export const typePicker = ({ tree, selected, note = '' }) =>
  `${note ? `<p class="muted tiny">${note}</p>` : ''}${typeChecklist(tree, selected)}`;

export const folderSwitchForm = ({ dir, hasData }) => `<p class="path">${esc(dir)}</p>
  <p>${t(hasData ? 'options.folder.hasData' : 'options.folder.noData')}</p>
  ${radios('mode', hasData
    ? [['use', t('options.folder.useExisting')], ['copy', t('options.folder.replaceExisting')]]
    : [['copy', t('options.folder.copyCurrent')], ['use', t('options.folder.startFresh')]])}`;

/** "12 sessions, 3 types, 4 timers and 5 tasks", with the numbers in bold. */
export const contentCounts = (counts, bold = false) => {
  const part = (kind) => {
    const text = countOf(kind, counts[kind]);
    return bold ? text.replace(String(counts[kind]), `<b>${counts[kind]}</b>`) : text;
  };
  return andList(part('sessions'), part('types'), part('timers'), part('tasks'));
};

export const importForm = ({ file, counts, createdAt }) => `<p class="path">${esc(file)}</p>
  <p>${createdAt
    ? t('options.import.containsSaved', { what: contentCounts(counts, true), date: formatLongDay(new Date(createdAt)) })
    : t('options.import.contains', { what: contentCounts(counts, true) })}</p>
  ${radios('mode', [['merge', t('options.import.merge')], ['replace', t('options.import.replace')]])}
  <p class="muted tiny">${t('options.import.backupFirst')}</p>`;

export const messageWithPath = ({ path, message }) => `<p class="path">${esc(path)}</p><p>${esc(message)}</p>`;
