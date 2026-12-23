import { formatClock, formatDuration } from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { bindPlanFields, planTotalSeconds, readPlan } from '../lib/plan.js';
import { notify, chime } from '../services/alerts.js';
import { clockSeconds, growth, isCountdown, isRestOver } from '../models/FocusModel.js';
import { STATUS, totalSeconds } from '../models/SessionModel.js';
import { TaskModel } from '../models/TaskModel.js';
import { MODES } from '../models/TimerModel.js';
import {
  focusActiveView, focusIdleView, fullscreenView, noTimersView, sessionSummary, updateLiveSession,
} from '../views/FocusView.js';
import { planLabel, restLabel } from '../views/components/plan.js';
import { finishRoundForm, planForm } from '../views/forms.js';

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
      finishEarly: () => this.#confirmFinishEarly(),
      giveUp: () => modal.confirm({
        title: t('focus.confirmGiveUpTitle'),
        message: t(this.focus.active.series ? 'focus.confirmGiveUpSeriesText' : 'focus.confirmGiveUpText'),
        confirmLabel: t('focus.confirmGiveUpButton'),
        onConfirm: this.#ifStillCurrent(() => this.#end(STATUS.abandoned)),
      }),
      skipRest: () => this.focus.skipRest(),
      endSeries: () => modal.confirm({
        title: t('focus.confirmEndSeriesTitle'),
        message: t('focus.confirmEndSeriesText'),
        confirmLabel: t('focus.endSeries'),
        onConfirm: this.#ifStillCurrent(async () => {
          const last = await this.focus.endSeries();
          if (last) this.#showSummary(last);
        }),
      }),
      editPlan: () => this.#editPlan(),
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
    const { series, resting = false } = session;
    return {
      name: resting ? t('focus.restTitle') : session.timerName,
      resting,
      restOver: isRestOver(session),
      series: series && { rounds: series.rounds, round: series.round + (resting ? 1 : 0), done: series.round - (resting ? 0 : 1), current: resting ? 0 : series.round },
      chips: this.types.chips(session.typeIds, session.typeNames),
      color: this.types.firstColor(session.typeIds),
      growth: growth(session),
      treeGrowth: this.#treeGrowth(session),
      clock: formatClock(clockSeconds(session)),
      isCountdown: isCountdown(session),
      plannedSec: session.plannedSec,
      paused: Boolean(session.pausedAt),
      tasks: session.tasks,
      showTasks: this.focus.showFullscreenTasks,
    };
  }

  /** During a rest the tree just grown stays in view. */
  #treeGrowth(session) {
    return session.resting ? 1 : growth(session);
  }

  #planDescription(plan) {
    if (plan.rounds <= 1) return t('focus.countdownDescription', { minutes: plan.minutes });
    return t('focus.seriesDescription', { plan: planLabel(plan), rest: restLabel(plan), total: formatDuration(planTotalSeconds(plan)) });
  }

  #idleViewModel() {
    const selected = this.focus.selectedTimer();
    const typeIds = this.focus.draftTypeIds();
    const countdown = selected.mode === MODES.countdown;
    const plan = this.focus.draftPlan();
    return {
      timer: {
        name: selected.name,
        isCountdown: countdown,
        seconds: countdown ? plan.minutes * 60 : 0,
        description: countdown ? this.#planDescription(plan) : t('focus.stopwatchDescription'),
      },
      chips: this.types.chips(typeIds),
      color: this.types.firstColor(typeIds),
      todaySeconds: totalSeconds(this.sessions.onDay(new Date())),
      timers: this.timers.all.map((timer) => ({
        id: timer.id,
        name: timer.name,
        color: this.types.firstColor(timer.typeIds),
        detail: timer.mode === MODES.countdown ? planLabel(timer) : t('focus.stopwatch'),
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
      (session.resting ? this.#endRest() : this.#end(STATUS.completed)).catch((err) => this.app.showError(err));
      return;
    }
    const clock = formatClock(clockSeconds(session));
    this.app.nav.setClock(clock, session.resting);
    if (this.fullscreen || this.app.page === 'focus') {
      updateLiveSession(this.app.root, { clock, growth: growth(session), treeGrowth: this.#treeGrowth(session), color: this.types.firstColor(session.typeIds) });
    }
  }

  /* ───────── session end ───────── */
  async #end(status, options) {
    const record = await this.focus.finish(status, options);
    if (!record) return;
    if (this.focus.active) this.#announceNext(record); // the series goes on
    else this.#showSummary(record);
  }

  async #endRest() {
    await this.focus.endRest();
    this.#announceNext(null);
  }

  /** Notifies about the step a series just moved to: a rest, the next session, or a rest that waits for the user. */
  #announceNext(finished) {
    const { resting, series } = this.focus.active;
    const next = { round: series.round + (resting ? 1 : 0), rounds: series.rounds };
    let body = t('focus.notifyRoundStarts', next);
    if (isRestOver(this.focus.active)) body = t('focus.notifyRoundWaits', next);
    else if (resting) body = t('focus.notifyRest', { duration: formatDuration(series.restSec) });
    const title = finished
      ? t('focus.notifyRoundTitle', { timer: finished.timerName, round: finished.series.round, rounds: finished.series.rounds })
      : t('focus.restOver');
    notify(title, body);
    chime();
  }

  /** A dialog's action, skipped when the session it was opened for has ended meanwhile. */
  #ifStillCurrent(action) {
    const { id } = this.focus.active;
    return (data) => (this.focus.active?.id === id ? action(data) : null);
  }

  #confirmFinishEarly() {
    const { series } = this.focus.active;
    const inSeries = Boolean(series) && series.round < series.rounds;
    this.app.modal.open({
      title: t('focus.confirmFinishTitle'),
      body: inSeries ? finishRoundForm() : `<p>${t('focus.confirmFinishText')}</p>`,
      submitLabel: t('focus.confirmFinishButton'),
      danger: true,
      onSubmit: this.#ifStillCurrent((data) => this.#end(STATUS.completed, { early: true, endSeries: data.get('next') === 'end' })),
    });
  }

  #editPlan() {
    const form = this.app.modal.open({
      title: t('focus.draftPlanTitle'),
      body: planForm(this.focus.draftPlan()),
      onSubmit: (data) => this.focus.setDraftPlan(readPlan(data)),
    });
    bindPlanFields(form);
  }

  /** Summary of a finished session, or of its whole series. */
  #showSummary(record) {
    const completed = record.status === STATUS.completed;
    const { series } = record;
    const sessions = series ? this.sessions.inSeries(series.id) : [record];
    const seconds = totalSeconds(sessions);
    const tasks = sessions.flatMap((s) => s.tasks);
    const roundsCompleted = sessions.filter((s) => s.status === STATUS.completed).length;
    let title = completed ? 'focus.summaryComplete' : 'focus.summaryWithered';
    if (series && completed) title = series.round === series.rounds ? 'focus.summarySeriesComplete' : 'focus.summarySeriesEnded';
    if (completed) {
      const types = record.typeIds.map((id, i) => this.types.label(id, record.typeNames[i])).join(', ');
      notify(t('focus.notifyTitle', { timer: record.timerName }), t(series ? 'focus.notifySeriesBody' : 'focus.notifyBody', { duration: formatDuration(seconds), types }));
      chime();
    }
    const scope = TaskModel.sessionScope(record.id);
    const carryCount = this.app.models.tasks.carryable(scope).length;
    this.app.modal.open({
      title: t(title),
      body: sessionSummary({
        timerName: record.timerName,
        chips: this.types.chips(record.typeIds, record.typeNames),
        color: this.types.firstColor(record.typeIds),
        completed,
        trees: sessions.map((s) => ({ withered: s.status === STATUS.abandoned })),
        rounds: series?.rounds ?? 0,
        roundsCompleted,
        seconds,
        tasksDone: tasks.filter((task) => task.done).length,
        tasksTotal: tasks.length,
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

  /** Full-screen shortcuts: Space pause/resume (or start after a rest), T tasks, Esc exit (not while typing). */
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
