const NOTION_COLORS = {
  blue:   { bg: '#e7f3f8', text: '#23688f', bar: '#5b9bd5', border: '#cde6f2' },
  gray:   { bg: '#f1f1ef', text: '#575652', bar: '#b4b3af', border: '#e3e2de' },
  pink:   { bg: '#f9eaf1', text: '#993e69', bar: '#d47fa6', border: '#f0d2e0' },
  purple: { bg: '#f3eef9', text: '#6940a5', bar: '#b78ce2', border: '#e2d6f3' },
  red:    { bg: '#fdebec', text: '#b03d3a', bar: '#e06c68', border: '#f8d2d3' },
  yellow: { bg: '#fbf3db', text: '#8f6916', bar: '#e6c25b', border: '#f4e4b5' },
  orange: { bg: '#faebdd', text: '#9c5221', bar: '#d98c53', border: '#f2d3b8' },
  green:  { bg: '#edf3ec', text: '#2f6a45', bar: '#64a87e', border: '#d2e4d0' },
};

const DEFAULT_CATEGORIES = [
  { name: 'IV', color: 'blue' },
  { name: 'Hostel', color: 'gray' },
  { name: 'Credit', color: 'pink' },
  { name: 'College', color: 'gray' },
  { name: 'Rent & Bills', color: 'purple' },
  { name: 'Others', color: 'red' },
  { name: 'Food', color: 'yellow' },
  { name: 'Travel', color: 'orange' },
  { name: 'Allowance', color: 'green' },
];

const SHEET_EMOJI_PRESETS = ['✍️', '💰', '🏠', '🍔', '🎓', '✈️', '🛒', '⚡', '🚗', '🎮', '💊', '🎉'];

export { NOTION_COLORS, DEFAULT_CATEGORIES, SHEET_EMOJI_PRESETS };
