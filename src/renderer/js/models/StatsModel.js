import {
  DAY_MS, addDays, addMonths, parseDayKey, startOfDay, startOfMonth, startOfWeek, startOfYear,
} from '../lib/dates.js';
import {
  formatDateTime, formatLongDay, formatMonthYear, monthName, weekdayName,
} from '../lib/format.js';
import { t } from '../lib/i18n.js';
import { totalSeconds, STATUS } from './SessionModel.js';
import { finishedGrowth } from './FocusModel.js';

/** Period keys; their labels are stats.periods.<key>. */
export const PERIODS = ['today', 'week', 'month', 'year', 'all', 'custom'];

const MAX_DAILY_BARS = 62;  // longer ranges are grouped by month
const MAX_AXIS_LABELS = 16;
const MAX_FOREST_TREES = 400;

/** Aggregates sessions for the Statistics screen. */
export class StatsModel {
  constructor(db, types, timers) {
    this.db = db;
    this.types = types;
    this.timers = timers;
  }

  /** [from, to) for a period; custom uses the inclusive day keys `from`/`to`. */
  range({ period, from, to }) {
    const today = startOfDay(new Date());
    switch (period) {
      case 'today': return [today, addDays(today, 1)];
      case 'week': { const start = startOfWeek(today); return [start, addDays(start, 7)]; }
      case 'month': return [startOfMonth(today), addMonths(today, 1)];
      case 'year': return [startOfYear(today), new Date(today.getFullYear() + 1, 0, 1)];
      case 'all': {
        const first = this.db.sessions.reduce((min, s) => (s.startedAt < min ? s.startedAt : min), new Date().toISOString());
        return [startOfDay(new Date(first)), addDays(today, 1)];
      }
      default: {
        let [a, b] = [parseDayKey(from), parseDayKey(to)];
        if (b < a) [a, b] = [b, a];
        return [a, addDays(b, 1)];
      }
    }
  }

  /** Everything the Statistics view shows, for the given filters. */
  compute(filters) {
    const [from, to] = this.range(filters);
    const inRange = this.db.sessions.filter((s) => {
      const start = new Date(s.startedAt);
      return start >= from && start < to && (!filters.typeId || this.types.matches(s.typeIds, filters.typeId));
    });
    const counted = (s) => filters.includeAbandoned || s.status === STATUS.completed;
    const sessions = inRange.filter(counted);
    const total = totalSeconds(sessions);
    const completed = inRange.filter((s) => s.status === STATUS.completed).length;
    const tasks = sessions.flatMap((s) => s.tasks);
    const timeline = this.#timeline(sessions, from, to);

    return {
      from,
      to,
      total,
      count: sessions.length,
      completed,
      abandoned: inRange.length - completed,
      average: sessions.length ? total / sessions.length : 0,
      tasksDone: tasks.filter((t) => t.done).length,
      tasksTotal: tasks.length,
      allTime: totalSeconds(this.db.sessions.filter(counted)),
      allTimeSessions: this.db.sessions.length,
      multiType: sessions.some((s) => s.typeIds.length > 1),
      typeRows: this.#typeRows(sessions),
      timerRows: this.#timerRows(sessions),
      ...timeline,
      forest: this.#newestInDateOrder(sessions, MAX_FOREST_TREES).map((s) => ({
        title: `${s.timerName} · ${s.typeNames.join(', ')}`,
        date: formatDateTime(new Date(s.startedAt)),
        seconds: s.durationSec,
        growth: finishedGrowth(s),
        color: this.types.firstColor(s.typeIds),
        withered: s.status === STATUS.abandoned,
      })),
      trees: sessions.filter((s) => s.status === STATUS.completed).length,
      forestTruncated: sessions.length > MAX_FOREST_TREES,
    };
  }

  /** The `limit` most recent sessions, oldest first (stored order isn't always by date, e.g. after a merge import). */
  #newestInDateOrder(sessions, limit) {
    return [...sessions].sort((a, b) => a.startedAt.localeCompare(b.startedAt)).slice(-limit);
  }

  /**
   * Per-type totals. A parent counts every session tagged with it or one of its subtypes (once each).
   * A session with several types counts fully toward each one.
   */
  #typeRows(sessions) {
    const row = (name, color, list, depth) => ({ name, color, seconds: totalSeconds(list), depth });
    const groups = [];
    for (const { type, children } of this.types.tree()) {
      const tagged = sessions.filter((s) => this.types.matches(s.typeIds, type.id));
      if (!tagged.length) continue;
      const childRows = children
        .map((child) => ({ child, list: sessions.filter((s) => s.typeIds.includes(child.id)) }))
        .filter(({ list }) => list.length)
        .map(({ child, list }) => row(child.name, child.color, list, 1))
        .sort((a, b) => b.seconds - a.seconds);
      groups.push([row(type.name, type.color, tagged, 0), ...childRows]);
    }

    const deleted = new Map(); // sessions whose type no longer exists, grouped by stored name
    for (const s of sessions) {
      s.typeIds.forEach((id, i) => {
        if (this.types.byId(id)) return;
        const name = s.typeNames?.[i] || t('types.deleted');
        if (!deleted.has(name)) deleted.set(name, []);
        deleted.get(name).push(s);
      });
    }
    for (const [name, list] of deleted) groups.push([row(t('types.deletedName', { name }), this.types.color(null), list, 0)]);

    return groups.sort((a, b) => b[0].seconds - a[0].seconds).flat();
  }

  #timerRows(sessions) {
    const rows = new Map();
    for (const s of sessions) {
      if (!rows.has(s.timerId)) {
        rows.set(s.timerId, { name: this.timers.byId(s.timerId)?.name || s.timerName, color: this.types.firstColor(s.typeIds), seconds: 0, count: 0 });
      }
      const row = rows.get(s.timerId);
      row.seconds += s.durationSec;
      row.count += 1;
    }
    return [...rows.values()].sort((a, b) => b.seconds - a.seconds);
  }

  /** Bars per day (or per month for long ranges), stacked by each session's first type. */
  #timeline(sessions, from, to) {
    const legend = new Map();
    const bars = this.#buckets(from, to).map((bucket) => {
      const segments = new Map();
      for (const s of sessions) {
        const start = new Date(s.startedAt);
        if (start < bucket.start || start >= bucket.end) continue;
        const typeId = s.typeIds[0] ?? null;
        if (!segments.has(typeId)) {
          segments.set(typeId, { color: this.types.color(typeId), label: this.types.label(typeId, s.typeNames?.[0]), seconds: 0 });
        }
        segments.get(typeId).seconds += s.durationSec;
        legend.set(typeId, segments.get(typeId));
      }
      const parts = [...segments.values()];
      return { ...bucket, seconds: parts.reduce((sum, p) => sum + p.seconds, 0), segments: parts };
    });
    const peak = bars.reduce((best, bar) => (bar.seconds > best.seconds ? bar : best), { seconds: 0 });
    return {
      bars,
      peakSeconds: Math.max(1, peak.seconds),
      best: peak.seconds ? { title: peak.title, seconds: peak.seconds } : null,
      labelEvery: Math.ceil(bars.length / MAX_AXIS_LABELS),
      legend: [...legend.values()].map(({ color, label }) => ({ color, label })),
    };
  }

  #buckets(from, to) {
    const days = Math.round((to - from) / DAY_MS);
    const buckets = [];
    if (days <= MAX_DAILY_BARS) {
      for (let d = new Date(from); d < to; d = addDays(d, 1)) {
        buckets.push({
          start: d,
          end: addDays(d, 1),
          label: days <= 7 ? weekdayName(d) : `${d.getDate()}/${d.getMonth() + 1}`,
          title: formatLongDay(d),
        });
      }
    } else {
      for (let d = startOfMonth(from); d < to; d = addMonths(d, 1)) {
        const showYear = d.getMonth() === 0 || buckets.length === 0;
        buckets.push({
          start: d,
          end: addMonths(d, 1),
          label: `${monthName(d)}${showYear ? ` ${String(d.getFullYear()).slice(2)}` : ''}`,
          title: formatMonthYear(d),
        });
      }
    }
    return buckets;
  }
}
