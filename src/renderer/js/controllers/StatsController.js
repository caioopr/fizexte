import { addDays, dayKey } from '../lib/dates.js';
import { t } from '../lib/i18n.js';
import { PERIODS } from '../models/StatsModel.js';
import { statsView } from '../views/StatsView.js';
import { typeFilter } from '../views/components/typeInputs.js';

const CUSTOM_RANGE_DAYS = 30;

/** The Statistics page and its filters. */
export class StatsController {
  constructor(app) {
    this.app = app;
    this.types = app.models.types;
    this.stats = app.models.stats;

    const today = new Date();
    this.filters = {
      period: 'week',
      from: dayKey(addDays(today, 1 - CUSTOM_RANGE_DAYS)),
      to: dayKey(today),
      includeAbandoned: true,
      typeId: '',
    };

    const update = (changes) => { Object.assign(this.filters, changes); app.render(); };
    this.actions = {
      period: (el) => update({ period: el.dataset.id }),
    };
    this.changes = {
      type: (el) => update({ typeId: el.value }),
      abandoned: (el) => update({ includeAbandoned: el.checked }),
      from: (el) => el.value && update({ from: el.value }),
      to: (el) => el.value && update({ to: el.value }),
    };
  }

  render() {
    const { typeId } = this.filters;
    const label = typeId ? this.types.label(typeId) : '';
    const hasSubtypes = typeId && this.types.childrenOf(typeId).length;
    return statsView({
      stats: this.stats.compute(this.filters),
      filters: this.filters,
      periods: PERIODS,
      typeFilter: typeFilter(this.types.tree(), typeId, 'stats.type'),
      filterLabel: hasSubtypes ? t('stats.inclSubtypes', { label }) : label,
    });
  }
}
