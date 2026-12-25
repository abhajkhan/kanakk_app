import { state } from '../state.js';
import { setDoc, addDoc, userCol, userDoc } from '../services/firebase.js';
import { showToast } from '../ui/feedback.js';
import { todayISO } from '../utils/format.js';
import { parseCSVLine, parseNotionDate } from '../utils/csv.js';

function handleCSVImport(event) {
  const file = event.target.files[0];
  if (!file || !state.currentUser || !state.activeSheetId) return;
  const reader = new FileReader();
  reader.onload = async (e) => {
    const lines = e.target.result.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim().length > 0);
    if (lines.length < 2) { showToast('CSV is empty'); return; }

    const headers = parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
    const idxName = headers.findIndex(h => h === 'name');
    const idxAmount = headers.findIndex(h => h.startsWith('amount'));
    const idxCat = headers.findIndex(h => h.startsWith('category'));
    const idxDate = headers.findIndex(h => h.startsWith('date'));
    const idxTags = headers.findIndex(h => h.startsWith('tag'));

    let count = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCSVLine(lines[i]);
      const name = (cols[idxName] || '').trim() || 'Untitled';
      let amt = parseFloat((cols[idxAmount] || '0').replace(/[₹,\s]/g, ''));
      if (isNaN(amt)) amt = 0;
      const rawTag = (cols[idxTags] || '').trim().toLowerCase();
      const tag = rawTag === 'income' || (amt > 0 && rawTag !== 'expense') ? 'Income' : 'Expense';
      const rawCats = (cols[idxCat] || '').split(',').map(s => s.trim()).filter(Boolean);

      for (const cName of rawCats) {
        if (!state.categories.some(c => c.name.toLowerCase() === cName.toLowerCase())) {
          await setDoc(userDoc('categories', cName.toLowerCase().replace(/[^a-z0-9]/g, '_')), { name: cName, color: 'gray' });
        }
      }

      await addDoc(userCol('expenses'), {
        sheetId: state.activeSheetId,
        name,
        amount: tag === 'Expense' ? -Math.abs(amt) : Math.abs(amt),
        categories: rawCats.length ? rawCats : ['Others'],
        date: parseNotionDate(cols[idxDate]),
        tag,
        notes: '',
        updatedAt: Date.now(),
      });
      count++;
    }
    showToast(`Imported ${count} records`);
    event.target.value = '';
  };
  reader.readAsText(file);
}

function exportCSV() {
  const sheet = state.sheets.find(s => s.id === state.activeSheetId);
  const sheetName = (sheet ? sheet.name : 'Expenses').replace(/[^a-z0-9]+/gi, '_');
  const header = 'Name,Amount ,Category ,Date,Tags,Notes';
  const rows = state.filteredRecords.map(r => {
    const dmy = r.date.split('-').reverse().join('/');
    const amt = `${r.amount < 0 ? '-' : ''}₹${Math.abs(r.amount).toFixed(2)}`;
    const cats = `"${(r.categories || []).join(', ')}"`;
    const safeName = `"${String(r.name).replace(/"/g, '""')}"`;
    const safeNotes = `"${String(r.notes || '').replace(/"/g, '""')}"`;
    return `${safeName},"${amt}",${cats},${dmy},${r.tag},${safeNotes}`;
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
