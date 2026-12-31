import { state } from '../state.js';
import { renderGroupedList, stopListPagination } from './list.js';
import { renderOverviewChart } from './overview.js';
import { renderCalendar } from './calendar.js';
import { animateActiveView } from '../ui/motion.js';

function switchView(view) {
  if (!['list', 'overview', 'calendar'].includes(view)) return;
  const changed = state.activeView !== view;
  state.activeView = view;
  document.getElementById('viewList').classList.toggle('hidden', view !== 'list');
  document.getElementById('viewOverview').classList.toggle('hidden', view !== 'overview');
  document.getElementById('viewCalendar').classList.toggle('hidden', view !== 'calendar');

  const dMap = { list: 'tabList', overview: 'tabOverview', calendar: 'tabCalendar' };
  Object.entries(dMap).forEach(([k, id]) => {
    const item = document.getElementById(id);
    if (k === view) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });

  const mMap = { list: 'mTabList', overview: 'mTabOverview', calendar: 'mTabCalendar' };
  Object.entries(mMap).forEach(([k, id]) => {
    const item = document.getElementById(id);
    if (k === view) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });

  renderActiveView();
  if (changed) animateActiveView(view);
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
