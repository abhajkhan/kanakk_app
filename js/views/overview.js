import { state } from '../state.js';
import { formatINR, escapeHtml } from '../utils/format.js';
import { getTagStyle } from '../ui/tag-style.js';
import { recordTags, tagKey } from '../utils/tags.js';
import { getFilterTags } from '../services/sheet-tags.js';

function renderOverviewChart() {
  const totals = new Map();
  let grandTotal = 0;

  state.filteredRecords.forEach(r => {
    if (r.tag === 'Income' || r.amount > 0) return;
    const val = Math.abs(r.amount);
    grandTotal += val;
    const names = recordTags(r);
    const keys = names.length ? new Set(names.map(tagKey)) : [''];
    for (const key of keys) totals.set(key, (totals.get(key) || 0) + val);
  });

  document.getElementById('chartTotalLabel').textContent = `Total Expense: ${formatINR(grandTotal)}`;
  const labels = new Map(getFilterTags().map(tag => [tagKey(tag.name), tag.name]));
  const entries = Array.from(totals.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const chartContainer = document.getElementById('barChartContainer');
  const listContainer = document.getElementById('tagBreakdownList');

  if (entries.length === 0) {
    chartContainer.innerHTML = `<div class="py-12 text-center text-sm text-notion-muted">No expense data for active filters</div>`;
    listContainer.innerHTML = '';
    return;
  }

  const maxVal = Math.max(...entries.map(e => e[1]), 100);
  const barWidth = 44, gap = 34, chartHeight = 200, topPad = 28, bottomPad = 60, leftPad = 48;
  const width = Math.max(leftPad + entries.length * (barWidth + gap) + 24, 340);

  let svg = `<svg viewBox="0 0 ${width} ${chartHeight + topPad + bottomPad}" class="w-full min-w-[320px] max-w-full h-auto" xmlns="http://www.w3.org/2000/svg">`;
  for (let i = 0; i <= 4; i++) {
    const y = topPad + (chartHeight / 4) * i;
    const val = maxVal * (1 - i / 4);
    const label = val >= 1000 ? `₹${(val / 1000).toFixed(1)}k` : `₹${Math.round(val)}`;
    svg += `<line x1="${leftPad}" y1="${y}" x2="${width - 12}" y2="${y}" stroke="#ecebe9" stroke-dasharray="3 3" />`;
    svg += `<text x="${leftPad - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#9b9a97">${label}</text>`;
  }

  entries.forEach(([cat, val], idx) => {
    const h = Math.max((val / maxVal) * chartHeight, 4);
    const x = leftPad + 16 + idx * (barWidth + gap);
    const y = topPad + chartHeight - h;
    const style = getTagStyle(cat);
    const shortVal = val >= 1000 ? `₹${(val / 1000).toFixed(1)}k` : `₹${Math.round(val)}`;
    svg += `
      <g class="transition-opacity hover:opacity-85 cursor-pointer" data-click="toggleTagFilter" data-value="${escapeHtml(cat)}">
        <rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="5" fill="${style.bar}" />
        <text x="${x + barWidth / 2}" y="${y - 7}" text-anchor="middle" font-size="11" font-weight="600" fill="#37352f">${shortVal}</text>
        <text x="${x + barWidth / 2}" y="${topPad + chartHeight + 18}" text-anchor="end" transform="rotate(-28 ${x + barWidth / 2} ${topPad + chartHeight + 18})" font-size="11" fill="#575652">${escapeHtml(labels.get(cat) || (cat ? cat : "Untagged"))}</text>
      </g>
    `;
  });
  svg += `</svg>`;
  chartContainer.innerHTML = svg;

  listContainer.innerHTML = [...entries].sort((a, b) => b[1] - a[1]).map(([cat, val]) => {
    const style = getTagStyle(cat);
    const pct = grandTotal > 0 ? ((val / grandTotal) * 100).toFixed(1) : '0.0';
    return `
      <div class="px-4 py-3 flex items-center justify-between gap-3">
        <span style="background:${style.bg};color:${style.text};border-color:${style.border};" class="px-2.5 py-0.5 rounded-full text-xs font-medium border">${escapeHtml(labels.get(cat) || (cat ? cat : "Untagged"))}</span>
        <div class="flex items-center gap-3 tabular-nums">
          <span class="text-xs text-notion-muted">${pct}%</span>
          <span class="text-sm font-semibold text-notion-text">${formatINR(val)}</span>
        </div>
      </div>
    `;
  }).join('');
}

export { renderOverviewChart };
