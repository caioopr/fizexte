export const pad = (n) => String(n).padStart(2, '0');

export const DAY_MS = 86400000;

/** Local calendar day as YYYY-MM-DD. */
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDayKey = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // weeks start on Monday
export const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
export const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
export const startOfYear = (d) => new Date(d.getFullYear(), 0, 1);
