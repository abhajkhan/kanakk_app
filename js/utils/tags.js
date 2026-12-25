// Record fields retain the old schema: categories = tags, tag = Income/Expense.
export function tagKey(name) {
  return typeof name === 'string' ? name.trim().toLowerCase() : '';
}

export function recordTags(record) {
  return Array.isArray(record?.categories) ? record.categories.filter(name => tagKey(name)) : [];
}

export function normalizeTags(tags) {
  const unique = new Map();
  for (const tag of Array.isArray(tags) ? tags : []) {
    const key = tagKey(tag?.name);
    if (key && !unique.has(key)) unique.set(key, { name: tag.name.trim(), color: tag.color || 'gray' });
  }
  return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// A missing tags field identifies a legacy sheet. Seed from tags actually used
// in its records, preserving colors from the old global catalogue where possible.
export function tagsForSheet(sheet, records, legacyCategories) {
  if (!sheet) return [];
  if (Array.isArray(sheet.tags)) return normalizeTags(sheet.tags);
  const colors = new Map(normalizeTags(legacyCategories).map(tag => [tagKey(tag.name), tag.color]));
  return normalizeTags(records.filter(record => record.sheetId === sheet.id).flatMap(record =>
    recordTags(record).map(name => ({ name, color: colors.get(tagKey(name)) || 'gray' }))
  ));
}

// Removed tags remain on historical records and are still filterable.
export function filterTagsForSheet(sheet, records, legacyCategories) {
  const tags = tagsForSheet(sheet, records, legacyCategories);
  if (!sheet) return tags;
  return normalizeTags([...tags, ...records.filter(record => record.sheetId === sheet.id)
    .flatMap(record => recordTags(record).map(name => ({ name, color: 'gray' })))]);
}

export function addTags(existing, additions) {
  return normalizeTags([...existing, ...additions]);
}

export function removeTag(existing, name) {
  return existing.filter(tag => tagKey(tag.name) !== tagKey(name));
}
