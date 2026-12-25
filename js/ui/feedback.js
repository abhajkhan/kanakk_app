let confirmCallback = null;
let confirmPending = false;

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

function openConfirm(title, message, btnText, onConfirm) {
  if (confirmPending) return;
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmMessage').textContent = message;
  document.getElementById('confirmActionBtn').textContent = btnText;
  confirmCallback = onConfirm;
  document.getElementById('confirmModal').classList.remove('hidden');
}

function closeConfirm() {
  if (confirmPending) return;
  document.getElementById('confirmModal').classList.add('hidden');
  confirmCallback = null;
}

function bindConfirmation() {
  document.getElementById('confirmActionBtn').addEventListener('click', async () => {
    if (!confirmCallback || confirmPending) return;
    const fn = confirmCallback;
    const button = document.getElementById('confirmActionBtn');
    const originalText = button.textContent;
    const cancel = document.getElementById('confirmCancelBtn');
    confirmPending = true;
    button.disabled = true;
    cancel.disabled = true;
    button.textContent = 'Working…';
    try {
      await fn();
    } catch (err) {
      console.error('Confirmed action failed:', err);
      showToast('Action failed. Check your connection or permissions and retry.');
    } finally {
      confirmPending = false;
      button.disabled = false;
      cancel.disabled = false;
      button.textContent = originalText;
      closeConfirm();
    }
  });
}

export { showToast, openConfirm, closeConfirm, bindConfirmation };
