import { pad } from './dates.js';
import { currentLanguage, t } from './i18n.js';

/** 1:05:09 or 05:09 */
export function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** 1h 05m or 25m */
export function formatDuration(seconds) {
  const minutes = Math.round(seconds / 60), h = Math.floor(minutes / 60);
  return h ? `${h}h ${pad(minutes % 60)}m` : `${minutes}m`;
}

/** Number with a fixed count of decimals, using the current language's separators (300.7 / 300,7). */
const numberFormats = new Map();
function formatNumber(value, decimals) {
  const key = `${currentLanguage()}:${decimals}`;
  if (!numberFormats.has(key)) {
    numberFormats.set(key, new Intl.NumberFormat(currentLanguage(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
  }
  return numberFormats.get(key).format(value);
}

export const weekdayName = (d) => t('date.weekdays')[d.getDay()];
export const monthName = (d) => t('date.months')[d.getMonth()];

export const formatHours = (seconds) => `${formatNumber(seconds / 3600, 1)} h`;
export const formatTime = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export const formatLongDay = (d) => t('date.long', { weekday: weekdayName(d), day: d.getDate(), month: monthName(d), year: d.getFullYear() });
export const formatMonthYear = (d) => t('date.monthYear', { month: monthName(d), year: d.getFullYear() });
export const formatDateTime = (d) => `${formatLongDay(d)} ${formatTime(d)}`;
export const formatPercent = (part, whole) => `${whole ? Math.round((part / whole) * 100) : 0}%`;

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${formatNumber(bytes / 1024, 1)} KB`;
  return `${formatNumber(bytes / 1048576, 1)} MB`;
}
