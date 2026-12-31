import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { animateActiveView } from '../js/ui/motion.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

test('branding uses original asset on header, login and auth loader; sheet remains selectable', () => {
  const html = read('index.html'), css = read('css/styles.css');
  const splash = html.slice(html.indexOf('<!-- AUTH LOADING SCREEN -->'),html.indexOf('<!-- AUTH / LOGIN SCREEN -->'));
  const header = html.match(/<header[^>]*>[\s\S]*?<\/header>/)[0];
  assert.match(splash,/src="\.\/icon-192\.png"/);
  assert.match(splash,/kanakk\./);
  assert.doesNotMatch(splash,/✍|animate-pulse/);
  assert.match(header,/src="\.\/icon-192\.png"/);
  assert.doesNotMatch(header,/app-brand-wordmark/);
  assert.match(header,/<h1 id="activeSheetName">/);
  assert.match(css,/#activeSheetName\s*\{[^}]*font-size:\s*16px;\s*font-weight:\s*700/);
  assert.match(css,/-webkit-line-clamp:\s*2/);
  assert.doesNotMatch(css,/app-brand-wordmark/);
  assert.match(css,/@media \(max-width: 399px\) \{[\s\S]*?\.app-export-button span \{ display: none; \}/);
  assert.match(header,/id="sheetSwitcher"[^>]*data-change="switchSheet"[^>]*aria-label="Switch expense sheet"/);
  assert.match(css,/\.app-sheet-picker\s*\{[^}]*min-height:\s*44px/);
  assert.match(read('js/features/sheets.js'),/headerName\.textContent = activeSheet\?\.name/);
  assert.match(read('js/features/auth.js'),/onAuthStateChanged\(auth, \(user\) => \{\s*document\.getElementById\('authLoadingScreen'\)\.classList\.add\('hidden'\)/);
});

test('motion hooks cover dialogs and toast, with discrete exit, fallback and reduced motion', () => {
  const html = read('index.html'), css = read('css/motion.css');
  for (const id of ['recordModal','sheetsModal','tagsModal','confirmModal','renameSheetModal']) {
    assert.match(html,new RegExp('id="' + id + '" class="motion-overlay hidden'));
  }
  assert.match(html,/id="toast"[^>]*class="motion-toast hidden/);
  assert.match(html,/href="\.\/css\/motion\.css"/);
  assert.match(css,/\.app-more-menu\[open\], \.export-dialog\[open\]/);
  assert.match(css,/@starting-style/);
  assert.match(css,/overlay var\(--kanakk-motion\) allow-discrete/);
  assert.match(css,/@supports not \(transition-behavior: allow-discrete\)/);
  assert.match(css,/@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css,/animation-duration: 0ms !important/);
  assert.match(read('js/views/index.js'),/if \(changed\) animateActiveView\(view\)/);
  assert.match(read('js/features/sheets.js'),/if \(changed\) animateActiveView\(state.activeView\)/);
});

test('explicit view change fades only its content, cancels previous fades and respects reduced motion', () => {
  const oldDoc = globalThis.document, oldMedia = globalThis.matchMedia;
  const calls = [];
  let reduced = false;
  globalThis.matchMedia = query => {
    assert.equal(query,'(prefers-reduced-motion: reduce)');
    return { matches: reduced };
  };
  globalThis.document = { getElementById(id) {
    if (id === 'viewCalendar') return {}; // older browser without WAAPI
    return { animate(frames, options) {
      calls.push([id,frames,options.duration]);
      return { cancel() { calls.push(['cancel',id]); } };
    }};
  }};
  try {
    animateActiveView('list');
    animateActiveView('overview');
    assert.deepEqual(calls.map(c=>c[0]),['viewList','cancel','viewOverview']);
    assert.equal(calls[0][2],180);
    assert.deepEqual(calls[0][1],[{opacity:0.6},{opacity:1}]);
    reduced = true;
    animateActiveView('list');
    assert.deepEqual(calls.at(-1),['cancel','viewOverview']);
    const count=calls.length;
    animateActiveView('overview');
    assert.equal(calls.length,count);
    reduced=false;
    animateActiveView('calendar'); animateActiveView('invalid');
    assert.equal(calls.length,count);
  } finally { globalThis.document=oldDoc; globalThis.matchMedia=oldMedia; }
});
