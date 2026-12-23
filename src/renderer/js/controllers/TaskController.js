import { t } from '../lib/i18n.js';
import { toast } from '../views/widgets/toast.js';

/** Session to-do lists, wherever they appear (draft, running session, full screen, history). */
export class TaskController {
  constructor(app) {
    this.app = app;
    const { tasks } = app.models;

    this.forms = {
      add: async (form) => {
        const { scope } = form.dataset;
        await tasks.add(scope, form.elements.namedItem('text').value);
        app.root.querySelector(`form[data-scope="${scope}"] input`)?.focus(); // keep typing after re-render
      },
    };

    this.actions = {
      toggle: (el) => tasks.setDone(el.dataset.scope, el.dataset.id, el.checked),
      remove: (el) => tasks.remove(el.dataset.scope, el.dataset.id),
      carry: (el) => this.carryOver(el.dataset.scope),
    };
  }

  /** Copies a session's unfinished tasks into the next session's list and says so. */
  async carryOver(scope) {
    const count = await this.app.models.tasks.carryOver(scope);
    if (count) toast(t('tasks.carried', { count }));
  }
}
