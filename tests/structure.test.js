import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
function walk(path) {
  return readdirSync(new URL(path, root), { withFileTypes: true }).flatMap(entry => {
    const child = path + entry.name;
    return entry.isDirectory() ? walk(child + '/') : [child];
  });
}

test('local JavaScript imports resolve to files', () => {
  for (const file of walk('js/').filter(f => f.endsWith('.js'))) {
    const source = read(file);
    for (const [, path] of source.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
      assert.ok(existsSync(new URL(path, new URL(file, root))), `${file}: ${path}`);
    }
  }
});
test('every local runtime module and stylesheet is precached', () => {
  const sw = read('sw.js');
  for (const file of [...walk('js/'), ...walk('css/'), 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png']) {
    assert.ok(sw.includes(`'./${file}'`), `Not cached: ${file}`);
  }
});
test('all declarative actions have a registered handler and no inline event code', () => {
  const sources = [read('index.html'), ...walk('js/').map(read)];
  const main = read('js/main.js');
  for (const source of sources) {
    assert.doesNotMatch(source, /\bon(?:click|input|change|submit)\s*=\s*"/);
    for (const [, action] of source.matchAll(/data-(?:click|input|change|submit)="(\w+)"/g)) {
      assert.match(main, new RegExp(`\\b${action}\\s*[:,}]`), `Unregistered: ${action}`);
    }
  }
});
