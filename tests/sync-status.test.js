import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createSyncStatusMonitor, deriveSyncStatus } from '../js/utils/sync-status.js';
import { renderSyncStatus } from '../js/ui/sync-status.js';

const fresh = { fromCache: false, hasPendingWrites: false };
const cached = { fromCache: true, hasPendingWrites: false };
const pending = { fromCache: false, hasPendingWrites: true };
const offlinePending = { fromCache: true, hasPendingWrites: true };
const pair = (sheets = fresh, expenses = fresh) => ({ sheets, expenses });
const tick = () => new Promise(resolve => setImmediate(resolve));
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

test('status requires both fresh collections, no pending changes and acknowledged queue', () => {
  assert.equal(deriveSyncStatus({}, true, 'clear').key, 'checking');
  assert.equal(deriveSyncStatus({ sheets: fresh }, true, 'clear').key, 'checking');
  assert.equal(deriveSyncStatus(pair(fresh, {}), true, 'clear').key, 'checking');
  assert.equal(deriveSyncStatus(pair(fresh, cached), true, 'clear').key, 'cached');
  assert.equal(deriveSyncStatus(pair(pending, fresh), true, 'clear').key, 'syncing');
  assert.equal(deriveSyncStatus(pair(fresh, pending), true, 'clear').key, 'syncing');
  assert.equal(deriveSyncStatus(pair(), true, 'unverified').key, 'syncing');
  assert.equal(deriveSyncStatus(pair(), true, 'clear').key, 'synced');
  assert.equal(deriveSyncStatus(pair(), false, 'clear').key, 'offline');
  assert.equal(deriveSyncStatus(pair(fresh, offlinePending), false, 'clear').key, 'offline-pending');
  assert.equal(deriveSyncStatus(pair({error:true}), true, 'clear').key, 'error');
  assert.equal(deriveSyncStatus(pair(), true, 'error').key, 'error');
});

test('metadata-only acknowledgement and write queue confirmation advance to synced', async () => {
  const states = [], checks = [];
  const monitor = createSyncStatusMonitor({onChange:s=>states.push(s.key), confirmWrites:()=>{
    const check = deferred(); checks.push(check); return check.promise;
  }});
  monitor.observe('sheets', cached); monitor.observe('expenses', cached);
  await tick();
  assert.deepEqual(states,['checking','cached']);
  assert.equal(checks.length,0);
  monitor.observe('sheets',fresh); monitor.observe('expenses',pending);
  assert.equal(states.at(-1),'syncing');
  await tick();
  assert.equal(checks.length,0);
  monitor.observe('expenses',fresh);
  await tick();
  assert.equal(checks.length,1);
  assert.equal(states.at(-1),'syncing');
  // E.g. deleting a record may leave no pending document in the query snapshot,
  // but the SDK-wide write queue still has to be acknowledged.
  checks[0].resolve();
  await tick();
  assert.equal(states.at(-1),'synced');
  monitor.dispose();
});

test('offline invalidates freshness, reconnect does not incorrectly show synced', async () => {
  const states = [];
  const monitor = createSyncStatusMonitor({onChange:s=>states.push(s.key),confirmWrites:()=>Promise.resolve()});
  monitor.observe('sheets',fresh); monitor.observe('expenses',fresh);
  await tick();
  assert.equal(states.at(-1),'synced');
  monitor.setOnline(false);
  assert.equal(states.at(-1),'offline');
  monitor.observe('expenses',offlinePending);
  assert.equal(states.at(-1),'offline-pending');
  // Old metadata events received during offline must not restore freshness.
  monitor.observe('sheets',fresh);
  monitor.observe('expenses',fresh);
  monitor.setOnline(true);
  await tick();
  assert.equal(states.at(-1),'cached');
  monitor.observe('sheets',fresh);
  assert.equal(states.at(-1),'cached');
  monitor.observe('expenses',fresh);
  await tick();
  assert.equal(states.at(-1),'synced');
  monitor.dispose();
});

test('stale confirmation cannot turn newer changes, failures or a disposed session green', async () => {
  const states = [], checks = [];
  const monitor = createSyncStatusMonitor({onChange:s=>states.push(s.key),confirmWrites:()=>{
    const check=deferred(); checks.push(check); return check.promise;
  }});
  monitor.observe('sheets',fresh); monitor.observe('expenses',fresh);
  await tick();
  monitor.observe('expenses',pending);
  checks[0].resolve();
  await tick();
  assert.equal(states.at(-1),'syncing');
  monitor.observe('expenses',fresh);
  await tick();
  monitor.fail('expenses');
  checks[1].resolve();
  await tick();
  assert.equal(states.at(-1),'error');
  monitor.observe('expenses',fresh);
  await tick();
  monitor.dispose();
  const count=states.length;
  checks[2].resolve();
  await tick();
  assert.equal(states.length,count);
});

test('queue confirmation rejection is not mistaken for successful sync', async () => {
  const states = [];
  const monitor = createSyncStatusMonitor({onChange:s=>states.push(s.key),confirmWrites:()=>Promise.reject(Error('session changed'))});
  monitor.observe('sheets',fresh); monitor.observe('expenses',fresh);
  await tick();
  assert.equal(states.at(-1),'error');
  monitor.dispose();
});

test('binding displays the same status in header cue and More, and tolerates missing elements', () => {
  const original=globalThis.document;
  const ids=['syncIndicator','syncSymbol','syncAnnouncement','syncMore','syncLabel','syncDetail'];
  const elements=Object.fromEntries(ids.map(id=>[id,{dataset:{},textContent:''}]));
  globalThis.document={getElementById:id=>elements[id]};
  try {
    renderSyncStatus(deriveSyncStatus(pair(),true,'clear'));
    assert.equal(elements.syncIndicator.dataset.status,'synced');
    assert.equal(elements.syncMore.dataset.status,'synced');
    assert.equal(elements.syncSymbol.textContent,'✓');
    assert.equal(elements.syncLabel.textContent,'Synced');
    assert.equal(elements.syncAnnouncement.textContent,'Synced');
    renderSyncStatus(deriveSyncStatus(pair(fresh,cached),true,'clear'));
    assert.equal(elements.syncLabel.textContent,'Cached');
    assert.match(elements.syncDetail.textContent,/local cache/);
    delete elements.syncIndicator;
    assert.doesNotThrow(()=>renderSyncStatus(deriveSyncStatus({},false)));
  } finally {globalThis.document=original;}
});

test('existing listeners observe both metadata streams without changing export cache guards', () => {
  const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
  const service=read('js/services/sync.js');
  for (const source of ['sheets','expenses']) {
    assert.match(service,new RegExp("onSnapshot\\(userCol\\('"+source+"'\\), \\{ includeMetadataChanges: true \\}"));
    assert.match(service,new RegExp("monitor.observe\\('"+source+"', snapshot.metadata\\)"));
    assert.match(service,new RegExp("monitor.fail\\('"+source+"'\\)"));
  }
  assert.match(service,/confirmWrites: \(\) => waitForPendingWrites\(db\)/);
  assert.match(service,/state.expensesFromCache = !!snapshot.metadata\?\.fromCache \|\| !!snapshot.metadata\?\.hasPendingWrites/);
  assert.match(service,/syncMonitor\?\.dispose\(\)/);
  assert.match(read('index.html'),/id="syncAnnouncement"[^>]*role="status"/);
});
