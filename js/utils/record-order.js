// Date is the user-entered transaction day; creation time breaks same-day ties.
export function timestampMillis(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  if (value instanceof Date) return timestampMillis(value.getTime());
  if (value && typeof value === 'object') {
    try {
      if (typeof value.toMillis === 'function') return timestampMillis(value.toMillis());
      if (Number.isFinite(value.seconds) && Number.isFinite(value.nanoseconds ?? 0)) {
        return timestampMillis(value.seconds * 1000 + (value.nanoseconds ?? 0) / 1e6);
      }
    } catch {
      return null;
    }
  }
  return null;
}

export function recordCreationTime(record) {
  // Explicit null marks legacy records with no known creation time. Their
  // position must not change when an edit assigns a new updatedAt timestamp.
  if (record.createdAt === null) return null;
  return timestampMillis(record.createdAt) ?? timestampMillis(record.updatedAt);
}

function transactionDate(record) {
  return typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date) ? record.date : null;
}

function compareKnown(a, b, direction, compare) {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return direction * compare(a, b);
}

const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const compareNumber = (a, b) => a < b ? -1 : a > b ? 1 : 0;

function compareChronological(a, b, direction) {
  return compareKnown(transactionDate(a), transactionDate(b), direction, compareText)
    || compareKnown(recordCreationTime(a), recordCreationTime(b), direction, compareNumber)
    || compareText(String(a.id ?? ''), String(b.id ?? ''));
}

function amountMagnitude(record) {
  const amount = Number(record.amount);
  return Number.isFinite(amount) ? Math.abs(amount) : null;
}

export function compareRecords(a, b, sort = 'date-desc') {
  if (sort === 'date-asc') return compareChronological(a, b, 1);
  if (sort === 'amount-desc' || sort === 'amount-asc') {
    return compareKnown(amountMagnitude(a), amountMagnitude(b), sort === 'amount-asc' ? 1 : -1, compareNumber)
      || compareChronological(a, b, -1);
  }
  return compareChronological(a, b, -1);
}

// New records get immutable creation time; legacy records freeze their best
// available timestamp on first edit instead of being treated as newly added.
export function recordWriteTimestamps(existing, now = Date.now()) {
  if (!existing) return { createdAt: now, updatedAt: now };
  if (timestampMillis(existing.createdAt) !== null || existing.createdAt === null) return { updatedAt: now };
  return { createdAt: recordCreationTime(existing), updatedAt: now };
}
