import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeRecords } from '../js/utils/record-totals.js';
import { getLastSheetId, rememberLastSheet, resolveSheetSelection } from '../js/utils/sheet-preference.js';

test('daily totals separate spending and income; net is signed and empty days are zero', () => {
  assert.deepEqual(summarizeRecords([{ amount: -120.50, tag: 'Expense' }, { amount: -30.25, tag: 'Expense' }, { amount: 100, tag: 'Income' }]), { expense: 150.75, income: 100, net: -50.75 });
  assert.deepEqual(summarizeRecords([{ amount: -0.1 }, { amount: -0.2 }, { amount: 0.3 }]), { expense: 0.3, income: 0.3, net: 0 });
  assert.deepEqual(summarizeRecords([]), { expense: 0, income: 0, net: 0 });
  assert.deepEqual(summarizeRecords([{ amount: 250 }, { amount: -50 }, { amount: 'bad' }]), { expense: 50, income: 250, net: 200 });
});

const sheets = [{ id: 'a' }, { id: 'b' }];
test('opening restores the remembered sheet and falls back for missing/deleted IDs', () => {
  assert.deepEqual(resolveSheetSelection(sheets, null, 'b'), { id: 'b', restoring: false, remember: true });
  assert.deepEqual(resolveSheetSelection(sheets, null, null), { id: 'a', restoring: false, remember: true });
  assert.deepEqual(resolveSheetSelection(sheets, null, 'deleted'), { id: 'a', restoring: false, remember: true });
  assert.deepEqual(resolveSheetSelection(sheets, 'b', 'a', { restoring: false }), { id: 'b', restoring: false, remember: false });
});

test('incomplete cached snapshot does not overwrite remembered sheet; later server snapshot restores it', () => {
  const interim = resolveSheetSelection([{ id: 'a' }], null, 'b', { fromCache: true });
  assert.deepEqual(interim, { id: 'a', restoring: true, remember: false });
  assert.deepEqual(resolveSheetSelection(sheets, interim.id, 'b', { restoring: interim.restoring }), { id: 'b', restoring: false, remember: true });
  assert.deepEqual(resolveSheetSelection([{ id: 'a' }], interim.id, 'b', { restoring: interim.restoring }), { id: 'a', restoring: false, remember: true });
});

test('preferences are account-scoped and storage denial is non-fatal', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } });
  try {
    rememberLastSheet('user-a', 'b');
    rememberLastSheet('user-b', 'a');
    assert.equal(getLastSheetId('user-a'), 'b');
    assert.equal(getLastSheetId('user-b'), 'a');
    assert.equal(getLastSheetId('unknown'), null);
    assert.equal(data.size, 2);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
    assert.doesNotThrow(() => rememberLastSheet('blocked-user', 'b'));
    assert.equal(getLastSheetId('blocked-user'), 'b');
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
