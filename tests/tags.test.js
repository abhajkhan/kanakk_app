import test from 'node:test';
import assert from 'node:assert/strict';
import { tagsForSheet, filterTagsForSheet, addTags, removeTag, recordTags } from '../js/utils/tags.js';
import { parseExpenseCSV, quoteCSVField } from '../js/utils/csv.js';

const records = [
  { sheetId: 'home', categories: ['Food', 'Rent'], tag: 'Expense' },
  { sheetId: 'trip', categories: ['food', 'Travel'], tag: 'Income' },
  { sheetId: 'home', categories: ['Food'], tag: 'Expense' },
];
const legacy = [{ name: 'Food', color: 'yellow' }, { name: 'Travel', color: 'blue' }, { name: 'Unused', color: 'red' }];

test('legacy sheets independently derive only their own historical tags and preserve colors', () => {
  assert.deepEqual(tagsForSheet({ id: 'home' }, records, legacy), [{ name: 'Food', color: 'yellow' }, { name: 'Rent', color: 'gray' }]);
  assert.deepEqual(tagsForSheet({ id: 'trip' }, records, legacy), [{ name: 'food', color: 'yellow' }, { name: 'Travel', color: 'blue' }]);
});

test('explicit empty catalogue stays empty and historical tags remain filterable', () => {
  const sheet = { id: 'trip', tags: [] };
  assert.deepEqual(tagsForSheet(sheet, records, legacy), []);
  assert.deepEqual(filterTagsForSheet(sheet, records, legacy).map(tag => tag.name), ['food', 'Travel']);
  assert.deepEqual(recordTags(records[1]), ['food', 'Travel']);
  assert.deepEqual(recordTags({ tag: 'Income' }), []);
});

test('add and remove are independent, case-insensitive, and do not mutate input', () => {
  const home = [{ name: 'Food', color: 'yellow' }];
  const trip = [{ name: 'Food', color: 'blue' }];
  const next = addTags(home, [{ name: 'FOOD', color: 'red' }, { name: 'Books', color: 'purple' }]);
  assert.deepEqual(next, [{ name: 'Books', color: 'purple' }, { name: 'Food', color: 'yellow' }]);
  assert.deepEqual(removeTag(next, 'fOoD'), [{ name: 'Books', color: 'purple' }]);
  assert.deepEqual(home, [{ name: 'Food', color: 'yellow' }]);
  assert.deepEqual(trip, [{ name: 'Food', color: 'blue' }]);
});

test('CSV supports legacy Category/Tags and new Tags/Type without mixing types and tags', () => {
  const legacyRows = parseExpenseCSV('Name,Amount,Category,Date,Tags,Notes\nCoffee,-40,"Food, Cafe",25/12/2026,Expense,Test');
  const newRows = parseExpenseCSV('Name,Amount,Tags,Date,Type,Notes\nCoffee,-40,"Food, Cafe",25/12/2026,Expense,Test');
  assert.deepEqual(newRows, legacyRows);
  assert.deepEqual(newRows[0].categories, ['Food', 'Cafe']);
  assert.equal(newRows[0].tag, 'Expense');
  assert.equal(newRows[0].notes, 'Test');
  const untagged = parseExpenseCSV('Name,Amount,Tags,Date,Type,Notes\nSalary,400,,25/12/2026,Income,');
  assert.deepEqual(untagged[0].categories, []);
  assert.equal(untagged[0].tag, 'Income');
  assert.equal(quoteCSVField('a "quote"'), '"a ""quote"""');
});
