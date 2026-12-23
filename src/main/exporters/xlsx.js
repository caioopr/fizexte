'use strict';
// Builds an .xlsx workbook (Office Open XML) by hand: a zip of XML parts.
const { zip } = require('./zip');
const {
  prepare, localDate, round, hoursOf, taskSummary, column, statusLabel, modeLabel, roundLabel, yesNo,
} = require('./prepare');
const { t } = require('../i18n');

const header = (...keys) => keys.map(column);

/* ───────── typed cell values ───────── */
const dateTime = (iso) => ({ kind: 'dateTime', value: iso });
const day = (date) => ({ kind: 'day', value: date });
const decimal = (n) => ({ kind: 'decimal', value: n });

/** Indexes into <cellXfs> in STYLES_XML. */
const STYLE = { header: 1, dateTime: 2, decimal: 3, day: 4 };

const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="yyyy-mm-dd hh:mm"/><numFmt numFmtId="165" formatCode="0.00"/><numFmt numFmtId="166" formatCode="yyyy-mm-dd"/></numFmts>
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="166" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const NS = {
  main: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  rel: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  pkgRel: 'http://schemas.openxmlformats.org/package/2006/relationships',
  types: 'http://schemas.openxmlformats.org/package/2006/content-types',
  ct: 'application/vnd.openxmlformats-officedocument.spreadsheetml',
};
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

const escapeXml = (text) => String(text)
  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function columnName(index) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** Excel stores dates as days since 1899-12-30, in local time. */
const excelSerial = (date) => (date.getTime() - date.getTimezoneOffset() * 60000) / 86400000 + 25569;

/** Returns the cell XML and the text width it needs. */
function renderCell(ref, value, isHeader) {
  if (isHeader) return { xml: `<c r="${ref}" t="inlineStr" s="${STYLE.header}"><is><t>${escapeXml(value)}</t></is></c>`, width: String(value).length };
  if (typeof value === 'number') return { xml: `<c r="${ref}"><v>${value}</v></c>`, width: String(value).length };
  switch (value.kind) {
    case 'dateTime': return { xml: `<c r="${ref}" s="${STYLE.dateTime}"><v>${excelSerial(new Date(value.value))}</v></c>`, width: 16 };
    case 'day': return { xml: `<c r="${ref}" s="${STYLE.day}"><v>${Math.round(excelSerial(value.value))}</v></c>`, width: 10 };
    case 'decimal': return { xml: `<c r="${ref}" s="${STYLE.decimal}"><v>${value.value}</v></c>`, width: value.value.toFixed(2).length };
    default: return { xml: `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`, width: String(value).length };
  }
}

function worksheetXml(rows) {
  const widths = [];
  const body = rows.map((row, r) => {
    const cells = row.map((value, c) => {
      if (value == null || value === '') return '';
      const { xml, width } = renderCell(`${columnName(c)}${r + 1}`, value, r === 0);
      widths[c] = Math.max(widths[c] || 8, Math.min(60, width + 2));
      return xml;
    });
    return `<row r="${r + 1}">${cells.join('')}</row>`;
  }).join('');
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const frozenHeader = '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>';
  return `${XML_HEAD}<worksheet xmlns="${NS.main}">${frozenHeader}${cols ? `<cols>${cols}</cols>` : ''}<sheetData>${body}</sheetData></worksheet>`;
}

/* ───────── sheet contents ───────── */
function buildSheets(snapshot) {
  const { orderedTypes, label, sessions, timers, taskList, hasType } = prepare(snapshot);

  const sessionRows = [header('start', 'end', 'timer', 'types', 'mode', 'status', 'plannedMin', 'durationMin', 'durationH', 'tasksDone', 'tasksTotal', 'tasks', 'round'),
    ...sessions.map((s) => [dateTime(s.startedAt), dateTime(s.endedAt), s.timerName, s.labels.join('; '), modeLabel(s.mode), statusLabel(s.status),
      s.plannedSec ? round(s.plannedSec / 60, 1) : '', round(s.durationSec / 60, 1), decimal(round(s.durationSec / 3600, 2)),
      s.tasks.filter((t) => t.done).length, s.tasks.length, taskSummary(s.tasks), roundLabel(s)])];

  const taskRows = [header('sessionStart', 'timer', 'types', 'task', 'done'),
    ...sessions.flatMap((s) => s.tasks.map((task) => [dateTime(s.startedAt), s.timerName, s.labels.join('; '), task.text, yesNo(task.done)]))];

  const byDay = new Map();
  for (const s of sessions) {
    const start = new Date(s.startedAt);
    const key = localDate(start);
    if (!byDay.has(key)) byDay.set(key, { date: new Date(start.getFullYear(), start.getMonth(), start.getDate()), sessions: [] });
    byDay.get(key).sessions.push(s);
  }
  const dailyRows = [header('date', 'sessions', 'completed', 'hours'),
    ...[...byDay.values()].map(({ date, sessions: list }) => [day(date), list.length, list.filter((s) => s.status === 'completed').length, decimal(hoursOf(list))])];

  const typeRows = [header('type', 'parent', 'color', 'sessions', 'hoursInclSubtypes'),
    ...orderedTypes.map((t) => {
      const list = sessions.filter((s) => hasType(s, t.id));
      const parent = orderedTypes.find((p) => p.id === t.parentId);
      return [label(t.id), parent?.name || '', t.color, list.length, decimal(hoursOf(list))];
    })];

  const timerRows = [header('timer', 'types', 'mode', 'minutes', 'sessions', 'hours', 'rounds', 'restMin'),
    ...timers.map((timer) => {
      const list = sessions.filter((s) => s.timerId === timer.id);
      const rounds = timer.mode === 'countdown' ? timer.rounds || 1 : '';
      return [timer.name, timer.typeIds.map((id) => label(id)).join('; '), modeLabel(timer.mode),
        timer.mode === 'countdown' ? timer.minutes : '', list.length, decimal(hoursOf(list)),
        rounds, rounds > 1 ? timer.restMinutes : ''];
    })];

  const taskListRows = [header('task', 'done', 'created'),
    ...taskList.map((task) => [task.text, yesNo(task.done), task.createdAt ? dateTime(task.createdAt) : ''])];

  const sheet = (key) => t(`main.export.sheets.${key}`);
  return [[sheet('sessions'), sessionRows], [sheet('tasks'), taskRows], [sheet('daily'), dailyRows], [sheet('types'), typeRows], [sheet('timers'), timerRows], [sheet('taskList'), taskListRows]];
}

/* ───────── package parts ───────── */
function packageParts(sheets) {
  const sheetNumbers = sheets.map((_, i) => i + 1);
  return [
    ['[Content_Types].xml', `${XML_HEAD}<Types xmlns="${NS.types}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${NS.ct}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${NS.ct}.styles+xml"/>${sheetNumbers.map((n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${NS.ct}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${XML_HEAD}<Relationships xmlns="${NS.pkgRel}"><Relationship Id="rId1" Type="${NS.rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${XML_HEAD}<workbook xmlns="${NS.main}" xmlns:r="${NS.rel}"><sheets>${sheets.map(([name], i) => `<sheet name="${escapeXml(name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${XML_HEAD}<Relationships xmlns="${NS.pkgRel}">${sheetNumbers.map((n) => `<Relationship Id="rId${n}" Type="${NS.rel}/worksheet" Target="worksheets/sheet${n}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${NS.rel}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', STYLES_XML],
    ...sheets.map(([, rows], i) => [`xl/worksheets/sheet${i + 1}.xml`, worksheetXml(rows)]),
  ];
}

/** Workbook with sheets: Sessions, Tasks, Daily, Types, Timers, Task list (named in the current language). */
function toXlsx(snapshot) {
  const parts = packageParts(buildSheets(snapshot));
  return zip(parts.map(([name, xml]) => ({ name, data: Buffer.from(xml, 'utf8') })));
}

module.exports = { toXlsx };
