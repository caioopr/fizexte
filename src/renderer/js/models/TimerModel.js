import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { uid } from '../lib/util.js';

export const MODES = { countdown: 'countdown', stopwatch: 'stopwatch' };
const MAX_MINUTES = 720;

/** Timer presets: a name, one or more types, and a countdown length or stopwatch mode. */
export class TimerModel {
  constructor(db) {
    this.db = db;
  }

  get all() { return this.db.timers; }
  byId(id) { return this.all.find((t) => t.id === id); }

  async save(id, { name, typeIds, mode, minutes }) {
    const cleanName = name.trim();
    const isCountdown = mode === MODES.countdown;
    if (!cleanName) throw new ValidationError(t('errors.nameRequired'));
    if (!typeIds.length) throw new ValidationError(t('errors.pickType'));
    if (isCountdown && !(minutes >= 1 && minutes <= MAX_MINUTES)) {
      throw new ValidationError(t('errors.duration', { max: MAX_MINUTES }));
    }

    const data = { name: cleanName, typeIds, mode, minutes: isCountdown ? minutes : 0 };
    const { state } = this.db;
    const existing = id && this.byId(id);
    if (existing) {
      Object.assign(existing, data);
      if (state.draftTypesFor === id) state.draftTypesFor = null; // next session picks up the new types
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
