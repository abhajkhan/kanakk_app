// App entry point: wire markup actions, initialize auth, and register the PWA.
import { state } from './state.js';
import { startAuth, setAuthMode, signInWithGoogle, handleEmailAuth, signOutUser } from './features/auth.js';
import { switchSheet, openSheetsModal, closeSheetsModal, createSheet, closeRenameSheet, submitRenameSheet } from './features/sheets.js';
import { openTagsModal, closeTagsModal, addTag, deleteTag } from './features/tags.js';
import { toggleTagFilter, setDateMode, onManualDateChange, resetFilters, applyFilters, updateDateControls } from './features/filters.js';
import { openRecordModal, closeRecordModal, setFormType, toggleFormTag, saveRecord, confirmDeleteRecord, promptDeleteById } from './features/records.js';
import { handleCSVImport } from './features/csv.js';
import { openExportModal, closeExportModal, setExportMode, setExportPreset, setExportDate, toggleExportTag, generateExport, downloadExport, shareExport, confirmExportSaved, discardExportSession } from './features/export.js';
import { switchView } from './views/index.js';
import { toggleGroup, loadMoreRecords } from './views/list.js';
import { changeCalendarMonth, goCalendarToday, selectCalendarDay } from './views/calendar.js';
import { bindConfirmation, closeConfirm, showToast } from './ui/feedback.js';
import { openMoreMenu, closeMoreMenu, bindMoreMenu, chooseImportCSV } from './ui/more-menu.js';

// Each data-* action maps explicitly to a handler. No inline JavaScript or eval.
// Delegation also supports elements created later by list/chart/calendar renderers.
const actions = {
  click: {
    signInWithGoogle: () => signInWithGoogle(),
    setAuthMode: (_, el) => setAuthMode(el.dataset.value),
    signOutUser: () => { closeMoreMenu(); return signOutUser(); },
    openSheetsModal: () => { closeMoreMenu(); openSheetsModal(); },
    closeSheetsModal: () => closeSheetsModal(),
    closeRenameSheet: () => closeRenameSheet(),
    openTagsModal: () => { closeMoreMenu(); openTagsModal(); },
    openMoreMenu, closeMoreMenu, chooseImportCSV,
    closeTagsModal: () => closeTagsModal(),
    deleteTag: (_, el) => deleteTag(el.dataset.value),
    openRecordModal: (_, el) => openRecordModal(el.dataset.value ?? null),
    addCalendarRecord: () => openRecordModal(null, state.selectedCalendarDate),
    closeRecordModal: () => closeRecordModal(),
    setFormType: (_, el) => setFormType(el.dataset.value),
    toggleFormTag: (_, el) => toggleFormTag(el.dataset.value),
    confirmDeleteRecord: () => confirmDeleteRecord(),
    promptDeleteById: (_, el) => promptDeleteById(el.dataset.value, el.dataset.name),
    openExportModal, closeExportModal, toggleExportTag, generateExport, downloadExport, shareExport, confirmExportSaved,
    resetFilters: () => resetFilters(),
    loadMoreRecords,
    toggleTagFilter: (_, el) => toggleTagFilter(el.dataset.value),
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
    setDateMode: (_, el) => setDateMode(el.value),
    handleCSVImport: event => handleCSVImport(event),
    setExportMode, setExportPreset, setExportDate,
  },
  input: {
    applyFilters: () => applyFilters(),
  },
  submit: {
    handleEmailAuth,
    createSheet,
    submitRenameSheet,
    saveRecord,
    addTag,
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

document.getElementById('exportModal').addEventListener('close', discardExportSession);
bindMoreMenu();
bindConfirmation();
updateDateControls();
startAuth();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .catch(error => console.warn('SW registration failed:', error));
  });
}
