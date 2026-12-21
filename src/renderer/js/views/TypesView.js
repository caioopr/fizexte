import { esc, list } from '../lib/dom.js';
import { formatHours } from '../lib/format.js';
import { countOf, t } from '../lib/i18n.js';
import { pager } from './components/pager.js';

const subtypeRow = (s) => `<li style="--c:${s.color}">
    <span class="dot"></span><span class="sub-name">${esc(s.name)}</span>
    <span class="muted tiny">${countOf('timers', s.timerCount)}</span><b>${formatHours(s.seconds)}</b>
    <button class="mini-btn" data-action="types.edit" data-id="${s.id}">${t('common.edit')}</button>
    <button class="mini-btn danger-ghost" data-action="types.remove" data-id="${s.id}" title="${t('common.delete')}">×</button>
  </li>`;

const typeCard = (type) => `<section class="card type-card" style="--c:${type.color}">
    <div class="type-top">
      <div class="type-swatch"></div>
      <div class="type-body">
        <h3>${esc(type.name)}</h3>
        <div class="muted tiny">${countOf('timers', type.timerCount)} · ${countOf('sessions', type.sessionCount)}${type.subtypes.length ? ` · ${t('types.inclSubtypes')}` : ''}</div>
      </div>
      <div class="big-num">${formatHours(type.seconds)}</div>
    </div>
    <ul class="subtypes scroll-area" data-scroll="subtypes-${type.id}">${list(type.subtypes, subtypeRow)}</ul>
    <div class="row">
      <button data-action="types.createSubtype" data-id="${type.id}">${t('types.newSubtype')}</button>
      <span class="spacer"></span>
      <button data-action="types.edit" data-id="${type.id}">${t('common.edit')}</button>
      <button class="danger-ghost" data-action="types.remove" data-id="${type.id}">${t('common.delete')}</button>
    </div>
  </section>`;

export const typesView = ({ cards, page }) => `<div class="page-head"><h1>${t('types.title')}</h1>
    <button class="primary" data-action="types.create">${t('types.new')}</button></div>
  <div class="type-grid">${list(cards, typeCard, `<p class="muted">${t('types.empty')}</p>`)}</div>
  ${pager(page, 'types.page')}`;
