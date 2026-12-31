// Animate only explicit navigation, not Firestore refreshes or lazy-loaded rows.
const viewIds = { list: 'viewList', overview: 'viewOverview', calendar: 'viewCalendar' };
let runningAnimation = null;

export function animateActiveView(view) {
  // Rapid switches cancel any previous fade. No animation is required to render.
  runningAnimation?.cancel();
  runningAnimation = null;
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const id = viewIds[view];
  if (!id) return;
  const element = document.getElementById(id);
  if (typeof element?.animate !== 'function') return;
  runningAnimation = element.animate([{ opacity: 0.6 }, { opacity: 1 }], {
    duration: 180,
    easing: 'cubic-bezier(0.2, 0.65, 0.3, 1)',
  });
}
