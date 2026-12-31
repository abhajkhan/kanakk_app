import { todayISO } from './format.js';

function parseCSVLine(line) {
  const result = [];
  let current = '', inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current); current = '';
    } else current += ch;
  }
  result.push(current);
  return result;
}

function parseNotionDate(str) {
  const clean = (str || '').trim();
  const dmy = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;
  return todayISO();
}

export { parseCSVLine, parseNotionDate };

// New exports use Tags + Type; legacy exports use Category + Tags (type).
export function parseExpenseCSV(text) {
  const lines = splitCSVRecords(text.replace(/^\uFEFF/, ''));
  if (lines.length < 2) return [];
  const headers = parseCSVLine(lines[0]).map(header => header.trim().toLowerCase());
  const column = predicate => headers.findIndex(predicate);
  const nameIndex = column(h => h === 'name');
  const amountIndex = column(h => h.startsWith('amount'));
  const dateIndex = column(h => h.startsWith('date'));
  const notesIndex = column(h => h === 'notes');
  const legacyCategoryIndex = column(h => h.startsWith('category') || h === 'categories');
  const typeIndex = column(h => h === 'type' || h === 'transaction type');
  const tagsIndex = column(h => h === 'tags' || h === 'tag');
  if (nameIndex < 0 || amountIndex < 0) throw new Error('CSV requires Name and Amount columns');
  const classificationIndex = typeIndex >= 0 ? typeIndex : (legacyCategoryIndex >= 0 ? tagsIndex : -1);
  const labelsIndex = legacyCategoryIndex >= 0 ? legacyCategoryIndex : tagsIndex;
  return lines.slice(1).map(line => {
    const cols = parseCSVLine(line);
    const rawAmount = parseFloat((cols[amountIndex] || '0').replace(/[₹,\s]/g, ''));
    const amount = Number.isFinite(rawAmount) ? rawAmount : 0;
    const type = (cols[classificationIndex] || '').trim().toLowerCase();
    const tag = type === 'income' || (amount > 0 && type !== 'expense') ? 'Income' : 'Expense';
    return {
      name: (cols[nameIndex] || '').trim() || 'Untitled',
      amount: tag === 'Expense' ? -Math.abs(amount) : Math.abs(amount),
      categories: (cols[labelsIndex] || '').split(',').map(name => name.trim()).filter(Boolean),
      date: parseNotionDate(cols[dateIndex]),
      tag,
      notes: cols[notesIndex] || '',
    };
  });
}

export function quoteCSVField(value) {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}

// Split on newlines outside quoted fields, preserving notes with line breaks.
export function splitCSVRecords(text) {
  const lines = [];
  let start = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else quoted = !quoted;
    } else if (text[i] === '\n' && !quoted) {
      const line = text.slice(start, i).replace(/\r$/, '');
      if (line.trim()) lines.push(line);
      start = i + 1;
    }
  }
  const last = text.slice(start).replace(/\r$/, '');
  if (last.trim()) lines.push(last);
  return lines;
}
