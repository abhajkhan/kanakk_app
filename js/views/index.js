import { state } from '../state.js';
import { renderGroupedList, stopListPagination } from './list.js';
import { renderOverviewChart } from './overview.js';
import { renderCalendar } from './calendar.js';

function switchView(view) {
  state.activeView = view;
  document.getElementById('viewList').classList.toggle('hidden', view !== 'list');
  document.getElementById('viewOverview').classList.toggle('hidden', view !== 'overview');
  document.getElementById('viewCalendar').classList.toggle('hidden', view !== 'calendar');

  const dMap = { list: 'tabList', overview: 'tabOverview', calendar: 'tabCalendar' };
  Object.entries(dMap).forEach(([k, id]) => {
    document.getElementById(id).className = k === view
      ? 'view-tab px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 bg-white text-notion-text shadow-sm border border-notion-border/60'
      : 'view-tab px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 text-notion-muted hover:text-notion-text';
  });

  const mMap = { list: 'mTabList', overview: 'mTabOverview', calendar: 'mTabCalendar' };
  Object.entries(mMap).forEach(([k, id]) => {
    document.getElementById(id).className = k === view
      ? 'flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-[#37352f]'
      : 'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-notion-subtle';
  });

  renderActiveView();
}

function renderActiveView() {
  if (state.activeView === 'list') renderGroupedList();
  else {
    stopListPagination();
    if (state.activeView === 'overview') renderOverviewChart();
    else if (state.activeView === 'calendar') renderCalendar();
  }
}

export { switchView, renderActiveView };
