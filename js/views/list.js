import { state } from '../state.js';
import { todayISO, isoOffsetDays, formatINR, formatDateDisplay, escapeHtml } from '../utils/format.js';
import { getTagStyle } from '../ui/tag-style.js';
import { recordTags } from '../utils/tags.js';

const collapsedGroups = new Set();

function getGroupLabel(iso) {
  if (!iso) return 'Undated';
  const today = todayISO();
  const yesterday = isoOffsetDays(1);
  const sevenDaysAgo = isoOffsetDays(6);
  if (iso === today) return 'Today';
  if (iso === yesterday) return 'Yesterday';
  if (iso >= sevenDaysAgo && iso < yesterday) return 'Last 7 days';
  const [y, m] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function toggleGroup(label) {
  if (collapsedGroups.has(label)) collapsedGroups.delete(label);
  else collapsedGroups.add(label);
  renderGroupedList();
}

function renderGroupedList() {
  const container = document.getElementById('groupedListContainer');
  if (state.filteredRecords.length === 0) {
    container.innerHTML = `
      <div class="rounded-2xl border border-dashed border-notion-border py-14 text-center">
        <div class="text-3xl mb-2">📭</div>
        <p class="text-sm font-medium text-notion-text">No records in this sheet yet</p>
        <p class="text-xs text-notion-muted mt-1">Click "+ Add Record" or "Import CSV" to get started</p>
      </div>`;
    return;
  }

  const groups = new Map();
  ['Today', 'Yesterday', 'Last 7 days'].forEach(p => groups.set(p, []));
  state.filteredRecords.forEach(r => {
    const label = getGroupLabel(r.date);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(r);
  });

  let html = '';
  for (const [label, items] of groups.entries()) {
    if (items.length === 0) continue;
    const isCollapsed = collapsedGroups.has(label);
    const groupExp = items.filter(i => i.amount < 0).reduce((s, i) => s + Math.abs(i.amount), 0);

    html += `
      <div class="rounded-xl border border-notion-border bg-white overflow-hidden">
        <button data-click="toggleGroup" data-value="${escapeHtml(label)}" class="w-full px-4 py-2.5 bg-notion-sidebar hover:bg-notion-hover flex items-center justify-between transition text-left">
          <div class="flex items-center gap-2">
            <svg class="w-3.5 h-3.5 text-notion-muted transition-transform ${isCollapsed ? '-rotate-90' : ''}" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5"/></svg>
            <span class="text-sm font-semibold text-notion-text">${escapeHtml(label)}</span>
            <span class="text-xs text-notion-subtle font-medium">${items.length}</span>
          </div>
          <span class="text-xs font-medium text-notion-muted tabular-nums">${groupExp > 0 ? `Exp: ${formatINR(groupExp)}` : ''}</span>
        </button>
        ${isCollapsed ? '' : `<div class="divide-y divide-notion-border">${items.map(renderRecordRow).join('')}</div>`}
      </div>
    `;
  }
  container.innerHTML = html;
}

function renderRecordRow(r) {
  const isIncome = r.tag === 'Income' || r.amount > 0;
  const pills = recordTags(r).map(c => {
    const s = getTagStyle(c, r.sheetId);
    return `<span style="background:${s.bg};color:${s.text};border-color:${s.border};" class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border">${escapeHtml(c)}</span>`;
  }).join('');

  return `
    <div data-click="openRecordModal" data-value="${escapeHtml(r.id)}" class="px-4 py-3 hover:bg-notion-hover/70 transition flex items-center justify-between gap-3 cursor-pointer group">
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="text-sm font-medium text-notion-text truncate">${escapeHtml(r.name)}</span>
          <span class="hidden sm:inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide ${isIncome ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}">${escapeHtml(r.tag)}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 mt-1">
          ${pills}
          <span class="text-[11px] text-notion-subtle">${formatDateDisplay(r.date)}</span>
          ${r.notes ? `<span class="text-[11px] text-notion-muted italic truncate max-w-[180px]">&bull; ${escapeHtml(r.notes)}</span>` : ''}
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <span class="text-sm font-semibold tabular-nums ${isIncome ? 'text-emerald-700' : 'text-notion-text'}">${isIncome ? '+' : ''}${formatINR(r.amount)}</span>
        <button data-click="promptDeleteById" data-value="${escapeHtml(r.id)}" data-name="${escapeHtml(r.name)}" class="p-1.5 rounded-md text-notion-subtle hover:text-rose-600 hover:bg-rose-50 sm:opacity-0 sm:group-hover:opacity-100 transition" aria-label="Delete">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>
        </button>
      </div>
    </div>
  `;
}

export { toggleGroup, renderGroupedList, renderRecordRow };
