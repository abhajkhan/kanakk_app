// Sync status is observational: it never changes or retries a Firestore write.
const sources = ['sheets', 'expenses'];

const statuses = {
  checking: { label: 'Checking sync', symbol: '…', detail: 'Waiting for sheet and expense data from Firestore.' },
  cached: { label: 'Cached', symbol: '◷', detail: 'Showing data from the local cache. The server has not confirmed that it is current.' },
  syncing: { label: 'Syncing', symbol: '↑', detail: 'Waiting for Firestore to acknowledge local changes or confirm the write queue.' },
  offline: { label: 'Offline', symbol: '–', detail: 'Your device reports no connection. Data may be cached; cloud confirmation is unavailable.' },
  'offline-pending': { label: 'Offline · changes pending', symbol: '↑', detail: 'Local changes have not been confirmed by Firestore. Reconnect to resume syncing.' },
  error: { label: 'Sync unconfirmed', symbol: '!', detail: 'Firestore could not confirm sync. Check the connection or reopen the app.' },
  synced: { label: 'Synced', symbol: '✓', detail: 'Sheets and expenses are server-confirmed, and the local write queue has been acknowledged.' },
};

export function syncStatus(key) {
  return { key, ...statuses[key] };
}

export function deriveSyncStatus(snapshots, online, verification = 'unverified') {
  const values = sources.map(source => snapshots[source]);
  if (values.some(value => value?.error) || verification === 'error') return syncStatus('error');
  const pending = values.some(value => value?.hasPendingWrites === true);
  if (!online) return syncStatus(pending ? 'offline-pending' : 'offline');
  if (pending) return syncStatus('syncing');
  if (values.some(value => value?.fromCache === true)) return syncStatus('cached');
  if (values.some(value => !value || value.fromCache !== false || value.hasPendingWrites !== false)) return syncStatus('checking');
  return syncStatus(verification === 'clear' ? 'synced' : 'syncing');
}

// Collect both existing query snapshots. A non-blocking SDK write-queue
// confirmation also covers pending mutations that might not appear in query
// metadata (e.g. a locally removed document).
export function createSyncStatusMonitor({ online = true, confirmWrites, onChange }) {
  let connected = online;
  let snapshots = {};
  let verification = 'unverified';
  let revision = 0;
  let disposed = false;
  let lastKey = '';

  function publish() {
    if (disposed) return;
    const status = deriveSyncStatus(snapshots, connected, verification);
    if (status.key !== lastKey) {
      lastKey = status.key;
      onChange(status);
    }
  }

  function refresh() {
    if (disposed) return;
    const token = ++revision;
    verification = 'unverified';
    const canConfirm = connected && sources.every(source => {
      const value = snapshots[source];
      return value?.fromCache === false && value.hasPendingWrites === false && !value.error;
    });
    publish();
    if (!canConfirm) return;
    // No extra reads or writes. Do not block snapshots, forms or navigation.
    Promise.resolve().then(() => {
      if (disposed || token !== revision) return;
      return confirmWrites();
    }).then(() => {
      if (disposed || token !== revision) return;
      verification = 'clear';
      publish();
    }, () => {
      if (disposed || token !== revision) return;
      verification = 'error';
      publish();
    });
  }

  publish();
  return {
    observe(source, metadata) {
      if (disposed || !sources.includes(source)) return;
      snapshots[source] = {
        fromCache: connected ? metadata?.fromCache : true,
        hasPendingWrites: metadata?.hasPendingWrites,
      };
      refresh();
    },
    fail(source) {
      if (disposed || !sources.includes(source)) return;
      snapshots[source] = { error: true };
      refresh();
    },
    setOnline(value) {
      if (disposed || connected === value) return;
      connected = value;
      if (!connected) {
        // Prevent the previous server snapshot being shown as fresh immediately
        // after a reconnect. Only subsequent Firestore metadata can confirm it.
        for (const source of sources) {
          const snapshot = snapshots[source];
          if (snapshot && !snapshot.error) snapshots[source] = { ...snapshot, fromCache: true };
        }
      }
      refresh();
    },
    dispose() { disposed = true; revision++; },
  };
}
