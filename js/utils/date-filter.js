// Local calendar dates (not UTC timestamps), with inclusive boundaries.
function localISO(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function dateRange(mode, start = '', end = '', now = new Date()) {
  const today = localISO(now);
  const daysAgo = days => {
    const date = new Date(now);
    date.setDate(date.getDate() - days);
    return localISO(date);
  };
  const empty = { from: '', to: '', message: '' };
  switch (mode) {
    case 'month':
      return { ...empty, from: localISO(new Date(now.getFullYear(), now.getMonth(), 1)), to: localISO(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
    case '30days':
      return { ...empty, from: daysAgo(29), to: today };
    case '7days':
      return { ...empty, from: daysAgo(6), to: today };
    case 'after':
      return start ? { ...empty, from: start } : { ...empty, message: 'Choose a start date. Showing all dates.' };
    case 'before':
      return end ? { ...empty, to: end } : { ...empty, message: 'Choose an end date. Showing all dates.' };
    case 'between':
      if (!start || !end) return { ...empty, message: 'Choose both dates. Showing all dates.' };
      if (start > end) return { ...empty, message: 'End date must be on or after start date. Showing all dates.' };
      return { ...empty, from: start, to: end };
    default:
      return empty;
  }
}

export function matchesDate(date, { from, to }) {
  if (!from && !to) return true;
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return (!from || date >= from) && (!to || date <= to);
}

function groupKey(date, mode) {
  if (mode === '7days') return 'last-7-days';
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'undated';
  const month = Number(date.slice(5, 7));
  return month >= 1 && month <= 12 ? date.slice(0, 7) : 'undated';
}

export function recordGroup(date, mode) {
  const key = groupKey(date, mode);
  if (key === 'last-7-days') return { key, label: 'Last 7 days' };
  if (key === 'undated') return { key, label: 'Undated' };
  const [year, month] = key.split('-').map(Number);
  return { key, label: new Date(year, month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
}

export const RECORD_PAGE_SIZE = 50;

export function groupRecords(records, mode) {
  const groups = new Map();
  for (const record of records) {
    const key = groupKey(record.date, mode);
    if (!groups.has(key)) groups.set(key, { ...recordGroup(record.date, mode), records: [] });
    groups.get(key).records.push(record);
  }
  return groups;
}
