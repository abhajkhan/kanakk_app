import { state } from '../state.js';
import { addDoc, userCol } from '../services/firebase.js';
import { mutateSheetTags } from '../services/sheet-tags.js';
import { addTags, recordTags, tagKey } from '../utils/tags.js';
import { showToast } from '../ui/feedback.js';
import { todayISO } from '../utils/format.js';
import { parseExpenseCSV, quoteCSVField } from '../utils/csv.js';
import { recordWriteTimestamps } from '../utils/record-order.js';

async function handleCSVImport(event) {
  const file = event.target.files[0];
  const uid = state.currentUser?.uid;
  const sheetId = state.activeSheetId;
  if (!file || !uid || !sheetId) return;
  try {
    const records = parseExpenseCSV(await file.text());
    if (!records.length) { showToast('CSV is empty'); return; }
    if (state.currentUser?.uid !== uid) throw new Error('Account changed');
    const expenses = userCol('expenses');
    const additions = records.flatMap(record => recordTags(record).map(name => ({ name, color: 'gray' })));
    // Capture the target sheet once, even when switching sheets during import.
    const catalogue = additions.length ? await mutateSheetTags(sheetId, previous => addTags(previous, additions)) : [];
    const canonical = new Map(catalogue.map(tag => [tagKey(tag.name), tag.name]));
    let count = 0;
    for (const record of records) {
      if (state.currentUser?.uid !== uid || !state.sheets.some(sheet => sheet.id === sheetId)) throw new Error('Import target no longer available');
      await addDoc(expenses, {
        ...record,
        sheetId,
        categories: [...new Set(recordTags(record).map(name => canonical.get(tagKey(name)) || name))],
        ...recordWriteTimestamps(null),
      });
      count++;
    }
    showToast(`Imported ${count} records`);
  } finally {
    event.target.value = '';
  }
}

function exportCSV() {
  const sheet = state.sheets.find(s => s.id === state.activeSheetId);
  const sheetName = (sheet ? sheet.name : 'Expenses').replace(/[^a-z0-9]+/gi, '_');
  const header = 'Name,Amount,Tags,Date,Type,Notes';
  const rows = state.filteredRecords.map(r => {
    const dmy = r.date.split('-').reverse().join('/');
    const amt = `${r.amount < 0 ? '-' : ''}₹${Math.abs(r.amount).toFixed(2)}`;
    return [r.name, amt, recordTags(r).join(', '), dmy, r.tag, r.notes || ''].map(quoteCSVField).join(',');
  });
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sheetName}_${todayISO()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('CSV exported');
}

export { handleCSVImport, exportCSV };
