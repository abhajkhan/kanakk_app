// Render one compact header cue and an explanatory status in More.
export function renderSyncStatus(status) {
  const indicator = document.getElementById('syncIndicator');
  const symbol = document.getElementById('syncSymbol');
  const announcement = document.getElementById('syncAnnouncement');
  const detail = document.getElementById('syncDetail');
  const label = document.getElementById('syncLabel');
  const more = document.getElementById('syncMore');
  if (indicator) {
    indicator.dataset.status = status.key;
    indicator.title = status.label + ' — ' + status.detail;
  }
  if (symbol) symbol.textContent = status.symbol;
  if (announcement && announcement.textContent !== status.label) announcement.textContent = status.label;
  if (more) more.dataset.status = status.key;
  if (label) label.textContent = status.label;
  if (detail) detail.textContent = status.detail;
}
