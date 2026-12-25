import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, formatINR, todayISO, isoOffsetDays } from '../js/utils/format.js';
import { parseCSVLine, parseNotionDate } from '../js/utils/csv.js';

test('HTML display values escape attribute-breaking characters', () => {
  assert.equal(escapeHtml('A & "B" <C>'), 'A &amp; &quot;B&quot; &lt;C&gt;');
});
test('INR and local date formatting', () => {
  assert.equal(formatINR(-1234.5), '₹1,234.50');
  assert.match(todayISO(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(isoOffsetDays(0), todayISO());
});
test('CSV parser handles commas, quoted fields and escaped quotes', () => {
  assert.deepEqual(parseCSVLine('"Coffee, tea","He said ""hi""",42'), ['Coffee, tea','He said "hi"','42']);
  assert.deepEqual(parseCSVLine('one,,three,'), ['one','','three','']);
});
test('Notion date parsing preserves supported formats', () => {
  assert.equal(parseNotionDate('3/4/2026'), '2026-04-03');
  assert.equal(parseNotionDate('2026-04-03'), '2026-04-03');
  assert.equal(parseNotionDate(''), todayISO());
});
