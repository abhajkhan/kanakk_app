import { state } from '../state.js';
import { addDoc, setDoc, onSnapshot, userCol, userDoc } from './firebase.js';
import { DEFAULT_CATEGORIES } from '../constants.js';
import { showToast } from '../ui/feedback.js';
import { renderSheetSwitcher, renderManageSheetsList } from '../features/sheets.js';
import { renderCategoryFilterBar, applyFilters } from '../features/filters.js';
import { renderManageCategoriesList } from '../features/categories.js';
import { renderFormCategoryPills } from '../features/records.js';

let unsubSheets = null;
let unsubCategories = null;
let unsubExpenses = null;

function detachDataListeners() {
  if (unsubSheets) { unsubSheets(); unsubSheets = null; }
  if (unsubCategories) { unsubCategories(); unsubCategories = null; }
  if (unsubExpenses) { unsubExpenses(); unsubExpenses = null; }
  state.sheets = [];
  state.categories = [];
  state.allExpenses = [];
  state.activeSheetId = null;
}

function attachDataListeners() {
  detachDataListeners();
  if (!state.currentUser) return;

  // 1. Sheets listener
  unsubSheets = onSnapshot(userCol('sheets'), async (snapshot) => {
    if (snapshot.empty) {
      // Auto-create default sheet
      const ref = await addDoc(userCol('sheets'), {
        name: 'Personal Expenses',
        emoji: '✍️',
        createdAt: Date.now(),
      });
      state.activeSheetId = ref.id;
      return;
    }
    state.sheets = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    if (!state.activeSheetId || !state.sheets.some(s => s.id === state.activeSheetId)) {
      state.activeSheetId = state.sheets[0].id;
    }
    renderSheetSwitcher();
    renderManageSheetsList();
    applyFilters();
  }, (err) => {
    showToast('Sync error (sheets)');
    console.error(err);
  });

  // 2. Categories listener
  unsubCategories = onSnapshot(userCol('categories'), async (snapshot) => {
    if (snapshot.empty) {
      // Seed default categories matching Notion palette
      for (const c of DEFAULT_CATEGORIES) {
        await setDoc(userDoc('categories', c.name.toLowerCase().replace(/[^a-z0-9]/g, '_')), c);
      }
      return;
    }
    state.categories = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name));
    renderCategoryFilterBar();
    renderManageCategoriesList();
    renderFormCategoryPills();
    applyFilters();
  }, (err) => {
    showToast('Sync error (categories)');
    console.error(err);
  });

  // 3. Expenses listener
  unsubExpenses = onSnapshot(userCol('expenses'), (snapshot) => {
    state.allExpenses = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    applyFilters();
  }, (err) => {
    showToast('Sync error (expenses)');
    console.error(err);
  });
}

export { attachDataListeners, detachDataListeners };
