// Preview zoom: wheel, drag, pinch, buttons and keys change the view only. Exports are not affected.
'use strict';

const vz = { z: 1, x: 0, y: 0 }, VZ_MAX = 8;
const vzRead = $('#vzRead'), vzPtr = new Map();
let vzPan = null, vzPinch = 0;

// keep the picture from being dragged out of the frame
function vzClamp() {
  if (vz.z <= 1.001) { vz.z = 1; vz.x = vz.y = 0; return; }
  const sr = scr.getBoundingClientRect(), mx = Math.max(0, (cv.offsetWidth * vz.z - sr.width) / 2 + 24), my = Math.max(0, (cv.offsetHeight * vz.z - sr.height) / 2 + 24);
  vz.x = clamp(vz.x, -mx, mx); vz.y = clamp(vz.y, -my, my);
}
function vzApply() {
  vzClamp();
  cv.style.transform = vz.z === 1 ? '' : 'translate(' + vz.x.toFixed(1) + 'px,' + vz.y.toFixed(1) + 'px) scale(' + vz.z.toFixed(4) + ')';
  scr.classList.toggle('zoomed', vz.z > 1);
  vzRead.textContent = vz.z === 1 ? 'Fit' : Math.round(vz.z * 100) + '%';
}
// zoom by a factor, keeping the point under (px, py) in place; no point means the centre
function vzBy(f, px, py) {
  const sr = scr.getBoundingClientRect(), nz = clamp(vz.z * f, 1, VZ_MAX), k = nz / vz.z;
  const dx = px == null ? 0 : px - (sr.left + sr.width / 2), dy = py == null ? 0 : py - (sr.top + sr.height / 2);
  vz.x = dx - (dx - vz.x) * k; vz.y = dy - (dy - vz.y) * k; vz.z = nz; vzApply();
}
const vzReset = () => { vz.z = 1; vzApply(); };
// the Z key: fit, 200%, 400%, back to fit
const vzStep = () => { if (vz.z < 1.9) vzBy(2 / vz.z); else if (vz.z < 3.9) vzBy(4 / vz.z); else vzReset(); };

scr.addEventListener('wheel', e => {
  if (e.target.closest('.vz')) return;
  e.preventDefault();
  const d = e.deltaY * (e.deltaMode === 1 ? 33 : 1);
  vzBy(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0016)), e.clientX, e.clientY);
}, { passive: false });
scr.addEventListener('pointerdown', e => {
  if (e.target.closest('.vz') || (e.pointerType === 'mouse' && e.button > 1)) return;
  vzPtr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (vzPtr.size === 2) { const [a, b] = [...vzPtr.values()]; vzPinch = Math.hypot(a.x - b.x, a.y - b.y); vzPan = null; return; }
  if (vz.z > 1) { vzPan = { id: e.pointerId, x: e.clientX, y: e.clientY, vx: vz.x, vy: vz.y }; scr.setPointerCapture(e.pointerId); scr.classList.add('panning'); e.preventDefault(); }
});
scr.addEventListener('pointermove', e => {
  if (!vzPtr.has(e.pointerId)) return;
  vzPtr.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (vzPtr.size === 2 && vzPinch) {
    const [a, b] = [...vzPtr.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d > 0) { vzBy(d / vzPinch, (a.x + b.x) / 2, (a.y + b.y) / 2); vzPinch = d; }
  } else if (vzPan && vzPan.id === e.pointerId) { vz.x = vzPan.vx + e.clientX - vzPan.x; vz.y = vzPan.vy + e.clientY - vzPan.y; vzApply(); }
});
const vzUp = e => { vzPtr.delete(e.pointerId); if (vzPtr.size < 2) vzPinch = 0; if (vzPan && vzPan.id === e.pointerId) { vzPan = null; scr.classList.remove('panning'); } };
scr.addEventListener('pointerup', vzUp); scr.addEventListener('pointercancel', vzUp);
scr.addEventListener('dblclick', e => { if (e.target.closest('.vz')) return; if (vz.z > 1) vzReset(); else vzBy(2, e.clientX, e.clientY); });
$('#vzIn').addEventListener('click', () => vzBy(1.5));
$('#vzOut').addEventListener('click', () => vzBy(1 / 1.5));
vzRead.addEventListener('click', vzReset);
if (window.ResizeObserver) { const ro = new ResizeObserver(vzApply); ro.observe(scr); ro.observe(cv); }
