import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { openMoreMenu, closeMoreMenu, bindMoreMenu, chooseImportCSV } from '../js/ui/more-menu.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('compact header and mobile navigation provide one visible global Add per breakpoint', () => {
  const html = read('index.html'), css = read('css/styles.css');
  const header = html.match(/<header[^>]*>[\s\S]*?<\/header>/)[0];
  const nav = html.match(/<nav id="mobileNav"[\s\S]*?<\/nav>/)[0];
  assert.equal((header.match(/data-click="openExportModal"/g) || []).length, 1);
  assert.equal((header.match(/data-click="openRecordModal"/g) || []).length, 1);
  assert.equal((nav.match(/data-click="openRecordModal"/g) || []).length, 1);
  assert.match(header, /app-add-desktop/);
  assert.doesNotMatch(header, /openSheetsModal|openTagsModal|signOutUser|handleCSVImport/);
  assert.match(css, /\.app-add-desktop\s*\{\s*display:\s*none/);
  const desktop = css.slice(css.indexOf('@media (min-width: 640px)'));
  assert.match(desktop, /\.app-add-desktop\s*\{\s*display:\s*inline-flex/);
  assert.match(desktop, /\.app-mobile-nav\s*\{\s*display:\s*none/);
  assert.match(nav, /id="mTabList"[^>]*aria-current="page"/);
  assert.match(read('js/views/index.js'), /setAttribute\('aria-current', 'page'\)/);
  assert.match(read('js/views/index.js'), /removeAttribute\('aria-current'\)/);
});

test('More has one management action per item and preserves account and CSV hooks', () => {
  const html = read('index.html');
  const menu = html.match(/<dialog id="moreMenu"[\s\S]*?<\/dialog>/)[0];
  for (const action of ['openSheetsModal','openTagsModal','chooseImportCSV','signOutUser']) {
    assert.equal((menu.match(new RegExp('data-click="' + action + '"','g')) || []).length, 1);
  }
  for (const id of ['userName','userEmail','userAvatar','userAvatarFallback','sheetSwitcher','activeSheetEmoji','csvImportInput']) {
    assert.equal((html.match(new RegExp('id="' + id + '"','g')) || []).length,1);
  }
  assert.match(html, /id="csvImportInput"[^>]*data-change="handleCSVImport"/);
  assert.match(menu, /data-click="closeMoreMenu" data-self/);
  const main = read('js/main.js');
  for (const action of ['openSheetsModal','openTagsModal','signOutUser']) {
    assert.match(main, new RegExp(action + ': \\(\\) => \\{ closeMoreMenu\\(\\); (?:return )?' + action + '\\('));
  }
  assert.match(read('js/services/sync.js'), /function detachDataListeners\(\) \{\s*closeMoreMenu\(\)/);
});

test('native dialog close resets expanded state and file picker opens after closing dialog', () => {
  let expanded, closeListener, opened=0, closed=0, picked=0;
  const original=globalThis.document;
  const dialog = {
    open:false,
    showModal(){ this.open=true; opened++; },
    close(){ this.open=false; closed++; closeListener?.(); },
    addEventListener(event,fn){ assert.equal(event,'close'); closeListener=fn; }
  };
  globalThis.document={getElementById(id){
    return {
      moreMenu:dialog,
      moreMenuTrigger:{setAttribute(name,value){assert.equal(name,'aria-expanded');expanded=value;}},
      csvImportInput:{click(){assert.equal(dialog.open,false); picked++;}}
    }[id];
  }};
  try {
    bindMoreMenu();
    openMoreMenu(); openMoreMenu();
    assert.equal(opened,1);
    assert.equal(expanded,'true');
    // Simulate the browser's Escape dismissal.
    dialog.close();
    assert.equal(expanded,'false');
    openMoreMenu(); chooseImportCSV();
    assert.equal(picked,1);
    assert.equal(closed,2);
    assert.equal(expanded,'false');
    closeMoreMenu();
    assert.equal(closed,2);
  } finally { globalThis.document=original; }
});
