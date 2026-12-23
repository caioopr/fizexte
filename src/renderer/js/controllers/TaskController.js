import { ValidationError } from '../lib/errors.js';
import { t } from '../lib/i18n.js';
import { matchesQuery } from '../lib/search.js';
import { taskPicker } from '../views/forms.js';
import { toast } from '../views/widgets/toast.js';

/** Session to-do lists, wherever they appear (draft, running session, full screen, history). */
export class TaskController {
  constructor(app) {
    this.app = app;
    const { tasks } = app.models;

    this.forms = {
      add: async (form) => {
        const { scope } = form.dataset;
        const input = form.elements.namedItem('text');
        const text = input.value;
        input.value = ''; // before the re-render, which keeps what is typed
        await tasks.add(scope, text);
        app.root.querySelector(`form[data-scope="${scope}"] input`)?.focus(); // keep typing after re-render
      },
    };

    this.actions = {
      toggle: (el) => tasks.setDone(el.dataset.scope, el.dataset.id, el.checked),
      remove: (el) => tasks.remove(el.dataset.scope, el.dataset.id),
      pick: (el) => this.#pickFromTaskList(el.dataset.scope),
      carry: (el) => this.carryOver(el.dataset.scope),
    };
  }

  /** Dialog to search the task list and add some of its open tasks to a session's list. */
  #pickFromTaskList(scope) {
    const { modal, models } = this.app;
    const entries = models.tasks.addable(scope);
    if (!entries.length) return modal.alert(t('tasks.pickTitle'), `<p>${t('tasks.pickEmpty')}</p>`);
    const form = modal.open({
      title: t('tasks.pickTitle'),
      body: taskPicker(entries),
      submitLabel: t('common.add'),
      onSubmit: async (data) => {
        const ids = data.getAll('taskIds');
        if (!ids.length) throw new ValidationError(t('errors.pickTask'));
        await models.tasks.addFromTaskList(scope, ids);
      },
    });
    const search = form.elements.namedItem('query');
    const rows = [...form.querySelectorAll('.pick-list label')];
    search.addEventListener('input', () => {
      rows.forEach((row, i) => { // ticked tasks stay in view
        row.hidden = !row.querySelector('input').checked && !matchesQuery(entries[i].text, search.value);
      });
      form.querySelector('.pick-none').hidden = rows.some((row) => !row.hidden);
    });
    return form;
  }

  /** Copies a session's unfinished tasks into the next session's list and says so. */
  async carryOver(scope) {
    const count = await this.app.models.tasks.carryOver(scope);
    if (count) toast(t('tasks.carried', { count }));
  }
}
