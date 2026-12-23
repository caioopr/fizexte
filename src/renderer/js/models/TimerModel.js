import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { DEFAULT_REST_MINUTES, PLAN_LIMITS } from '../lib/plan.js';
import { uid } from '../lib/util.js';

export const MODES = { countdown: 'countdown', stopwatch: 'stopwatch' };

const within = (value, min, max) => value >= min && value <= max; // false for NaN

/** The plan as given (see lib/plan.js; one round is a plain session), or a ValidationError when a number is out of range. */
export function validatePlan({ minutes, rounds, restMinutes }) {
  if (!within(minutes, 1, PLAN_LIMITS.minutes)) throw new ValidationError(t('errors.duration', { max: PLAN_LIMITS.minutes }));
  if (!within(rounds, 1, PLAN_LIMITS.rounds)) throw new ValidationError(t('errors.rounds', { max: PLAN_LIMITS.rounds }));
  if (!within(restMinutes, 0, PLAN_LIMITS.restMinutes)) throw new ValidationError(t('errors.rest', { max: PLAN_LIMITS.restMinutes }));
  return { minutes, rounds, restMinutes };
}

/** Timer presets: a name, one or more types, and a countdown plan (see validatePlan) or stopwatch mode. */
export class TimerModel {
  constructor(db) {
    this.db = db;
  }

  get all() { return this.db.timers; }
  byId(id) { return this.all.find((t) => t.id === id); }

  async save(id, { name, typeIds, mode, plan }) {
    const cleanName = name.trim();
    if (!cleanName) throw new ValidationError(t('errors.nameRequired'));
    if (!typeIds.length) throw new ValidationError(t('errors.pickType'));

    const data = {
      name: cleanName,
      typeIds,
      mode,
      ...(mode === MODES.countdown ? validatePlan(plan) : { minutes: 0, rounds: 1, restMinutes: DEFAULT_REST_MINUTES }),
    };
    const { state } = this.db;
    const existing = id && this.byId(id);
    if (existing) {
      Object.assign(existing, data);
      if (state.draftTypesFor === id) state.draftTypesFor = null; // next session picks up the new types
      if (state.draftPlan?.timerId === id) state.draftPlan = null;
    } else {
      const timer = { id: uid(), ...data };
      this.all.push(timer);
      state.selectedTimerId ||= timer.id;
    }
    await this.db.save('timers', 'state');
  }

  async remove(id) {
    const { state } = this.db;
    if (state.active?.timerId === id) throw new ValidationError(t('errors.timerRunning'));
    this.db.timers = this.all.filter((t) => t.id !== id);
    if (state.selectedTimerId === id) state.selectedTimerId = this.all[0]?.id || null;
    await this.db.save('timers', 'state');
  }
}
