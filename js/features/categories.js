import { state } from '../state.js';
import { setDoc, deleteDoc, userDoc } from '../services/firebase.js';
import { showToast, openConfirm } from '../ui/feedback.js';
import { escapeHtml } from '../utils/format.js';
import { NOTION_COLORS } from '../constants.js';

function openCategoriesModal() {
  renderManageCategoriesList();
  document.getElementById('categoriesModal').classList.remove('hidden');
}

function closeCategoriesModal() {
  document.getElementById('categoriesModal').classList.add('hidden');
}

function renderManageCategoriesList() {
  const list = document.getElementById('manageCategoriesList');
  list.innerHTML = state.categories.map(cat => {
    const s = NOTION_COLORS[cat.color] || NOTION_COLORS.gray;
    return `
      <div class="px-3.5 py-2.5 flex items-center justify-between bg-white">
        <span style="background:${s.bg};color:${s.text};border-color:${s.border};" class="px-2.5 py-0.5 rounded-full text-xs font-medium border">${escapeHtml(cat.name)}</span>
        <button data-click="deleteCategory" data-value="${escapeHtml(cat.id)}" data-name="${escapeHtml(cat.name)}" class="text-xs text-rose-600 hover:underline font-medium">Remove</button>
      </div>
    `;
  }).join('');
}

async function addCategory(e) {
  e.preventDefault();
  if (!state.currentUser) return;
  const input = document.getElementById('newCategoryName');
  const color = document.getElementById('newCategoryColor').value;
  const name = input.value.trim();
  if (!name) return;
  if (state.categories.some(c => c.name.toLowerCase() === name.toLowerCase())) {
    showToast('Category already exists');
    return;
  }
  const id = name.toLowerCase().replace(/[^a-z0-9]/g, '_') + '_' + Date.now().toString(36).slice(-3);
  await setDoc(userDoc('categories', id), { name, color });
  input.value = '';
  showToast(`Added "${name}"`);
}

function deleteCategory(id, name) {
  openConfirm('Remove Category?', `Remove "${name}" from your categories list?`, 'Remove', async () => {
    await deleteDoc(userDoc('categories', id));
    state.activeCategoryFilters.delete(name);
    state.formCategories.delete(name);
    showToast(`Removed "${name}"`);
  });
}

export { openCategoriesModal, closeCategoriesModal, renderManageCategoriesList, addCategory, deleteCategory };
