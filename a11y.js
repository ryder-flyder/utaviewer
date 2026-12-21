// Accessibility: names for screen readers, arrow keys on tabs, a focusable timeline.
'use strict';

// accessibility: names and values for screen readers, arrow keys on the tabs, a focusable timeline
tlBody.setAttribute('role', 'slider'); tlBody.setAttribute('tabindex', '0'); tlBody.setAttribute('aria-label', 'Playback position. Arrow keys move, Space plays.'); tlBody.setAttribute('aria-valuemin', '0');
function a11yRanges() {
  for (const r of document.querySelectorAll('input[type=range]')) {
    const o = r.nextOutput || (r.parentElement && r.parentElement.querySelector('output')) || (r.parentElement && r.parentElement.querySelector('.ov,output')); if (o) r.setAttribute('aria-valuetext', o.textContent);
    if (!r.labels || !r.labels.length) { if (!r.getAttribute('aria-label')) { const l = r.closest('.row,.top,label'); const t = l && (l.querySelector('label,span')); if (t) r.setAttribute('aria-label', t.textContent.trim()); } }
  }
}
let a11yRaf = 0; window.addEventListener('input', () => { if (!a11yRaf) a11yRaf = requestAnimationFrame(() => { a11yRaf = 0; a11yRanges(); }); }, { passive: true });
document.addEventListener('click', () => setTimeout(a11yRanges, 50), { passive: true });
function initA11y() {
a11yRanges();
document.querySelectorAll('.tabs').forEach(tl => {
  const btns = [...tl.querySelectorAll('button')], rail = tl.closest('.rail');
  const sync = () => btns.forEach(b => { const on = b.getAttribute('aria-selected') === 'true'; b.tabIndex = on ? 0 : -1; const p = rail.querySelector('.pane[data-pane="' + b.dataset.tab + '"]'); if (p) { p.setAttribute('role', 'tabpanel'); if (!b.id) b.id = 'tab-' + b.dataset.tab; p.setAttribute('aria-labelledby', b.id); if (!p.id) p.id = 'pane-' + b.dataset.tab; b.setAttribute('aria-controls', p.id); } });
  sync(); btns.forEach(b => b.addEventListener('click', () => setTimeout(sync, 0)));
  tl.addEventListener('keydown', e => {
    const i = btns.indexOf(document.activeElement); if (i < 0 || !/^(ArrowLeft|ArrowRight|Home|End)$/.test(e.key)) return;
    e.preventDefault(); e.stopPropagation();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? btns.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length;
    btns[n].click(); btns[n].focus();
  });
});
}
