import { esc } from '../lib/dom.js';
import { paginate } from '../lib/paginate.js';
import { t } from '../lib/i18n.js';
import { bindPlanFields, readPlan } from '../lib/plan.js';
import { MODES } from '../models/TimerModel.js';
import { totalSeconds } from '../models/SessionModel.js';
import { timersView } from '../views/TimersView.js';
import { planLabel, restLabel } from '../views/components/plan.js';
import { timerForm } from '../views/forms.js';

const PAGE_SIZE = 10;

/** The Timers page: list, create, edit and delete timer presets. */
export class TimersController {
  page = 1;

  constructor(app) {
    this.app = app;
    this.timers = app.models.timers;
    this.types = app.models.types;
    this.sessions = app.models.sessions;

    this.actions = {
      page: (el) => app.showPage(this, Number(el.dataset.id)),
      create: () => this.#openForm(null),
      edit: (el) => this.#openForm(this.timers.byId(el.dataset.id)),
      remove: (el) => {
        const timer = this.timers.byId(el.dataset.id);
        app.modal.confirm({
          title: t('timers.deleteTitle'),
          message: t('timers.deleteText', { name: `<b>${esc(timer.name)}</b>` }),
          onConfirm: () => this.timers.remove(timer.id),
        });
      },
    };
  }

  render() {
    const page = paginate(this.timers.all, this.page, PAGE_SIZE);
    this.page = page.page;
    return timersView({
      page,
      rows: page.items.map((timer) => {
        const sessions = this.sessions.forTimer(timer.id);
        const countdown = timer.mode === MODES.countdown;
        return {
          id: timer.id,
          name: timer.name,
          chips: this.types.chips(timer.typeIds),
          modeLabel: t(countdown ? 'timers.countdown' : 'timers.stopwatch'),
          durationLabel: countdown ? planLabel(timer) : '—',
          restLabel: countdown ? restLabel(timer) : '',
          sessionCount: sessions.length,
          seconds: totalSeconds(sessions),
        };
      }),
    });
  }

  #openForm(timer) {
    const { modal } = this.app;
    if (this.types.isEmpty) {
      return modal.alert(t('timers.needTypeTitle'), `<p>${t('timers.needTypeText')}</p>`);
    }
    const form = modal.open({
      title: t(timer ? 'timers.editTitle' : 'timers.newTitle'),
      body: timerForm({ timer, tree: this.types.tree() }),
      onSubmit: async (data) => {
        await this.timers.save(timer?.id, {
          name: data.get('name'),
          typeIds: this.types.sortIds(data.getAll('typeIds')),
          mode: data.get('mode'),
          plan: readPlan(data),
        });
        if (!timer) this.app.showPage(this, Infinity); // new timers go at the end: show that page
      },
    });
    bindPlanFields(form, () => form.elements.namedItem('mode').value === MODES.countdown);
  }
}
