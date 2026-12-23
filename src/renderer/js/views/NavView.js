import { $ } from '../lib/dom.js';
import { t } from '../lib/i18n.js';

/** The sidebar: labels, active page, running-session clock and data folder path. */
export class NavView {
  /** Fills every [data-i18n] element of the page shell with its text in the current language. */
  translate() {
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  }

  setActive(view) {
    document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === view));
  }

  setClock(text, resting = false) {
    const clock = $('#nav-clock');
    clock.textContent = text;
    clock.classList.toggle('resting', resting);
  }

  setDataDir(path) {
    $('#data-dir').textContent = path;
  }
}
