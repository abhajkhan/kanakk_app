import { state } from '../state.js';
import { NOTION_COLORS } from '../constants.js';
import { getFilterTags } from '../services/sheet-tags.js';
import { recordTags, tagKey } from '../utils/tags.js';
import { escapeHtml, formatINR } from '../utils/format.js';
import { renderActiveView } from '../views/index.js';

import { dateRange, matchesDate } from '../utils/date-filter.js';
import { resetListPagination } from '../views/list.js';

let lastFilterKey = null;

function renderTagFilterBar() {
  const container = document.getElementById('sheetTagFilterBar');
  let html = `<span class="text-xs font-medium text-notion-muted mr-1 shrink-0">Tags:</span>`;
  getFilterTags().forEach(cat => {
    const s = NOTION_COLORS[cat.color] || NOTION_COLORS.gray;
    const active = state.activeTagFilters.has(tagKey(cat.name));
    html += `
      <button
        data-click="toggleTagFilter" data-value="${escapeHtml(cat.name)}"
        style="background:${active ? s.bar : s.bg}; color:${active ? '#ffffff' : s.text}; border-color:${active ? s.bar : s.border};"
        class="px-2.5 py-1 rounded-full text-xs font-medium border shrink-0 transition active:scale-95"
      >${escapeHtml(cat.name)}</button>
    `;
  });
  if (state.allExpenses.some(r => r.sheetId === state.activeSheetId && !recordTags(r).length)) {
    html += `<button type="button" data-click="toggleTagFilter" data-value="" class="px-2.5 py-1 rounded-full text-xs font-medium border shrink-0 ${state.activeTagFilters.has('') ? 'bg-[#37352f] text-white' : 'bg-white text-notion-muted'}">Untagged</button>`;
  }
  container.innerHTML = html;
}

function toggleTagFilter(name) {
  const key = tagKey(name);
  if (state.activeTagFilters.has(key)) state.activeTagFilters.delete(key);
  else state.activeTagFilters.add(key);
  renderTagFilterBar();
  applyFilters();
}

function updateDateControls() {
  const mode = state.dateFilterMode;
  document.getElementById('dateModeSelect').value = mode;
  document.getElementById('dateFromField').classList.toggle('hidden', mode !== 'after' && mode !== 'between');
  document.getElementById('dateToField').classList.toggle('hidden', mode !== 'before' && mode !== 'between');
}

function setDateMode(mode) {
  state.dateFilterMode = mode;
  document.getElementById('dateFromInput').value = '';
  document.getElementById('dateToInput').value = '';
  updateDateControls();
  applyFilters();
}

function onManualDateChange() {
  applyFilters();
}

function resetFilters() {
  document.getElementById('searchInput').value = '';
  document.getElementById('typeFilter').value = 'All';
  document.getElementById('sortSelect').value = 'date-desc';
  document.getElementById('dateFromInput').value = '';
  document.getElementById('dateToInput').value = '';
  state.dateFilterMode = 'all';
  state.activeTagFilters.clear();
  updateDateControls();
  renderTagFilterBar();
  applyFilters();
}

function applyFilters() {
  const search = document.getElementById('searchInput').value.trim().toLowerCase();
  const tag = document.getElementById('typeFilter').value;
  const sort = document.getElementById('sortSelect').value;
  const range = dateRange(state.dateFilterMode, document.getElementById('dateFromInput').value, document.getElementById('dateToInput').value);
  const message = document.getElementById('dateFilterMessage');
  message.textContent = range.message;
  message.classList.toggle('hidden', !range.message);

  // Snapshot refreshes keep the loaded page; changes to any filter or sheet reset it.
  const filterKey = JSON.stringify([state.currentUser?.uid, state.activeSheetId, search, tag, sort, state.dateFilterMode, range.from, range.to, [...state.activeTagFilters].sort()]);
  if (filterKey !== lastFilterKey) {
    resetListPagination();
    lastFilterKey = filterKey;
  }

  state.filteredRecords = state.allExpenses.filter(r => {
    if (r.sheetId !== state.activeSheetId) return false;
    if (search) {
      const hay = `${r.name || ''} ${r.notes || ''}`.toLowerCase();
      if (!hay.includes(search)) return false;
    }
    if (tag !== 'All' && r.tag !== tag) return false;
    if (!matchesDate(r.date, range)) return false;
    if (state.activeTagFilters.size > 0) {
      const tags = recordTags(r);
      if (!(tags.length ? tags.some(name => state.activeTagFilters.has(tagKey(name))) : state.activeTagFilters.has(''))) return false;
    }
    return true;
  });

  state.filteredRecords.sort((a, b) => {
    if (sort === 'date-desc') return (b.date || '').localeCompare(a.date || '');
    if (sort === 'date-asc') return (a.date || '').localeCompare(b.date || '');
    if (sort === 'amount-desc') return Math.abs(b.amount) - Math.abs(a.amount);
    if (sort === 'amount-asc') return Math.abs(a.amount) - Math.abs(b.amount);
    return 0;
  });

  updateSummaries();
  renderActiveView();
}

function updateSummaries() {
  let income = 0, expense = 0;
  state.filteredRecords.forEach(r => {
    if (r.tag === 'Income' || r.amount > 0) income += Math.abs(r.amount);
    else expense += Math.abs(r.amount);
  });
  const net = income - expense;

  document.getElementById('summaryIncome').textContent = formatINR(income);
  document.getElementById('summaryExpense').textContent = formatINR(expense);
  const netEl = document.getElementById('summaryNet');
  netEl.textContent = (net < 0 ? '-' : '') + formatINR(net);
  netEl.className = `text-sm sm:text-lg font-semibold mt-0.5 tabular-nums truncate ${net < 0 ? 'text-rose-700' : 'text-notion-text'}`;
  document.getElementById('recordCountBadge').textContent = `${state.filteredRecords.length} record${state.filteredRecords.length === 1 ? '' : 's'}`;

  const tagVal = document.getElementById('typeFilter').value;
  const sumVal = tagVal === 'Expense' ? expense : (tagVal === 'Income' ? income : Math.abs(net));
  document.getElementById('footerSum').textContent = formatINR(sumVal);
}

export { renderTagFilterBar, toggleTagFilter, setDateMode, onManualDateChange, updateDateControls, resetFilters, applyFilters };
