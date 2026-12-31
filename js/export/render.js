import { signedINR, signedAmount, spendBreakdown } from '../utils/export-report.js';
import { formatINR, todayISO } from '../utils/format.js';
import { recordTags } from '../utils/tags.js';
import { imagePDF } from './pdf.js';

const ink = '#252925', muted = '#656b65', line = '#e2e6e0', green = '#267657', red = '#b44742';
const colors = ['#3f7868','#498bb4','#c18449','#a76891','#8273ac','#91a34f','#b16b63','#658e93'];
const font = (ctx, size, weight = 400) => { ctx.font = `${weight} ${size}px system-ui, sans-serif`; };
function text(ctx, value, x, y, { size = 14, weight = 400, color = ink, align = 'left', maxWidth } = {}) {
  font(ctx, size, weight);
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'top';
  if (maxWidth) ctx.fillText(String(value ?? ''), x, y, maxWidth);
  else ctx.fillText(String(value ?? ''), x, y);
}
function rect(ctx, x, y, width, height, color, radius = 0) {
  ctx.fillStyle = color;
  if (radius) { ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); ctx.fill(); }
  else ctx.fillRect(x, y, width, height);
}
function surface(width, height, scale = 2) {
  if (height * scale > 16000) throw new Error('This image is too long. Select a shorter range.');
  const canvas = document.createElement('canvas');
  canvas.width = width * scale; canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.scale(scale, scale); rect(ctx, 0, 0, width, height, '#fff');
  return { canvas, ctx };
}
function wrap(ctx, value, maxWidth, size = 14, weight = 400) {
  font(ctx, size, weight);
  const lines = [];
  for (const paragraph of String(value ?? '').split(/\r?\n/)) {
    let current = '';
    for (const word of paragraph.split(/\s+/)) {
      const joined = current ? current + ' ' + word : word;
      if (ctx.measureText(joined).width <= maxWidth) { current = joined; continue; }
      if (current) { lines.push(current); current = ''; }
      for (const char of word) {
        if (current && ctx.measureText(current + char).width > maxWidth) { lines.push(current); current = ''; }
        current += char;
      }
    }
    lines.push(current);
  }
  return lines;
}
function linesAt(ctx, lines, x, y, options = {}, step = 19) {
  lines.forEach((value, index) => text(ctx, value, x, y + index * step, options));
}
async function logo() {
  try { const img = new Image(); img.src = new URL('../../icon-192.png', import.meta.url).href; await img.decode(); return img; }
  catch { return null; }
}
function header(ctx, width, margin, badge, image) {
  rect(ctx, margin, 20, width - margin * 2, 39, '#f4f6f3', 8);
  if (image) ctx.drawImage(image, margin + 9, 28, 22, 22);
  text(ctx, 'kanakk.', margin + (image ? 37 : 10), 29, { size: 17, weight: 700 });
  text(ctx, badge, width - margin - 10, 25, { size: 10, weight: 700, color: muted, align: 'right' });
  text(ctx, todayISO(), width - margin - 10, 39, { size: 10, color: muted, align: 'right' });
}
function kpis(ctx, values, x, y, width, height, size = 18) {
  const gap = 7, w = (width - 2 * gap) / 3;
  values.forEach(([label, amount, color], i) => {
    const left = x + i * (w + gap);
    rect(ctx, left, y, w, height, '#f4f6f3', 8);
    text(ctx, label, left + 10, y + 10, { size: size > 18 ? 13 : 11, color: muted, maxWidth: w - 20 });
    text(ctx, signedINR(amount), left + 10, y + 29, { size, weight: 700, color, maxWidth: w - 20 });
  });
}
function blobOf(canvas, type, quality) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Could not render report.')), type, quality));
}
export async function renderSummary(report) {
  const width = 420, margin = 20, body = width - margin * 2;
  const breakdown = spendBreakdown(report.rows);
  const measure = surface(1, 1).ctx;
  const name = wrap(measure, report.sheetName, body, 25, 700);
  const filters = report.filterLabel ? wrap(measure, report.filterLabel, body, 12) : [];
  const tags = breakdown.map((item, i) => ({ ...item, color: colors[i % colors.length], lines: wrap(measure, item.name, 235, 13, 600) }));
  const breakdownHeight = tags.reduce((sum, item) => sum + Math.max(1, item.lines.length) * 17 + 24, 0);
  const head = 78 + name.length * 30 + 23 + filters.length * 17 + 12;
  const height = head + 72 + 22 + 200 + 35 + (tags.length ? breakdownHeight : 36) + 42;
  const { canvas, ctx } = surface(width, height, 3);
  header(ctx, width, margin, 'MONTHLY SUMMARY', await logo());
  linesAt(ctx, name, margin, 78, { size: 25, weight: 700 }, 30);
  let y = 78 + name.length * 30;
  text(ctx, report.period, margin, y, { size: 13, color: muted, maxWidth: body }); y += 23;
  linesAt(ctx, filters, margin, y, { size: 12, color: muted }, 17);
  y = head;
  kpis(ctx, [['Income', report.income, green], ['Expense', report.expense, red], ['Net Balance', report.net, report.net < 0 ? red : ink]], margin, y, body, 72, 17);
  y += 94;
  text(ctx, 'Spend by tag', margin, y, { size: 17, weight: 700 });
  const cx = width / 2, cy = y + 108;
  let angle = -Math.PI / 2;
  if (!tags.length) {
    ctx.beginPath(); ctx.arc(cx, cy, 65, 0, Math.PI * 2); ctx.strokeStyle = line; ctx.lineWidth = 24; ctx.stroke();
  }
  for (const item of tags) {
    const end = angle + item.fraction * Math.PI * 2;
    ctx.beginPath(); ctx.arc(cx, cy, 65, angle, end); ctx.strokeStyle = item.color; ctx.lineWidth = 24; ctx.stroke(); angle = end;
  }
  text(ctx, 'Total spent', cx, cy - 19, { size: 12, color: muted, align: 'center' });
  text(ctx, formatINR(report.expense), cx, cy + 1, { size: 17, weight: 700, align: 'center', maxWidth: 98 });
  y += 200;
  text(ctx, 'Tag breakdown', margin, y, { size: 17, weight: 700 });
  text(ctx, `${report.rows.length} records`, width - margin, y + 3, { size: 11, color: muted, align: 'right' });
  y += 35;
  if (!tags.length) { text(ctx, 'No expenses in this period.', margin, y, { color: muted }); y += 36; }
  for (const item of tags) {
    linesAt(ctx, item.lines, margin, y, { size: 13, weight: 600 }, 17);
    text(ctx, formatINR(item.amount), width - margin, y, { size: 13, weight: 600, align: 'right', maxWidth: 120 });
    y += item.lines.length * 17 + 3;
    rect(ctx, margin, y + 3, body - 55, 6, '#edf0ec', 3);
    rect(ctx, margin, y + 3, (body - 55) * item.fraction, 6, item.color, 3);
    text(ctx, (item.fraction * 100).toFixed(1) + '%', width - margin, y, { size: 11, color: muted, align: 'right' });
    y += 21;
  }
  text(ctx, 'Multi-tag expenses split equally across tags.', margin, y + 10, { size: 11, color: muted });
  return blobOf(canvas, 'image/png');
}

const PAGE_W = 794, PAGE_H = 1123, M = 48, BOTTOM = 1065, ROW_STEP = 19;
const cols = [M, M + 110, M + 397, PAGE_W - M];
function tableHeader(ctx, y) {
  rect(ctx, M, y, PAGE_W - M * 2, 31, '#e9eee9', 4);
  ['Date', 'Name', 'Tag', 'Amount'].forEach((name, i) => text(ctx, name, cols[i] + (i === 3 ? -10 : 8), y + 8, { size: 13, weight: 700, align: i === 3 ? 'right' : 'left' }));
  return y + 31;
}
// Lay out rows first, including continuation fragments for unusually long notes.
// Render one page at a time, keeping memory bounded to compressed JPEGs.
export function paginateStatement(rows, firstY, wrapRow) {
  const pages = [[]];
  let y = firstY;
  for (const row of rows) {
    const { names, tags } = wrapRow(row);
    const count = Math.max(names.length, tags.length, 1);
    let start = 0;
    if (y + 14 + count * ROW_STEP > BOTTOM && count * ROW_STEP + 14 <= BOTTOM - 92) {
      pages.push([]); y = 92;
    }
    while (start < count) {
      let room = Math.floor((BOTTOM - y - 14) / ROW_STEP);
      if (room < 1) { pages.push([]); y = 92; room = Math.floor((BOTTOM - y - 14) / ROW_STEP); }
      const take = Math.min(room, count - start), height = take * ROW_STEP + 14;
      pages.at(-1).push({ row, names: names.slice(start, start + take), tags: tags.slice(start, start + take), y, height, continuation: start > 0 });
      y += height; start += take;
    }
  }
  return pages;
}
export async function renderStatement(report) {
  const image = await logo();
  const measure = surface(1,1).ctx;
  const title = wrap(measure, report.sheetName, PAGE_W - M * 2, 30, 700);
  // Protect the first page from unbounded sheet names.
  if (title.length > 8) throw new Error('Sheet name is too long for a statement.');
  const top = 80 + title.length * 36;
  const firstY = top + 167;
  const pages = paginateStatement(report.rows, firstY, row => ({
    names: wrap(measure, String(row.name || 'Untitled') + (row.notes ? '\n' + row.notes : ''), 270, 14),
    tags: wrap(measure, recordTags(row).join(', ') || '—', 134, 14),
  }));
  const images = [];
  for (const [index, rows] of pages.entries()) {
    const { canvas, ctx } = surface(PAGE_W, PAGE_H, 2);
    if (!index) {
      header(ctx, PAGE_W, M, 'STATEMENT', image);
      linesAt(ctx, title, M, 80, { size: 30, weight: 700 }, 36);
      text(ctx, report.period + '  •  ' + report.rows.length + ' transactions', M, top, { color: muted });
      kpis(ctx, [['Opening Balance', report.opening, ink], ['Period Spent', report.expense, red], ['Closing Balance', report.closing, report.closing < 0 ? red : green]], M, top + 31, PAGE_W - M * 2, 67, 22);
      text(ctx, 'Period income: ' + formatINR(report.income) + '   |   Period net: ' + signedINR(report.net), M, top + 111, { size: 14, color: muted });
      tableHeader(ctx, firstY - 31);
    } else tableHeader(ctx, 61);
    if (!rows.length && !report.rows.length) text(ctx, 'No transactions during this period.', M + 8, firstY + 12, { color: muted });
    for (const fragment of rows) {
      const { row, names, tags, y, height, continuation } = fragment;
      if (!continuation) {
        text(ctx, row.date, cols[0] + 8, y + 7, { size: 13, color: muted });
        const amount = signedAmount(row);
        text(ctx, signedINR(amount), cols[3] - 10, y + 7, { size: 14, weight: 600, color: amount < 0 ? red : green, align: 'right', maxWidth: 140 });
      } else text(ctx, 'continued', cols[0] + 8, y + 7, { size: 11, color: muted });
      linesAt(ctx, names, cols[1] + 8, y + 7, { size: 14 }, ROW_STEP);
      linesAt(ctx, tags, cols[2] + 8, y + 7, { size: 14, color: muted }, ROW_STEP);
      rect(ctx, M, y + height - 1, PAGE_W - M * 2, 1, line);
    }
    text(ctx, `Kanakk App | Page ${index + 1} of ${pages.length}`, PAGE_W / 2, 1084, { size: 12, color: muted, align: 'center' });
    const jpeg = await blobOf(canvas, 'image/jpeg', 0.92);
    images.push({ bytes: new Uint8Array(await jpeg.arrayBuffer()), width: canvas.width, height: canvas.height });
    canvas.width = canvas.height = 1;
  }
  return imagePDF(images);
}
