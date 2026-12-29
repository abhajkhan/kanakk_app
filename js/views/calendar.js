import { state } from '../state.js';
import { todayISO, formatDateDisplay, formatINR } from '../utils/format.js';
import { renderRecordRow } from './list.js';
import { summarizeRecords } from '../utils/record-totals.js';

let calendarYear = new Date().getFullYear();
let calendarMonth = new Date().getMonth();

function changeCalendarMonth(delta) {
  calendarMonth += delta;
  if (calendarMonth < 0) { calendarMonth = 11; calendarYear--; }
  else if (calendarMonth > 11) { calendarMonth = 0; calendarYear++; }
  renderCalendar();
}

function goCalendarToday() {
  const t = new Date();
  calendarYear = t.getFullYear();
  calendarMonth = t.getMonth();
  state.selectedCalendarDate = todayISO();
  renderCalendar();
}

function selectCalendarDay(iso) {
  state.selectedCalendarDate = iso;
  renderCalendar();
}

function renderCalendar() {
  document.getElementById('calendarMonthTitle').textContent =
    new Date(calendarYear, calendarMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const recordsByDate = new Map();
  for (const record of state.filteredRecords) {
    if (!recordsByDate.has(record.date)) recordsByDate.set(record.date, []);
    recordsByDate.get(record.date).push(record);
  }

  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
  const today = todayISO();

  let html = '';
  for (let i = 0; i < firstDay; i++) html += `<div class="h-14 sm:h-20 rounded-lg bg-notion-sidebar/40"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${calendarYear}-${String(calendarMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const { expense: exp, income: inc } = summarizeRecords(recordsByDate.get(iso) || []);
    const isToday = iso === today;
    const isSelected = iso === state.selectedCalendarDate;

    html += `
      <button data-click="selectCalendarDay" data-value="${iso}" class="h-14 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between transition ${isSelected ? 'border-[#37352f] bg-notion-hover ring-1 ring-[#37352f]' : 'border-notion-border bg-white hover:bg-notion-hover/60'}">
        <span class="inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-medium ${isToday ? 'bg-rose-500 text-white' : 'text-notion-text'}">${d}</span>
        <div class="space-y-0.5 w-full overflow-hidden">
          ${exp > 0 ? `<div class="text-[10px] font-semibold text-rose-700 bg-rose-50 rounded px-1 truncate tabular-nums">-₹${Math.round(exp)}</div>` : ''}
          ${inc > 0 ? `<div class="hidden sm:block text-[10px] font-semibold text-emerald-700 bg-emerald-50 rounded px-1 truncate tabular-nums">+₹${Math.round(inc)}</div>` : ''}
        </div>
      </button>
    `;
  }
  document.getElementById('calendarGrid').innerHTML = html;

  const dayItems = recordsByDate.get(state.selectedCalendarDate) || [];
  const { expense, income, net } = summarizeRecords(dayItems);
  document.getElementById('calendarDayExpense').textContent = formatINR(expense);
  document.getElementById('calendarDayIncome').textContent = formatINR(income);
  const netEl = document.getElementById('calendarDayNet');
  netEl.textContent = (net < 0 ? '-' : '') + formatINR(net);
  netEl.classList.toggle('text-rose-700', net < 0);
  netEl.classList.toggle('text-emerald-700', net > 0);
  document.getElementById('calendarDayTitle').textContent = `${formatDateDisplay(state.selectedCalendarDate)} (${dayItems.length})`;
  document.getElementById('calendarDayEntries').innerHTML = dayItems.length === 0
    ? `<p class="text-xs text-notion-muted py-4 text-center">No entries on this day.</p>`
    : dayItems.map(renderRecordRow).join('');
}

export { changeCalendarMonth, goCalendarToday, selectCalendarDay, renderCalendar };
