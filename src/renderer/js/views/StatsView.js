import { esc, list } from '../lib/dom.js';
import { formatDuration, formatHours, formatLongDay, formatPercent } from '../lib/format.js';
import { addDays } from '../lib/dates.js';
import { countOf, t } from '../lib/i18n.js';
import { dot } from './components/chips.js';
import { tree } from './components/tree.js';

const nothingYet = () => `<p class="muted">${t('common.nothingYet')}</p>`;

const toolbar = ({ periods, filters, typeFilter }) => `<div class="toolbar">
    <div class="pills">${periods.map((key) =>
      `<button class="pill ${filters.period === key ? 'active' : ''}" data-action="stats.period" data-id="${key}">${t(`stats.periods.${key}`)}</button>`).join('')}</div>
    ${filters.period === 'custom' ? `<div class="row">
      <input type="date" data-change="stats.from" value="${filters.from}"> → <input type="date" data-change="stats.to" value="${filters.to}">
    </div>` : ''}
    ${typeFilter}
    <label class="check"><input type="checkbox" data-change="stats.abandoned" ${filters.includeAbandoned ? 'checked' : ''}> ${t('stats.countAbandoned')}</label>
  </div>`;

const statCard = (title, value, note) =>
  `<div class="card stat"><div class="muted">${title}</div><div class="big-num">${value}</div><div class="tiny muted">${note}</div></div>`;

const summaryCards = (s) => `<div class="stat-cards">
    ${statCard(t('stats.timeFocused'), formatHours(s.total), formatDuration(s.total))}
    ${statCard(t('stats.sessions'), s.count, t('stats.completedGivenUp', { completed: s.completed, abandoned: s.abandoned }))}
    ${statCard(t('stats.avgSession'), formatDuration(s.average), s.best ? t('stats.best', { title: s.best.title, duration: formatDuration(s.best.seconds) }) : '&nbsp;')}
    ${statCard(t('stats.tasksDone'), `${s.tasksDone}<span class="muted small">/${s.tasksTotal}</span>`, t('stats.completion', { percent: formatPercent(s.tasksDone, s.tasksTotal) }))}
  </div>`;

const bar = (b, i, s) => {
  const tooltip = [`${b.title}: ${formatDuration(b.seconds)}`, ...b.segments.map((seg) => `${seg.label}: ${formatDuration(seg.seconds)}`)].join('\n');
  return `<div class="bar-col" title="${esc(tooltip)}">
      <div class="bar-stack" style="height:${(b.seconds / s.peakSeconds) * 100}%">
        ${b.segments.map((seg) => `<div style="flex:${seg.seconds};background:${seg.color}"></div>`).join('')}
      </div>
      <div class="bar-label">${i % s.labelEvery === 0 ? b.label : ''}</div>
    </div>`;
};

const timeline = (s) => `<section class="card">
    <h3>${t('stats.overTime')}</h3>
    ${s.total ? `<div class="chart">${s.bars.map((b, i) => bar(b, i, s)).join('')}</div>
      <div class="legend">
        ${s.legend.map((l) => `<span>${dot(l.color)}${esc(l.label)}</span>`).join('')}
        <span class="muted">· ${t('stats.peak', { duration: formatDuration(s.peakSeconds) })}${s.multiType ? ` · ${t('stats.coloredByFirst')}` : ''}</span>
      </div>` : `<p class="muted">${t('stats.noTime')}</p>`}
  </section>`;

const typeRow = (r, total, max) => `<div class="hbar ${r.depth ? 'sub' : ''}">
    <div class="hbar-label">${dot(r.color)}${r.depth ? '› ' : ''}${esc(r.name)}</div>
    <div class="hbar-track"><div style="width:${(r.seconds / max) * 100}%;--c:${r.color}"></div></div>
    <div class="hbar-val">${formatHours(r.seconds)} <span class="muted tiny">${formatPercent(r.seconds, total)}</span></div>
  </div>`;

const byType = (s) => {
  const max = Math.max(1, ...s.typeRows.map((r) => r.seconds));
  return `<section class="card">
      <h3>${t('stats.byType')}</h3>
      <div class="stat-list scroll-area" data-scroll="stats-types">${list(s.typeRows, (r) => typeRow(r, s.total, max), nothingYet())}</div>
      ${s.multiType ? `<p class="muted tiny note">${t('stats.multiTypeNote')}</p>` : ''}
    </section>`;
};

const byTimer = (s) => `<section class="card">
    <h3>${t('stats.byTimer')}</h3>
    ${s.timerRows.length ? `<div class="stat-list scroll-area" data-scroll="stats-timers"><table class="table compact"><tbody>${s.timerRows.map((row) => `<tr>
        <td>${dot(row.color)}${esc(row.name)}</td><td>${row.count}×</td><td class="right">${formatDuration(row.seconds)}</td>
      </tr>`).join('')}</tbody></table></div>` : nothingYet()}
  </section>`;

const treeTooltip = (tr) => `${tr.date}\n${tr.title} · ${formatDuration(tr.seconds)}${tr.withered ? ` · ${t('stats.gaveUp')}` : ''}`;

const forest = (s) => `<section class="card">
    <h3>${t('stats.forest')} <span class="muted tiny">${t('stats.trees', { count: s.trees })}${s.forestTruncated ? ` ${t('stats.showing', { count: s.forest.length })}` : ''}</span></h3>
    <div class="forest scroll-area" data-scroll="forest">${list(s.forest,
      (tr) => tree({ growth: tr.growth, color: tr.color, withered: tr.withered, size: 'mini', title: treeTooltip(tr) }),
      `<p class="muted">${t('stats.forestEmpty')}</p>`)}</div>
  </section>`;

export const statsView = (vm) => {
  const { stats: s, filterLabel } = vm;
  return `<div class="page-head"><h1>${t('stats.title')}</h1>
      <div class="muted">${t('stats.allTime')} <b>${formatHours(s.allTime)}</b> · ${countOf('sessions', s.allTimeSessions)}</div></div>
    ${toolbar(vm)}
    <div class="muted tiny range-label">${formatLongDay(s.from)} – ${formatLongDay(addDays(s.to, -1))}${filterLabel ? ` · ${t('stats.only', { label: esc(filterLabel) })}` : ''}</div>
    ${summaryCards(s)}
    ${timeline(s)}
    <div class="two-col">${byType(s)}${byTimer(s)}</div>
    ${forest(s)}`;
};
