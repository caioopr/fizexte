import { esc } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

const checkbox = (type, selected, isSubtype) => `<label class="chip-check ${isSubtype ? 'sub' : ''}" style="--c:${type.color}">
    <input type="checkbox" name="typeIds" value="${type.id}" ${selected.includes(type.id) ? 'checked' : ''}>
    <span>${isSubtype ? '› ' : ''}${esc(type.name)}</span></label>`;

/** Multi-select of types grouped by parent; `tree` is TypeModel.tree(). Submits as `typeIds`. */
export const typeChecklist = (tree, selected) => `<div class="type-check">
    ${tree.map(({ type, children }) => `<div class="type-check-group">
      ${checkbox(type, selected, false)}${children.map((c) => checkbox(c, selected, true)).join('')}
    </div>`).join('')}
  </div>
  <p class="muted tiny">${t('types.pickerHint')}</p>`;

const option = (type, selectedId, prefix = '') =>
  `<option value="${type.id}" ${selectedId === type.id ? 'selected' : ''}>${prefix}${esc(type.name)}</option>`;

/** <option>s for a type filter, subtypes indented under their parent. */
export const typeOptions = (tree, selectedId) => tree
  .map(({ type, children }) => option(type, selectedId) + children.map((c) => option(c, selectedId, '&nbsp;&nbsp;› ')).join(''))
  .join('');

/** A type filter <select> bound to a data-change handler. */
export const typeFilter = (tree, selectedId, change) =>
  `<select data-change="${change}"><option value="">${t('types.allTypes')}</option>${typeOptions(tree, selectedId)}</select>`;
