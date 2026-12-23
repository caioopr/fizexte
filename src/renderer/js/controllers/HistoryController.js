import { dayKey, parseDayKey } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { formatDuration, formatLongDay, formatTime } from '../lib/format.js';
import { STATUS, totalSeconds } from '../models/SessionModel.js';
import { isCountdown } from '../models/FocusModel.js';
import { TaskModel } from '../models/TaskModel.js';
import { historyView } from '../views/HistoryView.js';
import { typeFilter } from '../views/components/typeInputs.js';

const BATCH = 40; // sessions added each time the end of the list scrolls into view
const PRELOAD_MARGIN = '600px'; // start loading a bit before the end is visible

/**
 * The History page: past sessions by day, with their tasks and types.
 * Shows whole days, about BATCH sessions at a time, and loads more as you scroll down.
 */
export class HistoryController {
  typeId = '';
  expanded = new Set();
  limit = BATCH;
  #observer = null;

  constructor(app) {
    this.app = app;
    this.sessions = app.models.sessions;
    this.types = app.models.types;

    this.changes = {
      filter: (el) => {
        this.typeId = el.value;
        this.limit = BATCH;
        app.root.scrollTop = 0;
        app.render();
      },
    };

    this.actions = {
      toggle: (el) => {
        const { id } = el.dataset;
        if (!this.expanded.delete(id)) this.expanded.add(id);
        app.render();
      },
      remove: (el) => app.modal.confirm({
        title: t('history.deleteTitle'),
        message: t('history.deleteText'),
        onConfirm: () => this.sessions.remove(el.dataset.id),
      }),
      editTypes: (el) => {
        const session = this.sessions.byId(el.dataset.id);
        app.pickTypes({
          title: t('history.sessionTypesTitle'),
          selected: session.typeIds,
          onSave: (ids) => this.sessions.setTypes(session.id, ids),
        });
      },
    };
  }

  onEnter() {
    this.limit = BATCH;
  }

  render() {
    const all = this.sessions.newestFirst(this.typeId);
    const days = this.#visibleDays(all);
    const shown = days.reduce((n, [, sessions]) => n + sessions.length, 0);
    return historyView({
      filter: typeFilter(this.types.tree(), this.typeId, 'history.filter'),
      days: days.map(([key, sessions]) => ({
        label: formatLongDay(parseDayKey(key)),
        seconds: totalSeconds(sessions),
        sessions: sessions.map((s) => this.#sessionViewModel(s)),
      })),
      shown,
      total: all.length,
    });
  }

  /** Watches the end of the list; when it comes into view, shows the next batch. */
  afterRender(root) {
    this.#observer?.disconnect();
    const sentinel = root.querySelector('[data-load-more]');
    if (!sentinel) return;
    this.#observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      this.#observer.disconnect();
      this.limit += BATCH;
      this.app.render(); // renders again and re-arms; repeats while the end is still in view
    }, { root, rootMargin: `0px 0px ${PRELOAD_MARGIN} 0px` });
    this.#observer.observe(sentinel);
  }

  /** [dayKey, sessions][] for the newest days, whole days only, until at least `limit` sessions. */
  #visibleDays(sessions) {
    const days = new Map();
    let count = 0;
    for (const session of sessions) {
      const key = dayKey(new Date(session.startedAt));
      if (!days.has(key)) {
        if (count >= this.limit) break;
        days.set(key, []);
      }
      days.get(key).push(session);
      count++;
    }
    return [...days];
  }

  #sessionViewModel(s) {
    return {
      id: s.id,
      timerName: s.timerName,
      chips: this.types.chips(s.typeIds, s.typeNames),
      color: this.types.firstColor(s.typeIds),
      withered: s.status === STATUS.abandoned,
      timeRange: `${formatTime(new Date(s.startedAt))}–${formatTime(new Date(s.endedAt))}`,
      statusLabel: t(s.status === STATUS.completed ? 'history.completed' : 'history.gaveUp'),
      modeLabel: isCountdown(s) ? t('history.planned', { duration: formatDuration(s.plannedSec) }) : t('history.stopwatch'),
      roundLabel: s.series ? t('focus.round', s.series) : '',
      seconds: s.durationSec,
      tasks: s.tasks,
      tasksDone: s.tasks.filter((task) => task.done).length,
      taskScope: TaskModel.sessionScope(s.id),
      carryCount: this.app.models.tasks.carryable(TaskModel.sessionScope(s.id)).length,
      open: this.expanded.has(s.id),
    };
  }
}
