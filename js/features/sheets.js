import { state } from '../state.js';
import { db, addDoc, updateDoc, query, where, getDocsFromServer, writeBatch, userCol, userDoc } from '../services/firebase.js';
import { SHEET_EMOJI_PRESETS } from '../constants.js';
import { showToast, openConfirm } from '../ui/feedback.js';
import { escapeHtml } from '../utils/format.js';
import { applyFilters, renderTagFilterBar } from './filters.js';
import { closeTagsModal, renderManageTagsList } from './tags.js';
import { closeRecordModal, renderFormTagPills } from './records.js';
import { getFilterTags } from '../services/sheet-tags.js';
import { recordTags, tagKey } from '../utils/tags.js';
import { rememberLastSheet } from '../utils/sheet-preference.js';
import { animateActiveView } from '../ui/motion.js';

let renameTargetSheetId = null;

function renderEmojiPresets(containerId, inputId, selectedEmoji = '✍️') {
  const input = document.getElementById(inputId);
  const presets = document.getElementById(containerId);
  if (!input || !presets) return;

  input.value = selectedEmoji || '✍️';
  presets.innerHTML = SHEET_EMOJI_PRESETS.map(
    (emoji) => `<button type="button" data-emoji="${emoji}" class="px-2 py-1 text-base rounded-md hover:bg-notion-hover transition">${emoji}</button>`
  ).join('');

  presets.onclick = (e) => {
    const btn = e.target.closest('button[data-emoji]');
    if (!btn) return;
    input.value = btn.dataset.emoji;
  };
}
function renderSheetSwitcher() {
  const sel = document.getElementById('sheetSwitcher');
  sel.innerHTML = state.sheets.map(s => {
    const icon = s.emoji || '✍️';
    return `<option value="${s.id}" ${s.id === state.activeSheetId ? 'selected' : ''}>${escapeHtml(s.name)}</option>`;
  }).join('');

  const activeSheet = state.sheets.find(s => s.id === state.activeSheetId);
  const activeEmoji = activeSheet?.emoji || '✍️';

  const headerIcon = document.getElementById('activeSheetEmoji');
  if (headerIcon) headerIcon.textContent = activeSheet ? activeEmoji : '';
  const headerName = document.getElementById('activeSheetName');
  if (headerName) headerName.textContent = activeSheet?.name || 'Select sheet';

  document.getElementById('chartSheetSubtitle').textContent = activeSheet
    ? `Sheet: ${activeEmoji} ${activeSheet.name}`
    : 'Breakdown for active sheet';
}

function refreshActiveSheet() {
  const available = new Set(getFilterTags().map(tag => tagKey(tag.name)));
  if (state.allExpenses.some(r => r.sheetId === state.activeSheetId && !recordTags(r).length)) available.add('');
  for (const key of state.activeTagFilters) if (!available.has(key)) state.activeTagFilters.delete(key);
  renderSheetSwitcher();
  renderManageSheetsList();
  renderTagFilterBar();
  renderManageTagsList();
  renderFormTagPills();
  applyFilters();
}

function selectActiveSheet(sheetId, { remember = false } = {}) {
  if (state.activeSheetId !== sheetId) {
    state.activeSheetId = sheetId;
    state.activeTagFilters.clear();
    closeTagsModal();
    closeRecordModal();
  }
  if (remember) rememberLastSheet(state.currentUser?.uid, sheetId);
  refreshActiveSheet();
}

function switchSheet(sheetId) {
  if (!state.sheets.some(sheet => sheet.id === sheetId)) return;
  const changed = state.activeSheetId !== sheetId;
  selectActiveSheet(sheetId, { remember: true });
  if (changed) animateActiveView(state.activeView);
  const s = state.sheets.find(x => x.id === sheetId);
  if (s) showToast(`Switched to "${s.emoji || '✍️'} ${s.name}"`);
}

function openSheetsModal() {
  renderManageSheetsList();
  renderEmojiPresets('newSheetEmojiPresets', 'newSheetEmoji', '✍️');
  document.getElementById('sheetsModal').classList.remove('hidden');
}

function closeSheetsModal() {
  document.getElementById('sheetsModal').classList.add('hidden');
}

function renderManageSheetsList() {
  const list = document.getElementById('manageSheetsList');
  list.innerHTML = state.sheets.map(s => {
    const icon = s.emoji || '✍️';
    return `
      <div class="px-3.5 py-2.5 flex items-center justify-between bg-white gap-2">
        <button type="button" data-action="switch" data-sheet-id="${escapeHtml(s.id)}" class="text-sm font-medium text-left truncate ${s.id === state.activeSheetId ? 'text-blue-700 font-semibold' : 'text-notion-text'}">
          ${s.id === state.activeSheetId ? '● ' : ''}${escapeHtml(icon)} ${escapeHtml(s.name)}
        </button>
        <div class="flex items-center gap-2 shrink-0">
          <button type="button" data-action="rename" data-sheet-id="${escapeHtml(s.id)}" class="text-xs text-notion-muted hover:text-notion-text font-medium">Rename</button>
          ${state.sheets.length > 1 ? `<button type="button" data-action="delete" data-sheet-id="${escapeHtml(s.id)}" class="text-xs text-rose-600 hover:underline font-medium">Delete</button>` : ''}
        </div>
      </div>
    `;
  }).join('');
  list.onclick = (event) => {
    const button = event.target.closest('button[data-sheet-id]');
    if (!button || !list.contains(button)) return;
    const sheet = state.sheets.find(s => s.id === button.dataset.sheetId);
    if (!sheet) return;

    if (button.dataset.action === 'switch') {
      switchSheet(sheet.id);
      closeSheetsModal();
    } else if (button.dataset.action === 'rename') {
      openRenameSheet(sheet.id, sheet.name, sheet.emoji);
    } else if (button.dataset.action === 'delete') {
      confirmDeleteSheet(sheet.id);
    }
  };
}

async function createSheet(e) {
  e.preventDefault();
  if (!state.currentUser) return;
  const input = document.getElementById('newSheetName');
  const emojiInput = document.getElementById('newSheetEmoji');
  const name = input.value.trim();
  const emoji = (emojiInput?.value || '✍️').trim() || '✍️';
  if (!name) return;

  const uid = state.currentUser.uid;
  const ref = await addDoc(userCol('sheets'), { name, emoji, tags: [], createdAt: Date.now() });
  if (state.currentUser?.uid !== uid) return;
  selectActiveSheet(ref.id, { remember: true });
  input.value = '';
  if (emojiInput) emojiInput.value = '✍️';
  showToast(`Created "${emoji} ${name}"`);
}

function openRenameSheet(id, currentName, currentEmoji = '✍️') {
  renameTargetSheetId = id;
  document.getElementById('renameSheetInput').value = currentName;
  renderEmojiPresets('renameSheetEmojiPresets', 'renameSheetEmoji', currentEmoji || '✍️');
  document.getElementById('renameSheetModal').classList.remove('hidden');
}

function closeRenameSheet() {
  document.getElementById('renameSheetModal').classList.add('hidden');
  renameTargetSheetId = null;
}

async function submitRenameSheet(e) {
  e.preventDefault();
  if (!state.currentUser || !renameTargetSheetId) return;
  const name = document.getElementById('renameSheetInput').value.trim();
  const emoji = (document.getElementById('renameSheetEmoji')?.value || '✍️').trim() || '✍️';
  if (!name) return;

  await updateDoc(userDoc('sheets', renameTargetSheetId), { name, emoji });
  closeRenameSheet();
  showToast('Sheet updated');
}

function confirmDeleteSheet(id) {
  const sheet = state.sheets.find(s => s.id === id);
  if (!state.currentUser || !sheet) return;
  if (state.sheets.length <= 1) {
    showToast('Keep at least one sheet. Create another sheet first.');
    return;
  }
  const uid = state.currentUser.uid;
  const name = sheet.name;
  openConfirm(
    'Delete Sheet?',
    `Are you sure you want to delete "${name}" and all expenses inside it? This cannot be undone.`,
    'Delete Sheet',
    async () => {
      if (state.currentUser?.uid !== uid || !state.sheets.some(s => s.id === id)) {
        showToast('Sheet is no longer available.');
        return;
      }
      if (state.sheets.length <= 1) {
        showToast('Keep at least one sheet. Create another sheet first.');
        return;
      }

      // Use the server's records, not a possibly incomplete local snapshot.
      const sheetRef = userDoc('sheets', id);
      const items = await getDocsFromServer(query(userCol('expenses'), where('sheetId', '==', id)));
      const refs = items.docs.map(item => item.ref);
      refs.push(sheetRef);

      // Delete in batches, keeping the sheet itself in the final batch.
      // If a large deletion fails partway through, the sheet remains for retry.
      for (let i = 0; i < refs.length; i += 400) {
        if (state.currentUser?.uid !== uid) throw new Error('Account changed during deletion');
        const batch = writeBatch(db);
        refs.slice(i, i + 400).forEach(ref => batch.delete(ref));
        await batch.commit();
      }
      showToast(`Deleted "${name}"`);
    }
  );
}

export { refreshActiveSheet, selectActiveSheet, renderSheetSwitcher, switchSheet, openSheetsModal, closeSheetsModal, renderManageSheetsList, createSheet, openRenameSheet, closeRenameSheet, submitRenameSheet, confirmDeleteSheet };
