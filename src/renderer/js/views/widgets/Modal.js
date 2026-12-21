import { esc } from '../../lib/dom.js';
import { errorMessage } from '../../services/api.js';
import { t } from '../../lib/i18n.js';

/**
 * A single dialog. onSubmit(formData, form) may be async; if it throws, the message is shown
 * in the dialog and it stays open. The dialog closes afterwards unless onSubmit opened another one.
 */
export class Modal {
  constructor(root) {
    this.root = root;
    root.addEventListener('mousedown', (e) => { if (e.target === root) this.close(); });
  }

  get isOpen() {
    return !this.root.classList.contains('hidden');
  }

  open({ title, body, onSubmit = null, submitLabel = t('common.save'), cancelLabel = t('common.cancel'), danger = false }) {
    this.root.innerHTML = `<form class="modal-box" novalidate>
        <div class="modal-title">${esc(title)}</div>
        <div class="modal-body">${body}</div>
        <div class="form-error" hidden></div>
        <div class="row end">
          <button type="button" data-modal-close>${cancelLabel}</button>
          ${onSubmit ? `<button type="submit" class="${danger ? 'danger' : 'primary'}">${submitLabel}</button>` : ''}
        </div>
      </form>`;
    this.root.classList.remove('hidden');

    const form = this.root.querySelector('form');
    form.querySelector('[data-modal-close]').addEventListener('click', () => this.close());
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!onSubmit) return this.close();
      try {
        await onSubmit(new FormData(form), form);
      } catch (err) {
        if (this.root.contains(form)) return this.#showError(form, errorMessage(err));
        throw err;
      }
      if (this.root.contains(form)) this.close();
    });
    const firstField = form.querySelector('input:not([type=color]):not([type=checkbox]):not([type=radio]), select');
    (firstField || form.querySelector('button[type=submit], button')).focus();
    return form;
  }

  alert(title, body) {
    return this.open({ title, body, cancelLabel: t('common.ok') });
  }

  confirm({ title, message, confirmLabel = t('common.delete'), onConfirm }) {
    return this.open({ title, body: `<p>${message}</p>`, submitLabel: confirmLabel, danger: true, onSubmit: onConfirm });
  }

  close() {
    this.root.classList.add('hidden');
    this.root.innerHTML = '';
  }

  #showError(form, message) {
    const box = form.querySelector('.form-error');
    box.textContent = message;
    box.hidden = false;
  }
}
