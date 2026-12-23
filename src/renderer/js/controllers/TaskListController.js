import { esc } from '../lib/dom.js';
import { t } from '../lib/i18n.js';
import { paginate } from '../lib/paginate.js';
import { TASK_FILTERS } from '../models/TaskListModel.js';
import { taskListView } from '../views/TaskListView.js';
import { taskForm } from '../views/forms.js';
import { toast } from '../views/widgets/toast.js';

const PAGE_SIZE = 20;

/** The Tasks page: tasks kept for later, which can be searched and added to a session. */
export class TaskListController {
  page = 1;
  query = '';
  filter = 'open';

  constructor(app) {
    this.app = app;
    this.taskList = app.models.taskList;
    this.tasks = app.models.tasks;

    this.forms = {
      add: async (form) => {
        const input = form.elements.namedItem('text');
        await this.taskList.add(input.value);
        const field = app.root.querySelector('[data-keep="task-list-add"]'); // re-rendered, with the text kept
        field.value = '';
        field.focus();
      },
    };

    this.inputs = {
      search: (el) => {
        this.query = el.value;
        this.page = 1;
        app.render();
      },
    };

    this.actions = {
      page: (el) => app.showPage(this, Number(el.dataset.id)),
      filter: (el) => {
        this.filter = el.dataset.id;
        app.showPage(this, 1);
      },
      toggle: (el) => this.taskList.setDone(el.dataset.id, el.checked),
      addToSession: async (el) => {
        const running = Boolean(app.models.focus.active);
        const count = await this.tasks.addFromTaskList(this.#scope(), [el.dataset.id]);
        if (count) toast(t(running ? 'tasks.addedToCurrent' : 'tasks.carried', { count }));
      },
      edit: (el) => {
        const task = this.taskList.byId(el.dataset.id);
        app.modal.open({
          title: t('taskList.editTitle'),
          body: taskForm(task),
          onSubmit: (data) => this.taskList.rename(task.id, data.get('text')),
        });
      },
      remove: (el) => {
        const task = this.taskList.byId(el.dataset.id);
        app.modal.confirm({
          title: t('taskList.deleteTitle'),
          message: t('taskList.deleteText', { name: `<b>${esc(task.text)}</b>` }),
          onConfirm: () => this.taskList.remove(task.id),
        });
      },
    };
  }

  render() {
    const page = paginate(this.taskList.search(this.query, this.filter), this.page, PAGE_SIZE);
    this.page = page.page;
    const running = this.#scope() === 'active';
    const addable = new Set(this.tasks.addable(this.#scope()).map((task) => task.id));
    const label = (added) => {
      if (added) return t('taskList.added');
      return t(running ? 'taskList.addToCurrent' : 'taskList.addToNext');
    };
    return taskListView({
      page,
      query: this.query,
      openCount: this.taskList.openCount,
      filters: TASK_FILTERS.map((id) => ({ id, label: t(`taskList.filters.${id}`), active: id === this.filter })),
      emptyText: t(this.query.trim() ? 'taskList.noMatch' : `taskList.empty.${this.filter}`),
      rows: page.items.map((task) => {
        const added = !addable.has(task.id);
        return { id: task.id, text: task.text, done: task.done, added, addLabel: label(added) };
      }),
    });
  }

  /** The list tasks are added to: the running session's, or the planned one. */
  #scope() {
    return this.app.models.focus.active ? 'active' : 'draft';
  }
}
