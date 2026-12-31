import { quoteCSVField } from './csv.js';
import { recordTags } from './tags.js';
import { validDate } from './export-report.js';

// Text cells are protected against spreadsheet formula injection. Amounts
// stay unquoted numeric values, including negative expenses.
const safeText = value => quoteCSVField(/^[\s\u0000-\u001f]*[=+\-@]|^[\t\r\n]/.test(String(value ?? '')) ? "'" + value : value);
export function makeCSV(records) {
  const rows = records.map(record => [
    safeText(record.name), Number.isFinite(Number(record.amount)) ? Number(record.amount).toFixed(2) : '', 'INR',
    safeText(recordTags(record).join(', ')), validDate(record.date) ? record.date : '',
    safeText(record.tag), safeText(record.notes || ''),
  ].join(','));
  return ['Name,Amount,Currency,Tags,Date,Type,Notes', ...rows].join('\r\n');
}
