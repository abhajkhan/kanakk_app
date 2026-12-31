import { state } from '../state.js';
import { addDoc, updateDoc, deleteDoc, userCol, userDoc } from '../services/firebase.js';
import { showToast, openConfirm } from '../ui/feedback.js';
import { todayISO, escapeHtml } from '../utils/format.js';
import { NOTION_COLORS } from '../constants.js';
import { getSheetTags } from '../services/sheet-tags.js';
import { recordTags, tagKey, normalizeTags } from '../utils/tags.js';
import { recordWriteTimestamps } from '../utils/record-order.js';

let formType = 'Expense';
let formSheetId = null;
let formUid = null;

function openRecordModal(id = null, defaultDate = null) {
  if (!state.currentUser || !state.activeSheetId) return;
  formSheetId = state.activeSheetId;
  formUid = state.currentUser.uid;
  state.formTags.clear();
  const deleteBtn = document.getElementById('deleteRecordBtn');
  if (id) {
    const r = state.allExpenses.find(x => x.id === id);
    if (!r || r.sheetId !== formSheetId) return;
    document.getElementById('recordModalTitle').textContent = 'Edit Record';
    document.getElementById('recordId').value = r.id;
    document.getElementById('recordName').value = r.name;
    document.getElementById('recordAmount').value = Math.abs(r.amount);
    document.getElementById('recordDate').value = r.date;
    document.getElementById('recordNotes').value = r.notes || '';
    setFormType(r.tag || (r.amount > 0 ? 'Income' : 'Expense'));
    recordTags(r).forEach(c => state.formTags.add(c));
    deleteBtn.classList.remove('hidden');
  } else {
    document.getElementById('recordModalTitle').textContent = 'Add Record';
    document.getElementById('recordId').value = '';
    document.getElementById('recordName').value = '';
    document.getElementById('recordAmount').value = '';
    document.getElementById('recordDate').value = defaultDate || todayISO();
    document.getElementById('recordNotes').value = '';
    setFormType('Expense');
    deleteBtn.classList.add('hidden');
  }
  renderFormTagPills();
  document.getElementById('recordModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('recordName').focus(), 60);
}

function closeRecordModal() {
  document.getElementById('recordModal').classList.add('hidden');
  formSheetId = null;
  formUid = null;
  state.formTags.clear();
}

function setFormType(tag) {
  formType = tag;
  document.getElementById('typeBtnExpense').className = tag === 'Expense'
    ? 'py-2 rounded-lg text-sm font-semibold bg-white text-rose-700 shadow-sm border border-notion-border/60 transition'
    : 'py-2 rounded-lg text-sm font-medium text-notion-muted hover:text-notion-text transition';
  document.getElementById('typeBtnIncome').className = tag === 'Income'
    ? 'py-2 rounded-lg text-sm font-semibold bg-white text-emerald-700 shadow-sm border border-notion-border/60 transition'
    : 'py-2 rounded-lg text-sm font-medium text-notion-muted hover:text-notion-text transition';
}

function formTagOptions() {
  const original = state.allExpenses.find(r => r.id === document.getElementById('recordId').value && r.sheetId === formSheetId);
  return normalizeTags([...getSheetTags(formSheetId ?? state.activeSheetId),
    ...recordTags(original).map(name => ({ name, color: 'gray' }))]);
}

function renderFormTagPills() {
  const el = document.getElementById('formTagPills');
  const options = formTagOptions();
  const selectedKeys = new Set([...state.formTags].map(tagKey));
  el.innerHTML = options.length ? options.map(tag => {
    const s = NOTION_COLORS[tag.color] || NOTION_COLORS.gray;
    const selected = selectedKeys.has(tagKey(tag.name));
    return `
      <button type="button" data-click="toggleFormTag" data-value="${escapeHtml(tag.name)}" style="background:${selected ? s.bar : s.bg}; color:${selected ? '#fff' : s.text}; border-color:${selected ? s.bar : s.border};" class="px-3 py-1 rounded-full text-xs font-medium border transition active:scale-95">
        ${selected ? '✓ ' : ''}${escapeHtml(tag.name)}
      </button>
    `;
  }).join('') : '<p class="text-xs text-notion-muted">No tags for this sheet yet. Tags are optional.</p>';
}

function toggleFormTag(name) {
  const existing = [...state.formTags].find(value => tagKey(value) === tagKey(name));
  if (existing) state.formTags.delete(existing);
  else if (formTagOptions().some(tag => tagKey(tag.name) === tagKey(name))) state.formTags.add(name);
  renderFormTagPills();
}

async function saveRecord(e) {
  e.preventDefault();
  if (!state.currentUser || formUid !== state.currentUser.uid || !formSheetId || formSheetId !== state.activeSheetId) return;
  const id = document.getElementById('recordId').value;
  const name = document.getElementById('recordName').value.trim();
  const rawAmount = parseFloat(document.getElementById('recordAmount').value);
  const date = document.getElementById('recordDate').value;
  const notes = document.getElementById('recordNotes').value.trim();
  if (!name || isNaN(rawAmount) || rawAmount <= 0 || !date) return;

  const existing = id ? state.allExpenses.find(record => record.id === id && record.sheetId === formSheetId) : null;
  if (id && !existing) { showToast('Record no longer available'); return; }
  const allowed = new Set(formTagOptions().map(tag => tagKey(tag.name)));
  const payload = {
    sheetId: formSheetId,
    name,
    amount: formType === 'Expense' ? -Math.abs(rawAmount) : Math.abs(rawAmount),
    categories: normalizeTags([...state.formTags].map(name => ({ name }))).filter(tag => allowed.has(tagKey(tag.name))).map(tag => tag.name),
    date,
    tag: formType,
    notes,
    ...recordWriteTimestamps(existing),
  };

  closeRecordModal();
  if (id) {
    await updateDoc(userDoc('expenses', id), payload);
    showToast('Record updated');
  } else {
    await addDoc(userCol('expenses'), payload);
    showToast('Saved to cloud');
  }
}

function confirmDeleteRecord() {
  const id = document.getElementById('recordId').value;
  const name = document.getElementById('recordName').value || 'this record';
  if (!id) return;
  promptDeleteById(id, name, () => closeRecordModal());
}

function promptDeleteById(id, name, after = null) {
  const uid = state.currentUser?.uid;
  if (!uid) return;
  const ref = userDoc('expenses', id);
  openConfirm('Delete Record?', `Delete "${name}" permanently?`, 'Delete', async () => {
    if (state.currentUser?.uid !== uid) throw new Error('Account changed');
    await deleteDoc(ref);
    if (after) after();
    showToast('Deleted');
  });
}

export { openRecordModal, closeRecordModal, setFormType, renderFormTagPills, toggleFormTag, saveRecord, confirmDeleteRecord, promptDeleteById };
