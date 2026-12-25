// Shared data and UI selections. Feature-only state stays in its module.
import { todayISO } from './utils/format.js';

export const state = {
  currentUser: null,
  sheets: [],
  activeSheetId: null,
  categories: [],
  allExpenses: [],
  filteredRecords: [],
  activeView: 'list',
  activeCategoryFilters: new Set(),
  formCategories: new Set(),
  selectedCalendarDate: todayISO(),
};
