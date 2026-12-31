import test from 'node:test';
import assert from 'node:assert/strict';
import { statementReport, spendBreakdown, filterExportRecords, nextDate, exportPreset, exportFilename, reportTotals } from '../js/utils/export-report.js';
import { makeCSV } from '../js/utils/export-csv.js';
import { parseExpenseCSV } from '../js/utils/csv.js';
import { getLastStatementDate, rememberStatementDate } from '../js/utils/export-preference.js';
import { imagePDF } from '../js/export/pdf.js';
import { paginateStatement } from '../js/export/render.js';

const row = (id, date, amount, categories = [], notes = '') => ({ id, date, amount, tag: amount < 0 ? 'Expense' : 'Income', name: id, categories, notes });
test('statement reconciles opening balance, inclusive activity and closing balance', () => {
  const records = [row('deposit', '2027-01-01', 50000), row('old', '2027-01-20', -1000), row('first', '2027-01-21', -2000), row('income', '2027-02-01', 500), row('last', '2027-02-13', -300), row('future', '2027-02-14', -10)];
  const report = statementReport(records, '2027-01-21', '2027-02-13');
  assert.deepEqual(report.rows.map(r => r.id), ['first','income','last']);
  assert.deepEqual([report.opening, report.expense, report.income, report.closing], [49000,2300,500,47200]);
  assert.throws(() => statementReport([row('bad', '2027-02-30', 5)], '2027-01-01','2027-02-28'), /invalid dates/);
  assert.throws(() => statementReport(records, '', '2027-02-13'), /valid/);
});
test('tag breakdown allocates cents, excludes income and reconciles', () => {
  const rows = [row('a','2027-01-01',-10.01,['Food','Travel','food']),row('b','2027-01-01',-5),row('c','2027-01-01',100,['Food'])];
  const breakdown = spendBreakdown(rows);
  assert.equal(breakdown.reduce((n,i) => n + Math.round(i.amount*100),0), 1501);
  assert.deepEqual([...breakdown.map(i => i.name)].sort(), ['Food','Travel','Untagged']);
  assert.ok(Math.abs(breakdown.reduce((n,i) => n + i.fraction,0)-1) < 1e-9);
  assert.equal(reportTotals(rows).expense, 15.01);
});
test('export filter has no 50-record pagination limit and honors search/type/tag/sort', () => {
  const records = Array.from({length:120},(_,i)=>row('Food '+i,'2027-01-01',-1,['Meals']));
  records.push(row('Other','2027-01-01',1,['Meals']));
  const result = filterExportRecords(records,{from:'2027-01-01',to:'2027-01-01',tags:new Set(['meals']),search:'food',type:'Expense'});
  assert.equal(result.length,120);
});
test('CSV uses numeric INR amounts, ISO dates, multiline notes and safe text', () => {
  const record = row('Food','2027-02-13',-897,['Food'],'line 1\nline 2, "quoted"');
  const csv = makeCSV([record, row('=1+1','2027-01-01',5)]);
  assert.match(csv, /"Food",-897\.00,INR,"Food",2027-02-13/);
  assert.match(csv, /"'=1\+1"/);
  assert.equal(parseExpenseCSV(csv)[0].notes, record.notes);
  assert.equal(parseExpenseCSV(csv)[0].amount, -897);
});
test('date presets handle month and year boundaries and last export', () => {
  assert.equal(nextDate('2026-12-31'),'2027-01-01');
  const now = new Date(2027,0,20);
  assert.deepEqual(exportPreset('last-month',{now}),{from:'2026-12-01',to:'2026-12-31'});
  assert.deepEqual(exportPreset('since',{last:'2027-01-10',now}),{from:'2027-01-11',to:'2027-01-20'});
  assert.equal(exportFilename('statement','Fathers Fund','2027-01-21','2027-02-13'),'Kanakk_Statement_Fathers-Fund_2027-01-21_to_2027-02-13.pdf');
});
test('per-account and per-sheet export cursor does not regress', () => {
  rememberStatementDate('u','a','2027-02-13');
  rememberStatementDate('u','a','2027-01-20');
  assert.equal(getLastStatementDate('u','a'),'2027-02-13');
  assert.equal(getLastStatementDate('u','b'),'');
  assert.equal(getLastStatementDate('v','a'),'');
});
test('pagination retains every row and long continuation without overflow', () => {
  const rows = Array.from({length:111},(_,i)=>({id:i}));
  const pages = paginateStatement(rows,240,r=>({names:Array(r.id===50?110:1).fill('name'),tags:['tag']}));
  assert.ok(pages.length>2);
  const fragments = pages.flat();
  assert.equal(fragments.filter(f=>!f.continuation).length,111);
  assert.equal(fragments.filter(f=>f.row.id===50).reduce((n,f)=>n+f.names.length,0),110);
  assert.ok(fragments.every(f=>f.y+f.height<=1065));
});
test('PDF writer xref offsets reference objects and page count', async () => {
  const pdf = imagePDF(Array.from({length:2},()=>({bytes:Uint8Array.of(255,216,255,217),width:2,height:2})));
  const bytes = Buffer.from(await pdf.arrayBuffer());
  const txt = bytes.toString('latin1');
  assert.match(txt,/\/Count 2/);
  const start = Number(txt.match(/startxref\n(\d+)/)[1]);
  assert.equal(txt.slice(start,start+4),'xref');
  const offsets = txt.slice(start).split('\n').slice(3,11);
  offsets.forEach((line,i)=>assert.ok(txt.slice(Number(line.slice(0,10))).startsWith((i+1)+' 0 obj')));
});

test('renderers exercise full report layout with a mocked Canvas and encode every page', async () => {
  const { renderSummary, renderStatement } = await import('../js/export/render.js');
  const drawn = [], canvases = [];
  const originalDocument = globalThis.document, originalImage = globalThis.Image;
  try {
    globalThis.Image = class { async decode() {} };
    globalThis.document = {createElement() {
      const ctx = {
        scale(){},fillRect(){},beginPath(){},roundRect(){},fill(){},stroke(){},arc(){},drawImage(){},
        measureText(value){return {width:String(value).length*7}},
        fillText(value,x,y){ assert.ok(Number.isFinite(x)&&Number.isFinite(y)); drawn.push(String(value)); },
      };
      const canvas = {width:0,height:0,getContext(){return ctx},toBlob(callback,type){callback(new Blob([Uint8Array.of(255,216,255,217)],{type}));}};
      canvases.push(canvas);return canvas;
    }};
    const rows = Array.from({length:120},(_,i)=>row('Expense '+i,'2027-01-21',-100,['Food','Travel']));
    const report = {sheetName:'Fathers Fund',period:'2027-01-21 – 2027-02-13',rows,...reportTotals(rows),opening:50000,closing:38000};
    const png=await renderSummary(report);
    assert.equal(png.type,'image/png');
    assert.equal(canvases[1].width,1260);
    assert.ok(drawn.includes('Food') && drawn.includes('Travel'));
    const pdf=await renderStatement(report);
    assert.equal(pdf.type,'application/pdf');
    assert.ok(drawn.includes('Expense 119'));
    assert.ok(drawn.includes('₹50,000.00') && drawn.includes('₹38,000.00'));
    const pages=Number((await pdf.text()).match(/\/Count (\d+)/)[1]);
    assert.ok(pages>2);
    assert.ok(drawn.includes('Kanakk App | Page '+pages+' of '+pages));
  } finally { globalThis.document=originalDocument; globalThis.Image=originalImage; }
});
