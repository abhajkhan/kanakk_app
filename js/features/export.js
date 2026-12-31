import { state } from '../state.js';
import { getFilterTags } from '../services/sheet-tags.js';
import { dateRange } from '../utils/date-filter.js';
import { todayISO } from '../utils/format.js';
import { tagKey, recordTags } from '../utils/tags.js';
import { exportPreset, filterExportRecords, statementReport, signedINR, exportFilename, validDate, reportTotals } from '../utils/export-report.js';
import { getLastStatementDate, rememberStatementDate } from '../utils/export-preference.js';
import { makeCSV } from '../utils/export-csv.js';
import { renderStatement, renderSummary } from '../export/render.js';
import { showToast } from '../ui/feedback.js';

const el = id => document.getElementById(id);
let session = null, prepared = null, revision = 0, pending = false;
function active() {
  return !!session && state.expensesReady && el('exportModal').open && session.uid === state.currentUser?.uid && session.sheetId === state.activeSheetId;
}
function invalidate() {
  revision++; prepared = null; pending = false;
  el('exportDownload').disabled = true;
  el('exportShare').disabled = true;
  el('exportConfirmSaved').hidden = true;
  el('exportStatus').textContent = '';
}
function closeExportModal() {
  invalidate(); session = null;
  el('exportModal').close();
}
function openExportModal() {
  const sheet = state.sheets.find(item => item.id === state.activeSheetId);
  if (!sheet || !state.currentUser || !state.expensesReady) { showToast('Wait for your sheet to finish loading.'); return; }
  const records = state.allExpenses.filter(record => record.sheetId === sheet.id);
  const range = dateRange(state.dateFilterMode, el('dateFromInput').value, el('dateToInput').value);
  session = {
    uid: state.currentUser.uid, sheetId: sheet.id, sheetName: sheet.name || 'Sheet',
    records, snapshot: state.allExpenses, fromCache: state.expensesFromCache,
    current: { ...range, tags: new Set(state.activeTagFilters), search: el('searchInput').value.trim(), type: el('typeFilter').value, sort: el('sortSelect').value },
    tags: new Set(state.activeTagFilters), catalog: getFilterTags().map(item => item.name),
  };
  if (records.some(record => !recordTags(record).length)) session.catalog.push('');
  el('exportSheet').textContent = session.sheetName;
  el('exportMode').value = 'summary';
  el('exportPreset').value = 'current';
  el('exportModal').showModal();
  setExportPreset();
}
function syncPresetOptions() {
  const date = getLastStatementDate(session.uid, session.sheetId);
  const option = el('exportSince');
  option.disabled = el('exportMode').value !== 'statement' || !date;
  option.textContent = date ? 'Since last export (' + date + ')' : 'Since last export (none yet)';
  if (option.disabled && el('exportPreset').value === 'since') el('exportPreset').value = 'current';
}
function setExportMode() {
  if (!active()) return;
  syncPresetOptions();
  setExportPreset();
}
function setExportPreset() {
  if (!active()) return;
  syncPresetOptions();
  const preset = el('exportPreset').value;
  const mode = el('exportMode').value;
  if (preset !== 'custom') {
    const range = exportPreset(preset, { current: session.current, last: getLastStatementDate(session.uid, session.sheetId) });
    if (mode === 'statement' && preset === 'month') range.to = todayISO();
    if (mode === 'statement' && preset === 'current') {
      const dates = session.records.map(record => record.date).filter(validDate).sort();
      range.from ||= dates[0] || range.to || todayISO();
      range.to ||= [todayISO(), dates.at(-1) || '', range.from].sort().at(-1);
      if (state.dateFilterMode === 'month') range.to = todayISO();
    }
    el('exportFrom').value = range.from || '';
    el('exportTo').value = range.to || '';
  }
  session.tags = preset === 'current' ? new Set(session.current.tags) : new Set();
  updateExportPreview();
}
function setExportDate() {
  if (!active()) return;
  el('exportPreset').value = 'custom';
  updateExportPreview();
}
function toggleExportTag(_, button) {
  if (!active()) return;
  const key = button.dataset.value;
  if (session.tags.has(key)) session.tags.delete(key);
  else session.tags.add(key);
  updateExportPreview();
}
function buildReport() {
  const mode = el('exportMode').value, preset = el('exportPreset').value;
  const from = el('exportFrom').value, to = el('exportTo').value;
  if (preset === 'current' && session.current.message) throw new Error('Complete the Table date filter or choose a different export range.');
  if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) throw new Error('Choose a valid date range.');
  if (preset === 'since' && (!from || !to)) throw new Error('No previous statement date.');
  let report, filterLabel = '';
  if (mode === 'statement') {
    report = statementReport(session.records, from, to);
  } else {
    const current = preset === 'current' ? session.current : {};
    const rows = filterExportRecords(session.records, { from, to, tags: session.tags, search: current.search, type: current.type, sort: session.current.sort });
    report = { rows, ...reportTotals(rows) };
    filterLabel = [session.tags.size ? 'Tags: ' + session.catalog.filter(name => session.tags.has(tagKey(name))).map(name => name || 'Untagged').join(', ') : '', current.type && current.type !== 'All' ? current.type + ' only' : '', current.search ? 'Search: ' + current.search : ''].filter(Boolean).join(' · ');
  }
  const period = from && to ? from + ' – ' + to : from ? 'From ' + from : to ? 'Through ' + to : 'All time';
  return { ...report, mode, from, to, sheetName: session.sheetName, period, filterLabel };
}
function updateExportPreview() {
  if (!active()) return;
  invalidate();
  const mode = el('exportMode').value, statement = mode === 'statement';
  el('exportTagSection').hidden = statement;
  const chips = el('exportTags');
  chips.replaceChildren();
  if (!statement) for (const name of session.catalog) {
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.click = 'toggleExportTag'; button.dataset.value = tagKey(name);
    button.className = 'export-chip'; button.textContent = name || 'Untagged';
    button.setAttribute('aria-pressed', String(session.tags.has(tagKey(name))));
    chips.append(button);
  }
  el('exportHint').textContent = statement
    ? 'Full-sheet reconciliation. Search, type and tag filters do not apply to statements.'
    : el('exportPreset').value === 'current' ? 'Matches Table search and type filters. Tags can be adjusted here.' : 'Uses your selected date range and tags.';
  if (statement && el('exportTo').value > todayISO()) el('exportHint').textContent += ' A future end date will not be remembered.';
  el('exportCacheWarning').hidden = !session.fromCache;
  el('exportPreview').replaceChildren();
  el('exportGenerate').disabled = false;
  try {
    const report = buildReport();
    el('exportCount').textContent = report.rows.length + ' matching records';
    const values = statement
      ? [['Opening Balance', report.opening], ['Period Spent', report.expense], ['Closing Balance', report.closing], ['Period Income', report.income]]
      : [['Income', report.income], ['Expense', report.expense], ['Net Balance', report.net]];
    for (const [label, amount] of values) {
      const card = document.createElement('div');
      const caption = document.createElement('small'), value = document.createElement('strong');
      caption.textContent = label; value.textContent = signedINR(amount);
      card.append(caption, value); el('exportPreview').append(card);
    }
  } catch (error) {
    el('exportCount').textContent = error.message; el('exportGenerate').disabled = true;
  }
}
async function generateExport() {
  if (!active() || pending) return;
  if (session.snapshot !== state.allExpenses) {
    el('exportStatus').textContent = 'Records changed while this preview was open. Close and reopen Export to refresh.';
    return;
  }
  const token = ++revision, captured = session;
  const report = buildReport();
  pending = true; prepared = null;
  el('exportDownload').disabled = true; el('exportShare').disabled = true;
  el('exportConfirmSaved').hidden = true; el('exportGenerate').disabled = true;
  el('exportStatus').textContent = 'Preparing your report…';
  try {
    const blob = report.mode === 'statement' ? await renderStatement(report)
      : report.mode === 'summary' ? await renderSummary(report)
      : new Blob(['\uFEFF', makeCSV(report.rows)], { type: 'text/csv;charset=utf-8' });
    if (!active() || token !== revision || session !== captured) return;
    const filename = exportFilename(report.mode, report.sheetName, report.from, report.to);
    const file = new File([blob], filename, { type: blob.type });
    prepared = { file, report, context: captured };
    el('exportDownload').disabled = false;
    el('exportShare').disabled = false;
    const canShare = supportsShare(file);
    el('exportShare').textContent = canShare ? 'Share' : 'Share / download';
    el('exportStatus').textContent = 'Ready · ' + filename;
  } catch (error) {
    if (token === revision && active()) el('exportStatus').textContent = error.message || 'Could not generate report.';
  } finally {
    if (token === revision && active()) { pending = false; el('exportGenerate').disabled = false; }
  }
}
function supportsShare(file) {
  try { return typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] }) === true; } catch { return false; }
}
function currentFile() {
  if (!active() || !prepared || prepared.context !== session) return null;
  if (session.snapshot !== state.allExpenses) {
    invalidate(); el('exportStatus').textContent = 'Records changed. Close and reopen Export to refresh.'; return null;
  }
  return prepared;
}
function canRemember(item) {
  return item.report.mode === 'statement' && !item.context.fromCache && item.report.to <= todayISO();
}
function markStatement(item) {
  if (!canRemember(item) || !active() || item.context !== session || session.snapshot !== state.allExpenses) return;
  rememberStatementDate(item.context.uid, item.context.sheetId, item.report.to);
  syncPresetOptions();
  el('exportConfirmSaved').hidden = true;
  el('exportStatus').textContent = 'Statement date saved through ' + item.report.to + ' on this device.';
}
function downloadExport() {
  const item = currentFile();
  if (!item) return;
  const url = URL.createObjectURL(item.file), a = document.createElement('a');
  a.href = url; a.download = item.file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  el('exportStatus').textContent = 'Download requested. Check your downloads.' + (item.report.mode === 'statement' && item.report.to > todayISO() ? ' Future period ends are not remembered.' : '');
  // Browsers cannot tell us whether the user actually saved the file.
  el('exportConfirmSaved').hidden = !canRemember(item);
}
function confirmExportSaved() {
  const item = currentFile();
  if (item) markStatement(item);
}
async function shareExport() {
  const item = currentFile();
  if (!item) return;
  if (!supportsShare(item.file)) { downloadExport(); return; }
  try {
    await navigator.share({ files: [item.file], title: item.file.name });
    if (!active() || item !== prepared) return;
    el('exportStatus').textContent = 'Shared successfully.' + (item.report.mode === 'statement' && item.report.to > todayISO() ? ' Future period ends are not remembered.' : '');
    markStatement(item);
  } catch (error) {
    if (!active() || item !== prepared) return;
    el('exportStatus').textContent = error.name === 'AbortError' ? 'Share cancelled.' : 'Sharing failed. You can download the file instead.';
  }
}
export { openExportModal, closeExportModal, setExportMode, setExportPreset, setExportDate, toggleExportTag, generateExport, downloadExport, shareExport, confirmExportSaved };

export function discardExportSession() { invalidate(); session = null; }
