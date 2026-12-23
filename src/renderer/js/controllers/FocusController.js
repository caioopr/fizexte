import { formatClock, formatDuration } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { notify, chime } from '../services/alerts.js';
import { clockSeconds, growth, isCountdown } from '../models/FocusModel.js';
import { STATUS, totalSeconds } from '../models/SessionModel.js';
import { TaskModel } from '../models/TaskModel.js';
import { MODES } from '../models/TimerModel.js';
import {
  focusActiveView, focusIdleView, fullscreenView, noTimersView, sessionSummary, updateLiveSession,
} from '../views/FocusView.js';

/** The Focus page: choosing a timer, running a session, the full-screen timer and the session summary. */
export class FocusController {
  fullscreen = false;

  constructor(app) {
    this.app = app;
    this.focus = app.models.focus;
    this.types = app.models.types;
    this.timers = app.models.timers;
    this.sessions = app.models.sessions;

    const { modal } = app;
    this.actions = {
      select: (el) => this.focus.selectTimer(el.dataset.id),
      start: () => this.focus.start(),
      pause: () => this.focus.togglePause(),
      stop: () => this.#end(STATUS.completed),
      finishEarly: () => modal.confirm({
        title: t('focus.confirmFinishTitle'),
        message: t('focus.confirmFinishText'),
        confirmLabel: t('focus.confirmFinishButton'),
        onConfirm: () => this.#end(STATUS.completed, { early: true }),
      }),
      giveUp: () => modal.confirm({
        title: t('focus.confirmGiveUpTitle'),
        message: t('focus.confirmGiveUpText'),
        confirmLabel: t('focus.confirmGiveUpButton'),
        onConfirm: () => this.#end(STATUS.abandoned),
      }),
      discard: () => modal.confirm({
        title: t('focus.confirmDiscardTitle'),
        message: t('focus.confirmDiscardText'),
        confirmLabel: t('focus.confirmDiscardButton'),
        onConfirm: () => this.focus.discard(),
      }),
      editTypes: (el) => this.#editTypes(el.dataset.scope),
      enterFullscreen: () => this.enterFullscreen(),
      exitFullscreen: () => this.exitFullscreen(),
      toggleTasks: () => this.focus.toggleFullscreenTasks(),
    };
  }

  /* ───────── rendering ───────── */
  render() {
    if (this.focus.active) return focusActiveView(this.#activeViewModel());
    if (!this.timers.all.length) return noTimersView();
    return focusIdleView(this.#idleViewModel());
  }

  renderFullscreen() {
    return fullscreenView(this.#activeViewModel());
  }

  #activeViewModel() {
    const session = this.focus.active;
    return {
      name: session.timerName,
      chips: this.types.chips(session.typeIds, session.typeNames),
      color: this.types.firstColor(session.typeIds),
      growth: growth(session),
      clock: formatClock(clockSeconds(session)),
      isCountdown: isCountdown(session),
      plannedSec: session.plannedSec,
      paused: Boolean(session.pausedAt),
      tasks: session.tasks,
      showTasks: this.focus.showFullscreenTasks,
    };
  }

  #idleViewModel() {
    const selected = this.focus.selectedTimer();
    const typeIds = this.focus.draftTypeIds();
    const countdown = selected.mode === MODES.countdown;
    return {
      timer: {
        name: selected.name,
        seconds: countdown ? selected.minutes * 60 : 0,
        description: countdown ? t('focus.countdownDescription', { minutes: selected.minutes }) : t('focus.stopwatchDescription'),
      },
      chips: this.types.chips(typeIds),
      color: this.types.firstColor(typeIds),
      todaySeconds: totalSeconds(this.sessions.onDay(new Date())),
      timers: this.timers.all.map((timer) => ({
        id: timer.id,
        name: timer.name,
        color: this.types.firstColor(timer.typeIds),
        detail: timer.mode === MODES.countdown ? t('focus.minutesShort', { minutes: timer.minutes }) : t('focus.stopwatch'),
        typesLine: timer.typeIds.map((id) => this.types.label(id)).join(', ') || t('focus.noType'),
        selected: timer.id === selected.id,
      })),
      tasks: this.focus.draftTasks,
    };
  }

  /* ───────── timer tick ───────── */
  tick() {
    const session = this.focus.active;
    if (!session) {
      this.app.nav.setClock('');
      return;
    }
    if (this.focus.isDue()) {
      this.#end(STATUS.completed).catch((err) => this.app.showError(err));
      return;
    }
    const clock = formatClock(clockSeconds(session));
    this.app.nav.setClock(clock);
    if (this.fullscreen || this.app.page === 'focus') {
      updateLiveSession(this.app.root, { clock, growth: growth(session), color: this.types.firstColor(session.typeIds) });
    }
  }

  /* ───────── session end ───────── */
  async #end(status, options) {
    const record = await this.focus.finish(status, options);
    if (record) this.#showSummary(record);
  }

  #showSummary(record) {
    const completed = record.status === STATUS.completed;
    if (completed) {
      const types = record.typeIds.map((id, i) => this.types.label(id, record.typeNames[i])).join(', ');
      notify(t('focus.notifyTitle', { timer: record.timerName }), t('focus.notifyBody', { duration: formatDuration(record.durationSec), types }));
      chime();
    }
    const scope = TaskModel.sessionScope(record.id);
    const carryCount = this.app.models.tasks.carryable(scope).length;
    this.app.modal.open({
      title: t(completed ? 'focus.summaryComplete' : 'focus.summaryWithered'),
      body: sessionSummary({
        timerName: record.timerName,
        chips: this.types.chips(record.typeIds, record.typeNames),
        color: this.types.firstColor(record.typeIds),
        completed,
        seconds: record.durationSec,
        tasksDone: record.tasks.filter((task) => task.done).length,
        tasksTotal: record.tasks.length,
      }),
      cancelLabel: t('common.close'),
      submitLabel: t('tasks.carry', { count: carryCount }),
      onSubmit: carryCount ? () => this.app.controllers.tasks.carryOver(scope) : null,
    });
  }

  #editTypes(scope) {
    if (scope === 'draft') {
      return this.app.pickTypes({
        title: t('focus.draftTypesTitle'),
        note: t('focus.draftTypesNote'),
        selected: this.focus.draftTypeIds(),
        onSave: (ids) => this.focus.setDraftTypes(ids),
      });
    }
    return this.app.pickTypes({
      title: t('focus.sessionTypesTitle'),
      selected: this.focus.active.typeIds,
      onSave: (ids) => this.focus.setActiveTypes(ids),
    });
  }

  /* ───────── full screen ───────── */
  async enterFullscreen() {
    if (!this.focus.active) return;
    this.fullscreen = true;
    this.app.render();
    try {
      await document.documentElement.requestFullscreen();
    } catch {
      // still shown as a full-window view
    }
  }

  exitFullscreen() {
    this.#leaveFullscreen();
    this.app.render();
  }

  /** Called on every render: full screen ends with the session. */
  syncFullscreen() {
    if (this.fullscreen && !this.focus.active) this.#leaveFullscreen();
  }

  onFullscreenChange() {
    if (!document.fullscreenElement && this.fullscreen) this.exitFullscreen();
  }

  /** Full-screen shortcuts: Space pause/resume, T tasks, Esc exit (not while typing). */
  onKeyDown(e) {
    if (!this.fullscreen || e.target.closest?.('input, textarea, select')) return;
    const run = (promise) => promise.catch((err) => this.app.showError(err));
    if (e.key === ' ') {
      e.preventDefault();
      run(this.focus.togglePause());
    } else if (e.key === 't' || e.key === 'T') {
      if (this.focus.active?.tasks.length) run(this.focus.toggleFullscreenTasks());
    } else if (e.key === 'Escape') {
      this.exitFullscreen();
    }
  }

  #leaveFullscreen() {
    this.fullscreen = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
}
