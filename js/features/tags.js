import { state } from '../state.js';
import { getSheetTags, mutateSheetTags } from '../services/sheet-tags.js';
import { addTags, removeTag, tagKey } from '../utils/tags.js';
import { showToast, openConfirm } from '../ui/feedback.js';
import { escapeHtml } from '../utils/format.js';
import { NOTION_COLORS } from '../constants.js';

function openTagsModal() {
  if (!state.activeSheetId) return;
  renderManageTagsList();
  document.getElementById('tagsModal').classList.remove('hidden');
}

function closeTagsModal() {
  document.getElementById('tagsModal').classList.add('hidden');
}

function renderManageTagsList() {
  const sheet = state.sheets.find(item => item.id === state.activeSheetId);
  document.getElementById('tagsSheetName').textContent = sheet ? sheet.name : '';
  const list = document.getElementById('manageTagsList');
  const tags = getSheetTags();
  list.innerHTML = tags.length ? tags.map(tag => {
    const s = NOTION_COLORS[tag.color] || NOTION_COLORS.gray;
    return `
      <div class="px-3.5 py-2.5 flex items-center justify-between bg-white">
        <span style="background:${s.bg};color:${s.text};border-color:${s.border};" class="px-2.5 py-0.5 rounded-full text-xs font-medium border">${escapeHtml(tag.name)}</span>
        <button type="button" data-click="deleteTag" data-value="${escapeHtml(tag.name)}" class="text-xs text-rose-600 hover:underline font-medium">Remove</button>
      </div>
    `;
  }).join('') : '<p class="p-4 text-sm text-notion-muted text-center">No tags yet. Add a tag for this sheet.</p>';
}

async function addTag(e) {
  e.preventDefault();
  const sheetId = state.activeSheetId;
  if (!state.currentUser || !sheetId) return;
  const input = document.getElementById('newTagName');
  const color = document.getElementById('newTagColor').value;
  const name = input.value.trim();
  if (!name) return;
  if (getSheetTags(sheetId).some(tag => tagKey(tag.name) === tagKey(name))) {
    showToast('Tag already exists in this sheet');
    return;
  }
  await mutateSheetTags(sheetId, previous => addTags(previous, [{ name, color }]));
  if (state.activeSheetId === sheetId) input.value = '';
  showToast(`Added "${name}"`);
}

function deleteTag(name) {
  const sheetId = state.activeSheetId;
  const uid = state.currentUser?.uid;
  const sheet = state.sheets.find(item => item.id === sheetId);
  if (!sheet || !uid) return;
  openConfirm('Remove Tag?', `Remove "${name}" from "${sheet.name}"? Existing records keep their tags.`, 'Remove', async () => {
    if (state.currentUser?.uid !== uid) throw new Error('Account changed');
    await mutateSheetTags(sheetId, previous => removeTag(previous, name));
    showToast(`Removed "${name}"`);
  });
}

export { openTagsModal, closeTagsModal, renderManageTagsList, addTag, deleteTag };
