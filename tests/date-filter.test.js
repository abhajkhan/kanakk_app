import test from 'node:test';
import assert from 'node:assert/strict';
import { dateRange, matchesDate, groupRecords, recordGroup, RECORD_PAGE_SIZE } from '../js/utils/date-filter.js';

const now = new Date(2027, 0, 3, 12);
test('preset dates are inclusive and do not spill into unrelated days', () => {
  const week = dateRange('7days', '', '', now);
  assert.deepEqual(week, { from: '2026-12-28', to: '2027-01-03', message: '' });
  assert(matchesDate('2026-12-28', week));
  assert(matchesDate('2027-01-03', week));
  assert(!matchesDate('2026-12-27', week));
  assert(!matchesDate('2027-01-04', week));
  assert.equal(dateRange('30days', '', '', now).from, '2026-12-05');
  assert.deepEqual(dateRange('month', '', '', new Date(2028, 1, 15)), { from: '2028-02-01', to: '2028-02-29', message: '' });
});
test('after, before, between, same-day ranges and incomplete input', () => {
  assert(matchesDate('2026-12-25', dateRange('after', '2026-12-25')));
  assert(!matchesDate('2026-12-24', dateRange('after', '2026-12-25')));
  assert(matchesDate('2026-12-25', dateRange('before', '', '2026-12-25')));
  assert(!matchesDate('2026-12-26', dateRange('before', '', '2026-12-25')));
  const range = dateRange('between', '2026-12-24', '2026-12-26');
  assert(matchesDate('2026-12-24', range));
  assert(matchesDate('2026-12-26', range));
  assert(!matchesDate('2026-12-27', range));
  assert(!matchesDate('', range));
  const sameDay = dateRange('between', '2026-12-25', '2026-12-25');
  assert(matchesDate('2026-12-25', sameDay));
  assert(!matchesDate('2026-12-26', sameDay));
  assert(dateRange('between', '2026-12-26', '2026-12-24').message);
  assert(dateRange('between', '2026-12-24', '').message);
  assert(matchesDate('', dateRange('all')));
});
test('all time and custom views group by month; only the weekly preset has a weekly section', () => {
  const dates = ['2027-01-03','2027-01-02','2026-12-31','2026-12-01'];
  const records = dates.map(date => ({ date }));
  for (const mode of ['all', 'month', '30days', 'after', 'before', 'between']) {
    assert.deepEqual([...groupRecords(records, mode).keys()], ['2027-01','2026-12']);
  }
  assert.deepEqual([...groupRecords(records, '7days').keys()], ['last-7-days']);
  assert.equal(recordGroup('', 'all').label, 'Undated');
});
test('50-record page boundaries can split a month without changing its group key', () => {
  const records = Array.from({ length: 123 }, (_, id) => ({ id, date: id < 80 ? '2026-12-31' : '2026-11-30' }));
  const page1 = groupRecords(records.slice(0, RECORD_PAGE_SIZE), 'all');
  const page2 = groupRecords(records.slice(RECORD_PAGE_SIZE, RECORD_PAGE_SIZE * 2), 'all');
  const page3 = groupRecords(records.slice(RECORD_PAGE_SIZE * 2), 'all');
  assert.equal(page1.get('2026-12').records.length, 50);
  assert.equal(page2.get('2026-12').records.length, 30);
  assert.equal(page2.get('2026-11').records.length, 20);
  assert.equal(page3.get('2026-11').records.length, 23);
});
