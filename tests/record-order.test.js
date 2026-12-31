import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRecords, recordCreationTime, recordWriteTimestamps, timestampMillis } from '../js/utils/record-order.js';

const sorted = (records, sort) => [...records].sort((a, b) => compareRecords(a, b, sort)).map(record => record.id);
test('selected date remains primary and millisecond creation time orders same-day records', () => {
  const records = [
    { id: 'morning', date: '2026-12-31', createdAt: 1000 },
    { id: 'next-day', date: '2027-01-01', createdAt: 10 },
    { id: 'backdated', date: '2026-12-30', createdAt: 9000 },
    { id: 'evening', date: '2026-12-31', createdAt: 1001 },
  ];
  assert.deepEqual(sorted(records, 'date-desc'), ['next-day', 'evening', 'morning', 'backdated']);
  assert.deepEqual(sorted(records, 'date-asc'), ['backdated', 'morning', 'evening', 'next-day']);
});
test('legacy records use updatedAt; unknown timestamps and equal times have deterministic order', () => {
  const records = [
    { id: 'z', date: '2026-12-31' },
    { id: 'b', date: '2026-12-31', updatedAt: 400 },
    { id: 'a', date: '2026-12-31', createdAt: 400, updatedAt: 1000 },
    { id: 'x', date: '2026-12-31', createdAt: 'invalid', updatedAt: 200 },
    { id: 'y', date: '2026-12-31', createdAt: null, updatedAt: 900 },
    { id: 'undated', date: null, updatedAt: 5000 },
  ];
  assert.deepEqual(sorted(records, 'date-desc'), ['a','b','x','y','z','undated']);
  assert.deepEqual(sorted(records, 'date-asc'), ['x','a','b','y','z','undated']);
});
test('new writes have matching creation/update timestamps and edits never reset creation', () => {
  assert.deepEqual(recordWriteTimestamps(null, 500), { createdAt: 500, updatedAt: 500 });
  assert.deepEqual(recordWriteTimestamps({ createdAt: 100, updatedAt: 200 }, 600), { updatedAt: 600 });
  const legacy = { updatedAt: 300 };
  assert.deepEqual(recordWriteTimestamps(legacy, 900), { createdAt: 300, updatedAt: 900 });
  assert.equal(recordCreationTime({ ...legacy, ...recordWriteTimestamps(legacy, 900) }), 300);
  assert.deepEqual(recordWriteTimestamps({}, 900), { createdAt: null, updatedAt: 900 });
  assert.equal(recordCreationTime({ createdAt: null, updatedAt: 900 }), null);
});
test('existing Firestore timestamp, ISO timestamp, Date objects and invalid values are safe', () => {
  assert.equal(timestampMillis({ toMillis: () => 1005 }), 1005);
  assert.equal(timestampMillis({ seconds: 1, nanoseconds: 5000000 }), 1005);
  assert.equal(timestampMillis('1970-01-01T00:00:01.005Z'), 1005);
  assert.equal(timestampMillis(new Date(1005)), 1005);
  assert.equal(timestampMillis({ toMillis: () => { throw Error('bad'); } }), null);
  assert.equal(timestampMillis(NaN), null);
});
test('amount sort remains intact with newest-first tie-breaks', () => {
  const records = [
    { id: 'a', date: '2026-12-31', amount: -20, createdAt: 20 },
    { id: 'b', date: '2026-12-31', amount: 20, createdAt: 30 },
    { id: 'c', date: '2026-12-30', amount: -30, createdAt: 40 },
  ];
  assert.deepEqual(sorted(records, 'amount-desc'), ['c','b','a']);
  assert.deepEqual(sorted(records, 'amount-asc'), ['b','a','c']);
});
