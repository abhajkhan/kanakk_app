import { recordTags, tagKey } from './tags.js';
import { summarizeRecords } from './record-totals.js';
import { compareRecords } from './record-order.js';
import { dateRange } from './date-filter.js';
import { formatINR } from './format.js';

export const signedINR = amount => (amount < 0 ? '-' : '') + formatINR(amount);
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const localDate = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export function nextDate(value) {
  if (!validDate(value)) return '';
  const date = new Date(value + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
export function exportPreset(preset, { current = {}, last = '', now = new Date() } = {}) {
  if (preset === 'current') return { from: current.from || '', to: current.to || '' };
  if (preset === 'since') return { from: nextDate(last), to: localDate(now) };
  if (preset === 'month') return dateRange('month', '', '', now);
  if (preset === 'last-month') return {
    from: localDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    to: localDate(new Date(now.getFullYear(), now.getMonth(), 0)),
  };
  return { from: '', to: '' };
}
export function signedAmount(record) {
  const { net } = summarizeRecords([record]);
  return net;
}
// Use ledger precision consistently (including legacy fractional-cent imports).
export function reportTotals(records) {
  let income = 0, expense = 0;
  for (const record of records) {
    const cents = Math.round(signedAmount(record) * 100);
    if (cents < 0) expense -= cents;
    else income += cents;
  }
  return { income: income / 100, expense: expense / 100, net: (income - expense) / 100 };
}
export function filterExportRecords(records, { from = '', to = '', tags = new Set(), search = '', type = 'All', sort = 'date-desc' } = {}) {
  return records.filter(record => {
    if ((from || to) && (!validDate(record.date) || (from && record.date < from) || (to && record.date > to))) return false;
    if (type !== 'All' && record.tag !== type) return false;
    if (search && !(`${record.name || ''} ${record.notes || ''}`.toLowerCase().includes(search.toLowerCase()))) return false;
    const keys = recordTags(record).map(tagKey);
    return !tags.size || (keys.length ? keys.some(key => tags.has(key)) : tags.has(''));
  }).sort((a, b) => compareRecords(a, b, sort));
}
export function statementReport(records, from, to) {
  if (!validDate(from) || !validDate(to) || from > to) throw new Error('Choose a valid statement start and end date.');
  const undated = records.filter(record => !validDate(record.date)).length;
  if (undated) throw new Error(`${undated} record(s) have invalid dates. Correct them before reconciling a statement.`);
  const opening = reportTotals(records.filter(record => record.date < from)).net;
  const rows = filterExportRecords(records, { from, to, sort: 'date-asc' });
  const totals = reportTotals(rows);
  const closing = Number((opening + totals.net).toFixed(2));
  return { rows, opening, closing, ...totals };
}
// Divide each expense equally among its unique tags, allocating remainder paise
// deterministically. The donut and breakdown therefore reconcile without double counting.
export function spendBreakdown(records) {
  const totals = new Map();
  for (const record of records) {
    const paise = Math.max(0, -Math.round(signedAmount(record) * 100));
    if (!paise) continue;
    const names = new Map();
    for (const name of recordTags(record)) if (!names.has(tagKey(name))) names.set(tagKey(name), name.trim());
    if (!names.size) names.set('', 'Untagged');
    const parts = [...names].sort(([a], [b]) => a.localeCompare(b));
    parts.forEach(([key, name], index) => {
      const bucket = totals.get(key) || { name, paise: 0 };
      bucket.paise += Math.floor(paise / parts.length) + (index < paise % parts.length ? 1 : 0);
      totals.set(key, bucket);
    });
  }
  const sum = [...totals.values()].reduce((total, item) => total + item.paise, 0);
  return [...totals.values()].filter(item => item.paise > 0).sort((a, b) => b.paise - a.paise || a.name.localeCompare(b.name))
    .map(item => ({ name: item.name, amount: item.paise / 100, fraction: item.paise / sum }));
}
export function exportFilename(mode, sheet, from, to) {
  const safe = String(sheet || 'Sheet').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-').replace(/\s+/g, '-').slice(0, 80) || 'Sheet';
  const [label, ext] = { statement: ['Statement', 'pdf'], summary: ['Summary', 'png'], csv: ['Records', 'csv'] }[mode];
  return `Kanakk_${label}_${safe}_${from || 'all'}_to_${to || 'all'}.${ext}`;
}
