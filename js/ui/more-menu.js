// Keep the menu's native dialog lifecycle separate from sheet/tag/CSV actions.
const menu = () => document.getElementById('moreMenu');
const trigger = () => document.getElementById('moreMenuTrigger');

export function openMoreMenu() {
  if (!menu().open) menu().showModal();
  trigger().setAttribute('aria-expanded', 'true');
}

export function closeMoreMenu() {
  if (menu().open) menu().close();
  trigger().setAttribute('aria-expanded', 'false');
}

export function bindMoreMenu() {
  // Native Escape and programmatic close also reset the trigger state.
  menu().addEventListener('close', () => {
    trigger().setAttribute('aria-expanded', String(menu().open));
  });
}

export function chooseImportCSV() {
  closeMoreMenu();
  // Must run synchronously in the user click to preserve the file-picker gesture.
  document.getElementById('csvImportInput').click();
}
