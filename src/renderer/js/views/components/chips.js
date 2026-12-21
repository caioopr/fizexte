import { esc, list } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

const NO_TYPE_COLOR = '#8c8c8c';

export const chip = ({ label, color }) => `<span class="chip" style="--c:${color}">${esc(label)}</span>`;

/** Type chips; `chips` is [{ label, color }]. */
export const chips = (items) => list(items, chip, chip({ label: t('focus.noType'), color: NO_TYPE_COLOR }));

export const dot = (color) => `<span class="dot" style="--c:${color}"></span>`;
