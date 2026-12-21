import { t } from '../../lib/i18n.js';

/** Prev/next controls for a paginate() result; buttons call `action` with the target page in data-id. */
export function pager({ page, pageCount, total, first, last }, action) {
  if (pageCount <= 1) return '';
  return `<nav class="pager">
      <button data-action="${action}" data-id="${page - 1}" ${page <= 1 ? 'disabled' : ''}>${t('pager.prev')}</button>
      <span class="muted">${t('pager.range', { first, last, total, page, pages: pageCount })}</span>
      <button data-action="${action}" data-id="${page + 1}" ${page >= pageCount ? 'disabled' : ''}>${t('pager.next')}</button>
    </nav>`;
}
