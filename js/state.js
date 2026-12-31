// Shared data and UI selections. Feature-only state stays in its module.
import { todayISO } from './utils/format.js';

export const state = {
  currentUser: null,
  sheets: [],
  activeSheetId: null,
  legacyCategories: [],
  allExpenses: [],
  expensesReady: false,
  expensesFromCache: true,
  filteredRecords: [],
  activeView: 'list',
  dateFilterMode: 'all',
  activeTagFilters: new Set(),
  formTags: new Set(),
  selectedCalendarDate: todayISO(),
};
