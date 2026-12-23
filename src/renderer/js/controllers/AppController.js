import { $, esc } from '../lib/dom.js';
import { ValidationError } from '../lib/errors.js';
import { api, errorMessage } from '../services/api.js';
import { setLanguage, t } from '../lib/i18n.js';
import { Database } from '../models/Database.js';
import { createModels } from '../models/index.js';
import { Modal } from '../views/widgets/Modal.js';
import { toast } from '../views/widgets/toast.js';
import { NavView } from '../views/NavView.js';
import { typePicker } from '../views/forms.js';
import { FocusController } from './FocusController.js';
import { TaskController } from './TaskController.js';
import { TaskListController } from './TaskListController.js';
import { TimersController } from './TimersController.js';
import { TypesController } from './TypesController.js';
import { HistoryController } from './HistoryController.js';
import { StatsController } from './StatsController.js';
import { OptionsController } from './OptionsController.js';

const TICK_MS = 250;
const AFTER_RELOAD_KEY = 'fizexte-after-reload';

/**
 * Wires models, views and controllers together, owns page navigation and rendering,
 * and routes DOM events to controllers.
 *
 * Event routing uses data attributes named "<controller>.<handler>":
 *   data-action  → controller.actions[handler](element)   (click)
 *   data-change  → controller.changes[handler](element)   (change)
 *   data-input   → controller.inputs[handler](element)    (every keystroke)
 *   data-form    → controller.forms[handler](form)        (submit)
 *   data-view    → navigate to that page
 */
export class AppController {
  constructor() {
    this.db = new Database();
    this.models = createModels(this.db);
    this.modal = new Modal($('#modal'));
    this.nav = new NavView();
    this.root = $('#view');
    this.page = 'focus';
    this.controllers = {
      focus: new FocusController(this),
      tasks: new TaskController(this),
      taskList: new TaskListController(this),
      timers: new TimersController(this),
      types: new TypesController(this),
      history: new HistoryController(this),
      stats: new StatsController(this),
      options: new OptionsController(this),
    };
  }

  async start() {
    setLanguage(await api.i18n.get());
    this.nav.translate();
    await this.db.load();
    await this.models.focus.finishIfDueOnStartup();
    this.nav.setDataDir(await api.folder.current());
    this.db.addEventListener('change', () => this.render());
    this.#bindEvents();
    this.#restoreAfterReload();
    this.render();
    setInterval(() => this.controllers.focus.tick(), TICK_MS);
  }

  navigate(page) {
    this.page = page;
    this.controllers[page].onEnter?.();
    this.root.scrollTop = 0;
    this.render();
  }

  /** Moves a paginated page controller to page `n` and scrolls back to the top. */
  showPage(controller, n) {
    controller.page = n;
    this.root.scrollTop = 0;
    this.render();
  }

  render() {
    const focus = this.controllers.focus;
    focus.syncFullscreen();
    document.body.classList.toggle('fs-mode', focus.fullscreen);
    const scrollTop = this.root.scrollTop;
    const innerScroll = this.#saveInnerScroll();
    const fields = this.#saveFields();
    this.root.innerHTML = focus.fullscreen ? focus.renderFullscreen() : this.controllers[this.page].render();
    this.root.scrollTop = scrollTop;
    this.#restoreInnerScroll(innerScroll);
    this.#restoreFields(fields);
    this.nav.setActive(this.page);
    if (!focus.fullscreen) this.controllers[this.page].afterRender?.(this.root);
    focus.tick();
  }

  /**
   * Boxes with their own scrollbar carry data-scroll="<key>", so re-rendering keeps their position.
   * With data-scroll-stick, a box scrolled to the end stays at the end (new tasks stay in view).
   */
  #saveInnerScroll() {
    const saved = new Map();
    for (const el of this.root.querySelectorAll('[data-scroll]')) {
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      saved.set(el.dataset.scroll, { top: el.scrollTop, atEnd });
    }
    return saved;
  }

  #restoreInnerScroll(saved) {
    for (const el of this.root.querySelectorAll('[data-scroll]')) {
      const before = saved.get(el.dataset.scroll);
      if (!before) continue;
      el.scrollTop = before.atEnd && el.hasAttribute('data-scroll-stick') ? el.scrollHeight : before.top;
    }
  }

  /** Fields marked data-keep="<key>" keep their text, focus and cursor when the page re-renders while someone is typing. */
  #saveFields() {
    return [...this.root.querySelectorAll('[data-keep]')].map((el) => ({
      key: el.dataset.keep,
      value: el.value,
      focused: el === document.activeElement,
      selection: [el.selectionStart, el.selectionEnd],
    }));
  }

  #restoreFields(saved) {
    for (const { key, value, focused, selection } of saved) {
      const el = this.root.querySelector(`[data-keep="${key}"]`);
      if (!el) continue;
      el.value = value;
      if (!focused) continue;
      el.focus({ preventScroll: true });
      el.setSelectionRange(...selection);
    }
  }

  /** Switches the app language (saved by the main process) and redraws everything. */
  async changeLanguage(code) {
    setLanguage(await api.i18n.set(code));
    this.nav.translate();
    this.render();
  }

  /** Reloads the window (after the data files changed underneath it) and then shows `message`. */
  reloadWith(message) {
    sessionStorage.setItem(AFTER_RELOAD_KEY, JSON.stringify({ message, page: this.page }));
    location.reload();
  }

  /** Dialog to choose one or more types; onSave(typeIds) may throw a ValidationError. */
  pickTypes({ title, selected, note, onSave }) {
    const { types } = this.models;
    if (types.isEmpty) return this.modal.alert(t('types.createFirstTitle'), `<p>${t('types.createFirstText')}</p>`);
    return this.modal.open({
      title,
      body: typePicker({ tree: types.tree(), selected, note }),
      onSubmit: (formData) => onSave(types.sortIds(formData.getAll('typeIds'))),
    });
  }

  showError(err) {
    if (err instanceof ValidationError) {
      this.modal.alert(t('common.notPossible'), `<p>${esc(err.message)}</p>`);
    } else {
      console.error(err);
      toast(errorMessage(err));
    }
  }

  #restoreAfterReload() {
    const note = JSON.parse(sessionStorage.getItem(AFTER_RELOAD_KEY) || 'null');
    sessionStorage.removeItem(AFTER_RELOAD_KEY);
    if (!note) return;
    this.page = note.page || 'focus';
    toast(note.message);
  }

  #bindEvents() {
    document.addEventListener('click', (e) => {
      const nav = e.target.closest('[data-view]');
      if (nav) return this.navigate(nav.dataset.view);
      const el = e.target.closest('[data-action]');
      if (el) this.#dispatch('actions', el.dataset.action, el);
    });
    document.addEventListener('change', (e) => {
      const el = e.target.closest('[data-change]');
      if (el) this.#dispatch('changes', el.dataset.change, el);
    });
    document.addEventListener('input', (e) => {
      const el = e.target.closest('[data-input]');
      if (el) this.#dispatch('inputs', el.dataset.input, el);
    });
    document.addEventListener('submit', (e) => {
      const form = e.target.closest('[data-form]');
      if (!form) return;
      e.preventDefault();
      this.#dispatch('forms', form.dataset.form, form);
    });
    document.addEventListener('keydown', (e) => {
      if (this.modal.isOpen) {
        if (e.key === 'Escape') this.modal.close();
        return;
      }
      this.controllers.focus.onKeyDown(e);
    });
    document.addEventListener('fullscreenchange', () => this.controllers.focus.onFullscreenChange());
  }

  /** Calls the handler synchronously (keeps user activation for e.g. full screen) and reports failures. */
  #dispatch(kind, name, el) {
    const [controller, handler] = name.split('.');
    const fn = this.controllers[controller]?.[kind]?.[handler];
    if (!fn) {
      console.warn(`No ${kind} handler for "${name}"`);
      return;
    }
    try {
      Promise.resolve(fn(el)).catch((err) => this.showError(err));
    } catch (err) {
      this.showError(err);
    }
  }
}
