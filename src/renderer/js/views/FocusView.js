import { esc, list } from '../lib/dom.js';
import { formatClock, formatDuration } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { chips } from './components/chips.js';
import { taskPanel } from './components/taskPanel.js';
import { tree, treeSvg } from './components/tree.js';

/* ───────── shared pieces ───────── */
const progressBar = ({ growth, color }, extraClass = '') =>
  `<div class="progress ${extraClass}"><div id="progress-fill" style="width:${growth * 100}%;--c:${color}"></div></div>`;

const caption = (s) => `${s.isCountdown ? t('focus.remainingOf', { duration: formatDuration(s.plannedSec) }) : t('focus.elapsedStopwatch')}${
  s.paused ? ` · <b class="blink">${t('focus.paused')}</b>` : ''}`;

const controls = (s) => `<button data-action="focus.pause">${t(s.paused ? 'focus.resume' : 'focus.pause')}</button>
  ${s.isCountdown
    ? `<button data-action="focus.finishEarly">${t('focus.finishEarly')}</button><button class="danger" data-action="focus.giveUp">${t('focus.giveUp')}</button>`
    : `<button class="primary" data-action="focus.stop">${t('focus.stopAndSave')}</button><button class="danger" data-action="focus.discard">${t('focus.discard')}</button>`}`;

const editTypesButton = (scope) => `<button class="mini-btn" data-action="focus.editTypes" data-scope="${scope}">${t('focus.editTypes')}</button>`;

/* ───────── pages ───────── */
export const noTimersView = () => `<div class="empty-state card">
    <h2>${t('focus.noTimersTitle')}</h2>
    <p>${t('focus.noTimersText')}</p>
    <button class="primary" data-view="timers">${t('focus.goToTimers')}</button>
  </div>`;

const timerCard = (t) => `<button class="timer-card ${t.selected ? 'selected' : ''}" data-action="focus.select" data-id="${t.id}" style="--c:${t.color}">
    <b>${esc(t.name)}</b><small>${t.detail}</small><small class="types-line">${esc(t.typesLine)}</small>
  </button>`;

/** Before a session: pick a timer, adjust its types, list tasks, start. */
export const focusIdleView = (vm) => `<div class="focus-grid">
    <section class="card focus-main">
      <h2>${esc(vm.timer.name)}</h2>
      <div class="chips center">${chips(vm.chips)}${editTypesButton('draft')}</div>
      ${tree({ growth: 0.06, color: vm.color, size: 'big' })}
      <div class="clock">${formatClock(vm.timer.seconds)}</div>
      <div class="muted">${vm.timer.description}</div>
      <div class="row center"><button class="primary big-btn" data-action="focus.start">${t('focus.plantAndStart')}</button></div>
      <div class="muted tiny">${t('focus.todaySoFar', { duration: formatDuration(vm.todaySeconds) })}</div>
    </section>
    <div class="col">
      <section class="card"><h3>${t('focus.chooseTimer')}</h3><div class="timer-picker scroll-area" data-scroll="timer-picker">${list(vm.timers, timerCard)}</div></section>
      <section class="card">${taskPanel({ tasks: vm.tasks, scope: 'draft', title: t('focus.tasksForSession') })}</section>
    </div>
  </div>`;

/** While a session runs. */
export const focusActiveView = (s) => `<div class="focus-grid">
    <section class="card focus-main">
      <button class="fs-btn mini-btn" data-action="focus.enterFullscreen" title="${t('focus.fullscreenHint')}">${t('focus.fullscreen')}</button>
      <h2>${esc(s.name)}</h2>
      <div class="chips center">${chips(s.chips)}${editTypesButton('active')}</div>
      ${tree({ growth: s.growth, color: s.color, size: 'big', id: 'tree' })}
      <div id="clock" class="clock">${s.clock}</div>
      ${progressBar(s)}
      <div class="muted">${caption(s)}</div>
      <div class="row center">${controls(s)}</div>
    </section>
    <section class="card">${taskPanel({ tasks: s.tasks, scope: 'active' })}</section>
  </div>`;

/** Full-screen timer, with an optional task panel. */
export function fullscreenView(s) {
  const done = s.tasks.filter((t) => t.done).length;
  const hasTasks = s.tasks.length > 0;
  const showTasks = hasTasks && s.showTasks;
  return `<div class="fs ${showTasks ? 'with-tasks' : ''}">
    <div class="fs-main">
      <div class="fs-title">${esc(s.name)}</div>
      <div class="chips center">${chips(s.chips)}</div>
      ${tree({ growth: s.growth, color: s.color, size: 'huge', id: 'tree' })}
      <div id="clock" class="clock huge">${s.clock}</div>
      ${progressBar(s, 'wide')}
      <div class="muted">${caption(s)}</div>
      <div class="row center">
        ${controls(s)}
        ${hasTasks ? `<button data-action="focus.toggleTasks">${t(showTasks ? 'focus.hideTasks' : 'focus.showTasks', { done, total: s.tasks.length })}</button>` : ''}
        <button data-action="focus.exitFullscreen">${t('focus.exitFullscreen')}</button>
      </div>
      <div class="muted tiny">${[t('focus.keyPause'), hasTasks ? t('focus.keyTasks') : '', t('focus.keyExit')].filter(Boolean).join(' · ')}</div>
    </div>
    ${showTasks ? `<aside class="card fs-tasks">${taskPanel({ tasks: s.tasks, scope: 'active' })}</aside>` : ''}
  </div>`;
}

/** Per-tick update of the clock, progress bar and tree, without re-rendering the page. */
export function updateLiveSession(root, { clock, growth, color }) {
  const clockEl = root.querySelector('#clock');
  if (clockEl) clockEl.textContent = clock;
  const fill = root.querySelector('#progress-fill');
  if (fill) fill.style.width = `${growth * 100}%`;
  const treeEl = root.querySelector('#tree');
  const step = String(Math.floor(growth * 100));
  if (treeEl && treeEl.dataset.step !== step) {
    treeEl.dataset.step = step;
    treeEl.innerHTML = treeSvg(growth, color);
  }
}

/** Shown when a session ends. */
export const sessionSummary = (r) => `<div class="summary">
    ${tree({ growth: 1, color: r.color, withered: !r.completed, size: 'small' })}
    <p><b>${esc(r.timerName)}</b></p>
    <div class="chips center">${chips(r.chips)}</div>
    <p class="big-num">${formatDuration(r.seconds)}</p>
    <p class="muted">${r.tasksTotal ? t('focus.summaryTasks', { done: r.tasksDone, total: r.tasksTotal }) : t('focus.summaryNoTasks')}</p>
    ${r.completed ? '' : `<p class="muted">${t('focus.summaryWitheredNote')}</p>`}
  </div>`;
