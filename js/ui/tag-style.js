import { getSheetTags } from '../services/sheet-tags.js';
import { tagKey } from '../utils/tags.js';
import { NOTION_COLORS } from '../constants.js';

export function getTagStyle(name, sheetId) {
  const tag = getSheetTags(sheetId).find(item => tagKey(item.name) === tagKey(name));
  return NOTION_COLORS[tag?.color] || NOTION_COLORS.gray;
}
