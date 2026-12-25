import { state } from '../state.js';
import { addDoc, updateDoc, deleteDoc, userCol, userDoc } from '../services/firebase.js';
import { showToast, openConfirm } from '../ui/feedback.js';
import { todayISO, escapeHtml } from '../utils/format.js';
import { NOTION_COLORS } from '../constants.js';

let formTag = 'Expense';

function openRecordModal(id = null, defaultDate = null) {
  state.formCategories.clear();
  const deleteBtn = document.getElementById('deleteRecordBtn');
  if (id) {
    const r = state.allExpenses.find(x => x.id === id);
    if (!r) return;
    document.getElementById('recordModalTitle').textContent = 'Edit Record';
    document.getElementById('recordId').value = r.id;
    document.getElementById('recordName').value = r.name;
    document.getElementById('recordAmount').value = Math.abs(r.amount);
    document.getElementById('recordDate').value = r.date;
    document.getElementById('recordNotes').value = r.notes || '';
    setFormTag(r.tag || (r.amount > 0 ? 'Income' : 'Expense'));
    (r.categories || []).forEach(c => state.formCategories.add(c));
    deleteBtn.classList.remove('hidden');
  } else {
    document.getElementById('recordModalTitle').textContent = 'Add Record';
    document.getElementById('recordId').value = '';
    document.getElementById('recordName').value = '';
    document.getElementById('recordAmount').value = '';
    document.getElementById('recordDate').value = defaultDate || todayISO();
    document.getElementById('recordNotes').value = '';
    setFormTag('Expense');
    deleteBtn.classList.add('hidden');
  }
  renderFormCategoryPills();
  document.getElementById('recordModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('recordName').focus(), 60);
}

function closeRecordModal() {
  document.getElementById('recordModal').classList.add('hidden');
}

function setFormTag(tag) {
  formTag = tag;
  document.getElementById('tagBtnExpense').className = tag === 'Expense'
    ? 'py-2 rounded-lg text-sm font-semibold bg-white text-rose-700 shadow-sm border border-notion-border/60 transition'
    : 'py-2 rounded-lg text-sm font-medium text-notion-muted hover:text-notion-text transition';
  document.getElementById('tagBtnIncome').className = tag === 'Income'
    ? 'py-2 rounded-lg text-sm font-semibold bg-white text-emerald-700 shadow-sm border border-notion-border/60 transition'
    : 'py-2 rounded-lg text-sm font-medium text-notion-muted hover:text-notion-text transition';
}

function renderFormCategoryPills() {
  const el = document.getElementById('formCategoryPills');
  el.innerHTML = state.categories.map(cat => {
    const s = NOTION_COLORS[cat.color] || NOTION_COLORS.gray;
    const selected = state.formCategories.has(cat.name);
    return `
      <button type="button" data-click="toggleFormCategory" data-value="${escapeHtml(cat.name)}" style="background:${selected ? s.bar : s.bg}; color:${selected ? '#fff' : s.text}; border-color:${selected ? s.bar : s.border};" class="px-3 py-1 rounded-full text-xs font-medium border transition active:scale-95">
        ${selected ? '✓ ' : ''}${escapeHtml(cat.name)}
      </button>
    `;
  }).join('');
}

function toggleFormCategory(name) {
  if (state.formCategories.has(name)) state.formCategories.delete(name);
  else state.formCategories.add(name);
  renderFormCategoryPills();
}

async function saveRecord(e) {
  e.preventDefault();
  if (!state.currentUser || !state.activeSheetId) return;
  const id = document.getElementById('recordId').value;
  const name = document.getElementById('recordName').value.trim();
  const rawAmount = parseFloat(document.getElementById('recordAmount').value);
  const date = document.getElementById('recordDate').value;
  const notes = document.getElementById('recordNotes').value.trim();
  if (!name || isNaN(rawAmount) || rawAmount <= 0 || !date) return;

  const payload = {
    sheetId: state.activeSheetId,
    name,
    amount: formTag === 'Expense' ? -Math.abs(rawAmount) : Math.abs(rawAmount),
    categories: state.formCategories.size > 0 ? Array.from(state.formCategories) : ['Others'],
    date,
    tag: formTag,
    notes,
    updatedAt: Date.now(),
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
  openConfirm('Delete Record?', `Delete "${name}" permanently?`, 'Delete', async () => {
    await deleteDoc(userDoc('expenses', id));
    if (after) after();
    showToast('Deleted');
  });
}

export { openRecordModal, closeRecordModal, setFormTag, renderFormCategoryPills, toggleFormCategory, saveRecord, confirmDeleteRecord, promptDeleteById };
