import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { uid, clamp01 } from '../lib/util.js';
import { MODES, validatePlan } from './TimerModel.js';
import { STATUS } from './SessionModel.js';

const STOPWATCH_FULL_GROWTH_SEC = 3600;

/** A rest noticed this long after it ended (app closed, computer asleep) waits for the user instead of starting a session. */
const MAX_LATE_START_MS = 2 * 60 * 1000;

/* ───────── pure helpers on a running session ───────── */
export const isCountdown = (session) => session.mode === MODES.countdown;

export const elapsedSeconds = (session, now = Date.now()) =>
  Math.max(0, ((session.pausedAt ?? now) - session.startedAt - session.pausedMs) / 1000);

/** When a countdown runs out, given its pauses so far. */
const dueAt = (session) => session.startedAt + session.pausedMs + session.plannedSec * 1000;

/** A rest that ended while nobody was there: held at zero until the user starts the next session. */
export const isRestOver = (session) => Boolean(session.resting && session.pausedAt && elapsedSeconds(session) >= session.plannedSec);

/** 0..1 tree growth: a countdown grows until its end, a stopwatch over its first hour. */
export const growth = (session) => clamp01(isCountdown(session)
  ? elapsedSeconds(session) / session.plannedSec
  : elapsedSeconds(session) / STOPWATCH_FULL_GROWTH_SEC);

/** Seconds shown on the clock: remaining for a countdown, elapsed for a stopwatch. */
export const clockSeconds = (session) => (isCountdown(session)
  ? session.plannedSec - elapsedSeconds(session)
  : elapsedSeconds(session));

/** Growth shown for a finished session's tree (never smaller than a sapling). */
export const finishedGrowth = (session) => Math.max(0.3, clamp01(isCountdown(session) && session.plannedSec
  ? session.durationSec / session.plannedSec
  : session.durationSec / STOPWATCH_FULL_GROWTH_SEC));

/**
 * The Focus screen's data: the selected timer, the next session's draft (types and tasks),
 * and the running session, all kept in state.json so they survive restarts.
 *
 * A series is several sessions in a row with rests between them. `active.series` is
 * { id, round, rounds, workSec, restSec }. Between two rounds `active` is a rest: a countdown with `resting: true`
 * that carries the series and the open tasks along. Each round is recorded as its own session.
 */
export class FocusModel {
  constructor(db, types, timers) {
    this.db = db;
    this.types = types;
    this.timers = timers;
  }

  get state() { return this.db.state; }
  get active() { return this.state.active; }
  get draftTasks() { return this.state.draftTasks; }

  selectedTimer() {
    let timer = this.timers.byId(this.state.selectedTimerId);
    if (!timer && this.timers.all.length) {
      timer = this.timers.all[0];
      this.state.selectedTimerId = timer.id;
    }
    return timer || null;
  }

  async selectTimer(id) {
    if (this.state.draftPlan?.timerId !== id) this.state.draftPlan = null;
    this.state.selectedTimerId = id;
    this.draftTypeIds();
    await this.db.save('state');
  }

  /** Types for the next session: the selected timer's, unless changed for this session. */
  draftTypeIds() {
    const timer = this.selectedTimer();
    if (!timer) return [];
    if (this.state.draftTypesFor !== timer.id || !Array.isArray(this.state.draftTypeIds)) {
      this.state.draftTypesFor = timer.id;
      this.state.draftTypeIds = [...timer.typeIds];
    }
    this.state.draftTypeIds = this.state.draftTypeIds.filter((id) => this.types.byId(id));
    return this.state.draftTypeIds;
  }

  async setDraftTypes(typeIds) {
    if (!typeIds.length) throw new ValidationError(t('errors.pickType'));
    this.draftTypeIds();
    this.state.draftTypeIds = typeIds;
    await this.db.save('state');
  }

  /** Length, rounds and rest for the next session: the selected timer's, unless changed for this session. */
  draftPlan() {
    const timer = this.selectedTimer();
    const { minutes, rounds, restMinutes } = this.state.draftPlan?.timerId === timer.id ? this.state.draftPlan : timer;
    return { minutes, rounds, restMinutes };
  }

  async setDraftPlan(plan) {
    this.state.draftPlan = { timerId: this.selectedTimer().id, ...validatePlan(plan) };
    await this.db.save('state');
  }

  async start() {
    const timer = this.selectedTimer();
    if (!timer) return;
    const typeIds = [...this.draftTypeIds()];
    if (!typeIds.length) throw new ValidationError(t('errors.pickTypeForSession'));
    const countdown = timer.mode === MODES.countdown;
    const plan = this.draftPlan();
    const workSec = countdown ? plan.minutes * 60 : 0;
    this.state.active = {
      id: uid(),
      timerId: timer.id,
      timerName: timer.name,
      typeIds,
      typeNames: typeIds.map((id) => this.types.label(id)),
      mode: timer.mode,
      plannedSec: workSec,
      startedAt: Date.now(),
      pausedAt: null,
      pausedMs: 0,
      series: countdown && plan.rounds > 1
        ? { id: uid(), round: 1, rounds: plan.rounds, workSec, restSec: plan.restMinutes * 60 }
        : null,
      tasks: this.state.draftTasks,
    };
    this.state.draftTasks = [];
    this.state.draftTypesFor = null; // the next draft starts again from the timer's types
    this.state.draftPlan = null;
    await this.db.save('state');
  }

  async togglePause() {
    const session = this.active;
    if (!session) return;
    if (session.pausedAt) {
      session.pausedMs += Date.now() - session.pausedAt;
      session.pausedAt = null;
    } else {
      session.pausedAt = Date.now();
    }
    await this.db.save('state');
  }

  async setActiveTypes(typeIds) {
    if (!typeIds.length) throw new ValidationError(t('errors.pickType'));
    this.active.typeIds = typeIds;
    this.active.typeNames = typeIds.map((id) => this.types.label(id));
    await this.db.save('state');
  }

  /** A countdown (a session or a rest) that has run out. */
  isDue() {
    const session = this.active;
    return Boolean(session && isCountdown(session) && !session.pausedAt && elapsedSeconds(session) >= session.plannedSec);
  }

  /**
   * Ends the running session and records it. A completed countdown counts its planned length
   * unless it was finished early. A completed round of a series is followed by its rest, unless `endSeries` is set.
   * Returns the saved record.
   */
  async finish(status, { early = false, endSeries = false, endedAt = this.isDue() ? dueAt(this.active) : Date.now() } = {}) {
    const session = this.active;
    if (!session || session.resting) return null;
    const { series } = session;
    const continues = Boolean(series) && status === STATUS.completed && !endSeries && series.round < series.rounds;
    const fullCountdown = isCountdown(session) && status === STATUS.completed && !early;
    const record = {
      id: session.id,
      timerId: session.timerId,
      timerName: session.timerName,
      typeIds: session.typeIds,
      typeNames: session.typeIds.map((id, i) => this.types.label(id, session.typeNames?.[i])),
      mode: session.mode,
      plannedSec: session.plannedSec,
      startedAt: new Date(session.startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      durationSec: Math.round(fullCountdown ? session.plannedSec : elapsedSeconds(session)),
      status,
      // a round keeps the tasks done in it; the open ones move on, so each task is counted once
      tasks: continues ? session.tasks.filter((task) => task.done) : session.tasks,
      ...(series && { series: { id: series.id, round: series.round, rounds: series.rounds } }),
    };
    this.db.sessions.push(record);
    // replaced before the first await, so a timer tick can't finish the session twice
    this.state.active = continues ? {
      ...session,
      id: uid(),
      resting: true,
      plannedSec: series.restSec,
      startedAt: endedAt,
      pausedAt: null,
      pausedMs: 0,
      tasks: session.tasks.filter((task) => !task.done),
    } : null;
    if (continues && this.isDue()) this.#leaveRest(); // no rest, or it is already over
    await this.db.save('sessions', 'state');
    return record;
  }

  /** Goes from a finished rest to the next round, or holds the rest at zero when it ended too long ago. */
  #leaveRest() {
    const rest = this.active;
    if (Date.now() - dueAt(rest) > MAX_LATE_START_MS) rest.pausedAt = dueAt(rest);
    else this.#beginNextRound();
  }

  #beginNextRound() {
    const { resting, series, ...session } = this.active;
    this.state.active = {
      ...session,
      id: uid(),
      plannedSec: series.workSec,
      startedAt: Date.now(),
      pausedAt: null,
      pausedMs: 0,
      series: { ...series, round: series.round + 1 },
    };
  }

  /** The rest ran out. */
  async endRest() {
    if (!this.active?.resting) return;
    this.#leaveRest();
    await this.db.save('state');
  }

  /** Starts the next round now, whatever is left of the rest. */
  async skipRest() {
    if (!this.active?.resting) return;
    this.#beginNextRound();
    await this.db.save('state');
  }

  /**
   * Ends a series during a rest. Its open tasks go to the round just finished
   * (or back to the planned ones if that session was deleted). Returns that round's record, if any.
   */
  async endSeries() {
    const rest = this.active;
    if (!rest?.resting) return null;
    this.state.active = null;
    const last = this.db.sessions.findLast((s) => s.series?.id === rest.series.id) ?? null;
    (last ? last.tasks : this.state.draftTasks).push(...rest.tasks);
    await this.db.save('sessions', 'state');
    return last;
  }

  async discard() {
    this.state.active = null;
    await this.db.save('state');
  }

  /** A countdown that ran out while the app was closed is recorded as completed at its end time. */
  async finishIfDueOnStartup() {
    if (!this.isDue()) return;
    if (this.active.resting) await this.endRest();
    else await this.finish(STATUS.completed);
  }

  get showFullscreenTasks() {
    return this.state.fsShowTasks !== false;
  }

  async toggleFullscreenTasks() {
    this.state.fsShowTasks = !this.showFullscreenTasks;
    await this.db.save('state');
  }
}
