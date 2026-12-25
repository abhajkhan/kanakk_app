import { state } from '../state.js';
import { NOTION_COLORS } from '../constants.js';

function getCategoryStyle(catName) {
  const found = state.categories.find(c => c.name.toLowerCase() === String(catName).toLowerCase());
  return NOTION_COLORS[found ? found.color : 'gray'] || NOTION_COLORS.gray;
}

export { getCategoryStyle };
