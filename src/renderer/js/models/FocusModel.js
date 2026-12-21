import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { uid, clamp01 } from '../lib/util.js';
import { MODES } from './TimerModel.js';
import { STATUS } from './SessionModel.js';

const STOPWATCH_FULL_GROWTH_SEC = 3600;

/* ───────── pure helpers on a running session ───────── */
export const isCountdown = (session) => session.mode === MODES.countdown;

export const elapsedSeconds = (session, now = Date.now()) =>
  Math.max(0, ((session.pausedAt ?? now) - session.startedAt - session.pausedMs) / 1000);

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

  async start() {
    const timer = this.selectedTimer();
    if (!timer) return;
    const typeIds = [...this.draftTypeIds()];
    if (!typeIds.length) throw new ValidationError(t('errors.pickTypeForSession'));
    this.state.active = {
      id: uid(),
      timerId: timer.id,
      timerName: timer.name,
      typeIds,
      typeNames: typeIds.map((id) => this.types.label(id)),
      mode: timer.mode,
      plannedSec: timer.mode === MODES.countdown ? timer.minutes * 60 : 0,
      startedAt: Date.now(),
      pausedAt: null,
      pausedMs: 0,
      tasks: this.state.draftTasks,
    };
    this.state.draftTasks = [];
    this.state.draftTypesFor = null; // the next draft starts again from the timer's types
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

  /** A countdown that has run out. */
  isDue() {
    const session = this.active;
    return Boolean(session && isCountdown(session) && !session.pausedAt && elapsedSeconds(session) >= session.plannedSec);
  }

  /**
   * Ends the running session and records it. A completed countdown counts its planned length
   * unless it was finished early. Returns the saved record.
   */
  async finish(status, { early = false, endedAt = Date.now() } = {}) {
    const session = this.active;
    if (!session) return null;
    this.state.active = null; // cleared first so a timer tick can't finish it twice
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
      tasks: session.tasks,
    };
    this.db.sessions.push(record);
    await this.db.save('sessions', 'state');
    return record;
  }

  async discard() {
    this.state.active = null;
    await this.db.save('state');
  }

  /** A countdown that ran out while the app was closed is recorded as completed at its end time. */
  async finishIfDueOnStartup() {
    if (!this.isDue()) return null;
    const session = this.active;
    return this.finish(STATUS.completed, { endedAt: session.startedAt + session.pausedMs + session.plannedSec * 1000 });
  }

  get showFullscreenTasks() {
    return this.state.fsShowTasks !== false;
  }

  async toggleFullscreenTasks() {
    this.state.fsShowTasks = !this.showFullscreenTasks;
    await this.db.save('state');
  }
}
