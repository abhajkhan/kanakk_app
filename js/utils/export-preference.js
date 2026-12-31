// Account and sheet scoped, on this device only. Store the covered period end,
// not the day the file was generated. Older re-exports cannot regress the cursor.
import { validDate } from './export-report.js';
const key = (uid, sheetId) => `kanakk:lastStatementDate:${encodeURIComponent(uid)}:${encodeURIComponent(sheetId)}`;
const memory = new Map();
export function getLastStatementDate(uid, sheetId) {
  if (!uid || !sheetId) return '';
  const id = key(uid, sheetId);
  let saved = '';
  try { saved = globalThis.localStorage?.getItem(id) || ''; } catch { /* storage blocked */ }
  return [saved, memory.get(id)].filter(validDate).sort().at(-1) || '';
}
export function rememberStatementDate(uid, sheetId, date) {
  if (!uid || !sheetId || !validDate(date)) return;
  const latest = [date, getLastStatementDate(uid, sheetId)].sort().at(-1);
  const id = key(uid, sheetId);
  memory.set(id, latest);
  try { globalThis.localStorage?.setItem(id, latest); } catch { /* session fallback */ }
}
