import { state } from '../state.js';
import { db, runTransaction, getDocsFromServer, query, where, userCol, userDoc } from './firebase.js';
import { tagsForSheet, filterTagsForSheet, normalizeTags } from '../utils/tags.js';

// Memoize by immutable snapshot references, avoiding a scan of all records for
// every tag pill in a large legacy sheet.
let sources = [];
const catalogueCache = new Map();
const filterCache = new Map();
function resetCacheIfChanged() {
  const current = [state.sheets, state.allExpenses, state.legacyCategories];
  if (current.some((value, index) => sources[index] !== value)) {
    sources = current;
    catalogueCache.clear();
    filterCache.clear();
  }
}

export function getSheetTags(sheetId = state.activeSheetId) {
  resetCacheIfChanged();
  if (!catalogueCache.has(sheetId)) catalogueCache.set(sheetId,
    tagsForSheet(state.sheets.find(sheet => sheet.id === sheetId), state.allExpenses, state.legacyCategories));
  return catalogueCache.get(sheetId);
}

export function getFilterTags(sheetId = state.activeSheetId) {
  resetCacheIfChanged();
  if (!filterCache.has(sheetId)) filterCache.set(sheetId,
    filterTagsForSheet(state.sheets.find(sheet => sheet.id === sheetId), state.allExpenses, state.legacyCategories));
  return filterCache.get(sheetId);
}

// Persist only the targeted sheet. A transaction preserves concurrent tag edits
// and avoids recreating a deleted sheet. Legacy data is read without modifying it.
export async function mutateSheetTags(sheetId, mutate) {
  const uid = state.currentUser?.uid;
  const sheet = state.sheets.find(item => item.id === sheetId);
  if (!uid || !sheet) throw new Error('Sheet is no longer available');
  const ref = userDoc('sheets', sheetId);
  let legacyTags;
  if (!Array.isArray(sheet.tags)) {
    const [expenses, categories] = await Promise.all([
      getDocsFromServer(query(userCol('expenses'), where('sheetId', '==', sheetId))),
      getDocsFromServer(userCol('categories')),
    ]);
    legacyTags = tagsForSheet({ id: sheetId }, expenses.docs.map(doc => doc.data()), categories.docs.map(doc => doc.data()));
  }
  return runTransaction(db, async transaction => {
    if (state.currentUser?.uid !== uid) throw new Error('Account changed');
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Sheet no longer exists');
    const stored = snapshot.data().tags;
    if (!Array.isArray(stored) && !legacyTags) throw new Error('Sheet tags changed; retry');
    const previous = Array.isArray(stored) ? normalizeTags(stored) : legacyTags;
    const next = normalizeTags(mutate(previous));
    transaction.update(ref, { tags: next });
    return next;
  });
}
