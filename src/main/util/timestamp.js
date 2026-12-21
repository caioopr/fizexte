'use strict';

const pad = (n) => String(n).padStart(2, '0');

/** Local date, e.g. 2026-12-20 */
const dateStamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Local date and time, safe for file names, e.g. 2026-12-20_214506 */
const fileStamp = (d = new Date()) => `${dateStamp(d)}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;

module.exports = { pad, dateStamp, fileStamp };
