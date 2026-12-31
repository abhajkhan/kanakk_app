// Store only the last sheet ID, scoped to the authenticated account on this device.
const keyFor = uid => `kanakk:last-sheet:${uid}`;
const fallback = new Map();
const volatile = new Set();

export function getLastSheetId(uid) {
  if (!uid) return null;
  if (volatile.has(uid)) return fallback.get(uid) ?? null;
  try {
    return globalThis.localStorage?.getItem(keyFor(uid)) ?? fallback.get(uid) ?? null;
  } catch {
    return fallback.get(uid) ?? null;
  }
}

export function rememberLastSheet(uid, sheetId) {
  if (!uid || !sheetId) return;
  fallback.set(uid, sheetId);
  try {
    globalThis.localStorage?.setItem(keyFor(uid), sheetId);
    volatile.delete(uid);
  } catch {
    // Private browsing / blocked storage must not prevent switching sheets.
    volatile.add(uid);
  }
}

// Cached snapshots may be incomplete. Do not overwrite the saved preference
// with an interim fallback until the server confirms the saved sheet is gone.
export function resolveSheetSelection(sheets, activeId, savedId, { restoring = true, fromCache = false } = {}) {
  const exists = id => !!id && sheets.some(sheet => sheet.id === id);
  const restore = restoring || !exists(activeId);
  const id = (restore && exists(savedId)) ? savedId : exists(activeId) ? activeId : sheets[0]?.id ?? null;
  const waiting = fromCache && restore && !!savedId && !exists(savedId);
  return { id, restoring: waiting, remember: !!id && !waiting && restore };
}
