import { ValidationError } from '../lib/errors.js';
import { dayKey } from '../lib/dates.js';
import { t } from '../lib/i18n.js';

export const STATUS = { completed: 'completed', abandoned: 'abandoned' };

export const totalSeconds = (sessions) => sessions.reduce((sum, s) => sum + s.durationSec, 0);

/** Finished sessions (history). */
export class SessionModel {
  constructor(db, types) {
    this.db = db;
    this.types = types;
  }

  get all() { return this.db.sessions; }
  byId(id) { return this.all.find((s) => s.id === id); }
  forTimer(timerId) { return this.all.filter((s) => s.timerId === timerId); }
  withType(typeId) { return this.all.filter((s) => this.types.matches(s.typeIds, typeId)); }
  onDay(date) { return this.all.filter((s) => dayKey(new Date(s.startedAt)) === dayKey(date)); }

  /** The recorded sessions of one series, in order. */
  inSeries(seriesId) { return this.all.filter((s) => s.series?.id === seriesId); }

  /** Newest first, optionally only those tagged with a type (or its subtypes). */
  newestFirst(typeId) {
    return (typeId ? this.withType(typeId) : [...this.all]).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  async setTypes(id, typeIds) {
    if (!typeIds.length) throw new ValidationError(t('errors.pickType'));
    const session = this.byId(id);
    session.typeIds = typeIds;
    session.typeNames = typeIds.map((t) => this.types.label(t));
    await this.db.save('sessions');
  }

  async remove(id) {
    this.db.sessions = this.all.filter((s) => s.id !== id);
    await this.db.save('sessions');
  }
}
