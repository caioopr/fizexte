import { esc } from '../lib/dom.js';
import { paginate } from '../lib/paginate.js';
import { t } from '../lib/i18n.js';
import { totalSeconds } from '../models/SessionModel.js';
import { typesView } from '../views/TypesView.js';
import { typeForm } from '../views/forms.js';

const PAGE_SIZE = 8; // top-level types per page; each card lists all its subtypes

/** The Types page: types and their subtypes. */
export class TypesController {
  page = 1;

  constructor(app) {
    this.app = app;
    this.types = app.models.types;
    this.sessions = app.models.sessions;

    this.actions = {
      page: (el) => app.showPage(this, Number(el.dataset.id)),
      create: () => this.#openForm(null, null),
      createSubtype: (el) => this.#openForm(null, el.dataset.id),
      edit: (el) => {
        const type = this.types.byId(el.dataset.id);
        this.#openForm(type, type.parentId);
      },
      remove: (el) => this.#remove(el.dataset.id),
    };
  }

  render() {
    const summary = (type) => {
      const sessions = this.sessions.withType(type.id);
      return {
        id: type.id,
        name: type.name,
        color: type.color,
        timerCount: this.types.timersUsing(type.id).length,
        sessionCount: sessions.length,
        seconds: totalSeconds(sessions),
      };
    };
    const page = paginate(this.types.tree(), this.page, PAGE_SIZE);
    this.page = page.page;
    return typesView({
      page,
      cards: page.items.map(({ type, children }) => ({ ...summary(type), subtypes: children.map(summary) })),
    });
  }

  #openForm(type, parentId) {
    const parent = parentId ? this.types.byId(parentId) : null;
    let title = t('types.newTitle');
    if (type) title = t(type.parentId ? 'types.editSubtypeTitle' : 'types.editTitle');
    else if (parent) title = t('types.newSubtypeTitle', { parent: parent.name });

    this.app.modal.open({
      title,
      body: typeForm({
        type,
        parents: this.types.topLevel().filter((p) => p.id !== type?.id),
        parentId,
        color: type?.color || this.types.suggestColor(parentId),
        lockParent: Boolean(type && this.types.childrenOf(type.id).length),
        isSubtype: Boolean(parent),
      }),
      onSubmit: async (data) => {
        const newParentId = data.get('parentId') || null;
        await this.types.save(type?.id, { name: data.get('name'), color: data.get('color'), parentId: newParentId });
        if (!type && !newParentId) this.app.showPage(this, Infinity); // new types go at the end: show that page
      },
    });
  }

  #remove(id) {
    const { modal } = this.app;
    const blocker = this.types.deleteBlocker(id);
    if (blocker) return modal.alert(t('types.cantDeleteTitle'), `<p>${esc(blocker)}</p>`);
    return modal.confirm({
      title: t('types.deleteTitle'),
      message: t('types.deleteText', { name: `<b>${esc(this.types.label(id))}</b>` }),
      onConfirm: () => this.types.remove(id),
    });
  }
}
