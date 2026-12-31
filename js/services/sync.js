import { state } from '../state.js';
import { addDoc, onSnapshot, userCol } from './firebase.js';
import { showToast } from '../ui/feedback.js';
import { closeMoreMenu } from '../ui/more-menu.js';
import { refreshActiveSheet, selectActiveSheet } from '../features/sheets.js';
import { getLastSheetId, resolveSheetSelection } from '../utils/sheet-preference.js';

let unsubSheets = null;
let unsubLegacyCategories = null;
let unsubExpenses = null;

function detachDataListeners() {
  closeMoreMenu();
  document.getElementById('exportModal')?.close();
  if (unsubSheets) { unsubSheets(); unsubSheets = null; }
  if (unsubLegacyCategories) { unsubLegacyCategories(); unsubLegacyCategories = null; }
  if (unsubExpenses) { unsubExpenses(); unsubExpenses = null; }
  state.sheets = [];
  state.legacyCategories = [];
  state.allExpenses = [];
  state.expensesReady = false;
  state.expensesFromCache = true;
  state.filteredRecords = [];
  state.activeTagFilters.clear();
  selectActiveSheet(null);
}

function attachDataListeners() {
  detachDataListeners();
  if (!state.currentUser) return;
  const uid = state.currentUser.uid;

  let creatingDefault = false;
  let restoring = true;
  unsubSheets = onSnapshot(userCol('sheets'), { includeMetadataChanges: true }, async snapshot => {
    if (state.currentUser?.uid !== uid) return;
    if (snapshot.empty) {
      // Do not create a default sheet from an unconfirmed empty offline cache.
      if (snapshot.metadata?.fromCache || creatingDefault) return;
      state.sheets = [];
      selectActiveSheet(null);
      restoring = true;
      creatingDefault = true;
      try {
        await addDoc(userCol('sheets'), { name: 'Personal Expenses', emoji: '✍️', tags: [], createdAt: Date.now() });
      } catch (err) {
        showToast('Could not create the default sheet');
        console.error(err);
      } finally { creatingDefault = false; }
      return;
    }
    state.sheets = snapshot.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    const selection = resolveSheetSelection(state.sheets, state.activeSheetId, getLastSheetId(uid), { restoring, fromCache: !!snapshot.metadata?.fromCache });
    restoring = selection.restoring;
    selectActiveSheet(selection.id, { remember: selection.remember });
  }, err => {
    showToast('Sync error (sheets)');
    console.error(err);
  });

  // Read-only legacy palette; new tags are stored exclusively on their sheet.
  unsubLegacyCategories = onSnapshot(userCol('categories'), snapshot => {
    if (state.currentUser?.uid !== uid) return;
    state.legacyCategories = snapshot.docs.map(d => d.data());
    refreshActiveSheet();
  }, err => {
    console.warn('Legacy tag palette unavailable', err);
  });

  unsubExpenses = onSnapshot(userCol('expenses'), { includeMetadataChanges: true }, snapshot => {
    if (state.currentUser?.uid !== uid) return;
    state.allExpenses = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    state.expensesReady = true;
    state.expensesFromCache = !!snapshot.metadata?.fromCache || !!snapshot.metadata?.hasPendingWrites;
    refreshActiveSheet();
  }, err => {
    state.expensesReady = false;
    showToast('Sync error (expenses)');
    console.error(err);
  });
}

export { attachDataListeners, detachDataListeners };
