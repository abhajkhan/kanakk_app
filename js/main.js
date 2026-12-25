// App entry point: wire markup actions, initialize auth, and register the PWA.
import { state } from './state.js';
import { startAuth, setAuthMode, signInWithGoogle, handleEmailAuth, signOutUser } from './features/auth.js';
import { switchSheet, openSheetsModal, closeSheetsModal, createSheet, closeRenameSheet, submitRenameSheet } from './features/sheets.js';
import { openCategoriesModal, closeCategoriesModal, addCategory, deleteCategory } from './features/categories.js';
import { toggleCategoryFilter, setDatePreset, onManualDateChange, resetFilters, applyFilters, updateDatePresetButtons } from './features/filters.js';
import { openRecordModal, closeRecordModal, setFormTag, toggleFormCategory, saveRecord, confirmDeleteRecord, promptDeleteById } from './features/records.js';
import { handleCSVImport, exportCSV } from './features/csv.js';
import { switchView } from './views/index.js';
import { toggleGroup } from './views/list.js';
import { changeCalendarMonth, goCalendarToday, selectCalendarDay } from './views/calendar.js';
import { bindConfirmation, closeConfirm, showToast } from './ui/feedback.js';

// Each data-* action maps explicitly to a handler. No inline JavaScript or eval.
// Delegation also supports elements created later by list/chart/calendar renderers.
const actions = {
  click: {
    signInWithGoogle: () => signInWithGoogle(),
    setAuthMode: (_, el) => setAuthMode(el.dataset.value),
    signOutUser: () => signOutUser(),
    openSheetsModal: () => openSheetsModal(),
    closeSheetsModal: () => closeSheetsModal(),
    closeRenameSheet: () => closeRenameSheet(),
    openCategoriesModal: () => openCategoriesModal(),
    closeCategoriesModal: () => closeCategoriesModal(),
    deleteCategory: (_, el) => deleteCategory(el.dataset.value, el.dataset.name),
    openRecordModal: (_, el) => openRecordModal(el.dataset.value ?? null),
    addCalendarRecord: () => openRecordModal(null, state.selectedCalendarDate),
    closeRecordModal: () => closeRecordModal(),
    setFormTag: (_, el) => setFormTag(el.dataset.value),
    toggleFormCategory: (_, el) => toggleFormCategory(el.dataset.value),
    confirmDeleteRecord: () => confirmDeleteRecord(),
    promptDeleteById: (_, el) => promptDeleteById(el.dataset.value, el.dataset.name),
    exportCSV: () => exportCSV(),
    resetFilters: () => resetFilters(),
    setDatePreset: (_, el) => setDatePreset(el.dataset.value),
    toggleCategoryFilter: (_, el) => toggleCategoryFilter(el.dataset.value),
    switchView: (_, el) => switchView(el.dataset.value),
    toggleGroup: (_, el) => toggleGroup(el.dataset.value),
    changeCalendarMonth: (_, el) => changeCalendarMonth(Number(el.dataset.value)),
    goCalendarToday: () => goCalendarToday(),
    selectCalendarDay: (_, el) => selectCalendarDay(el.dataset.value),
    closeConfirm: () => closeConfirm(),
  },
  change: {
    switchSheet: (_, el) => switchSheet(el.value),
    applyFilters: () => applyFilters(),
    onManualDateChange: () => onManualDateChange(),
    handleCSVImport: event => handleCSVImport(event),
  },
  input: {
    applyFilters: () => applyFilters(),
  },
  submit: {
    handleEmailAuth,
    createSheet,
    submitRenameSheet,
    saveRecord,
    addCategory,
  },
};

for (const [eventType, handlers] of Object.entries(actions)) {
  document.addEventListener(eventType, async event => {
    const element = event.target.closest?.(`[data-${eventType}]`);
    if (!element || (element.hasAttribute('data-self') && element !== event.target)) return;
    const action = element.dataset[eventType];
    if (!Object.hasOwn(handlers, action)) return;
    try {
      await handlers[action](event, element);
    } catch (error) {
      console.error(`Action failed: ${action}`, error);
      showToast('Action failed. Check your connection or permissions and retry.');
    }
  });
}

bindConfirmation();
updateDatePresetButtons();
startAuth();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch(error => console.warn('SW registration failed:', error));
  });
}
