// Timeline extras: markers, beat snapping and the overview strip.
'use strict';

// timeline markers, snapping and the overview strip
function cleanMarkers(a) { return (Array.isArray(a) ? a : []).filter(m => m && isFinite(+m.t) && +m.t >= 0).map(m => ({ t: +m.t, name: String(m.name || '').slice(0, 60) })).sort((x, y) => x.t - y.t); }
function snapBeat(ts) {
  const tm = S.tm; if (!look.snap || !tm) return ts;
  const sub = (tm.t2s(tm.res) - tm.t2s(0)) * tlPps >= 60 ? 2 : 1, q = tm.res / sub;
  return Math.max(0, tm.t2s(Math.round(tm.s2t(Math.max(0, ts)) / q) * q));
}
function addMarker(t, name) {
  t = clamp(snapBeat(t == null ? S.time : t), 0, S.duration);
  const near = S.markers.find(m => Math.abs(m.t - t) < 0.05); if (near) { msg('Marker "' + near.name + '" is already here.'); return near; }
  let n = S.markers.length + 1; const names = new Set(S.markers.map(m => m.name)); while (names.has('Marker ' + n)) n++;
  const m = { t, name: name || 'Marker ' + n }; S.markers.push(m); S.markers.sort((a, b) => a.t - b.t); tlSig = ''; save(); histSoon(); msg('Marker added at ' + fmt(t) + '.'); return m;
}
function gotoMarker(d) {
  const ms = S.markers; if (!ms.length) { msg('No markers yet. Press M to add one.'); return; }
  const t = S.time; const m = d > 0 ? ms.find(x => x.t > t + 0.01) : [...ms].reverse().find(x => x.t < t - 0.01);
  if (m) { seek(m.t); msg('Marker "' + m.name + '" at ' + fmt(m.t) + '.'); }
}
const mkHit = e => {
  const r = tlBody.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (y > RULER) return null;
  for (const m of S.markers) { const mx = m.t * tlPps; if (x >= mx - 6 && x <= mx + 8 + Math.min(120, (m.name.length || 1) * 6.5)) return m; }
  return null;
};
function editMarker(m) {
  const inp = h('input', { type: 'text', class: 'mkin', value: m.name, maxlength: 60, 'aria-label': 'Marker name' });
  inp.style.left = Math.round(m.t * tlPps + 6) + 'px'; tlBody.append(inp); inp.focus(); inp.select();
  let done = false; const fin = ok => { if (done) return; done = true; if (ok) { m.name = inp.value.trim().slice(0, 60) || m.name; save(); histSoon(); } inp.remove(); tlSig = ''; };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); });
  inp.addEventListener('blur', () => fin(true)); inp.addEventListener('pointerdown', e => e.stopPropagation());
}
tlBody.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; const m = mkHit(e); if (!m) return;
  e.stopImmediatePropagation(); e.preventDefault(); seek(m.t);
}, true);
tlBody.addEventListener('dblclick', e => { const m = mkHit(e); if (m) editMarker(m); else if (e.clientY - tlBody.getBoundingClientRect().top <= RULER) editMarker(addMarker(snapBeat((e.clientX - tlBody.getBoundingClientRect().left) / tlPps))); });
tlBody.addEventListener('contextmenu', e => { const m = mkHit(e); if (!m) return; e.preventDefault(); S.markers = S.markers.filter(x => x !== m); tlSig = ''; save(); histSoon(); msg('Marker "' + m.name + '" removed.'); });
// overview strip: the whole song at a glance, drag to scroll the timeline
const tlMini = $('#tlMini'); let miniKey = '', miniBase = null, miniDrag = false;
function drawMini() {
  const W = tlMini.clientWidth, Hh = tlMini.clientHeight; if (!W || !Hh) return;
  const dpr = window.devicePixelRatio || 1;
  if (tlMini.width !== Math.round(W * dpr)) { tlMini.width = Math.round(W * dpr); tlMini.height = Math.round(Hh * dpr); miniKey = ''; }
  const key = [W, S.duration.toFixed(2), S.files.map(f => f.offset + ':' + f.tracks.map(t => t.on + t.color + t.notes.length).join(',')).join('|'), S.buf ? S.buf.length : 0, S.markers.map(m => m.t + m.name).join(','), document.documentElement.dataset.theme || ''].join('#');
  const c = tlMini.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement), line = cs.getPropertyValue('--line').trim(), mute = cs.getPropertyValue('--mute').trim(), acc = cs.getPropertyValue('--accent').trim(), p2 = cs.getPropertyValue('--panel2').trim();
  if (key !== miniKey) {
    miniKey = key; miniBase = document.createElement('canvas'); miniBase.width = Math.round(W * dpr); miniBase.height = Math.round(Hh * dpr);
    const b = miniBase.getContext('2d'); b.setTransform(dpr, 0, 0, dpr, 0, 0); b.fillStyle = p2; b.fillRect(0, 0, W, Hh);
    const k = W / S.duration;
    if (S.buf) { const pk = audioPeaks(), x0 = -S.shift * k, w = S.buf.duration * k; b.fillStyle = mute; b.globalAlpha = 0.35; for (let x = 0; x < W; x++) { const i = Math.floor((x - x0) / w * pk.length); if (i < 0 || i >= pk.length) continue; const hh = Math.max(1, pk[i] * (Hh - 4)); b.fillRect(x, Hh / 2 - hh / 2, 1, hh); } b.globalAlpha = 1; }
    const trs = allTracks().filter(x => x.t.on); let lo = 127, hi = 0;
    for (const { t } of trs) for (const n of t.notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; }
    const span = Math.max(12, hi - lo);
    for (const { f, t } of trs) { b.fillStyle = t.color; b.globalAlpha = 0.9; const sh = f.offset / 1000; for (const n of t.notes) b.fillRect((n.t0 + sh) * k, 2 + (1 - (n.pitch - lo) / span) * (Hh - 7), Math.max(1, (n.t1 - n.t0) * k), 2); }
    b.globalAlpha = 1; b.fillStyle = acc; for (const m of S.markers) b.fillRect(Math.round(m.t * k), 0, 1.5, Hh);
  }
  c.clearRect(0, 0, W, Hh); c.drawImage(miniBase, 0, 0, W, Hh);
  const k = W / S.duration;
  if (S.loop.a != null && S.loop.b != null) { c.fillStyle = acc; c.globalAlpha = 0.18; c.fillRect(S.loop.a * k, 0, (S.loop.b - S.loop.a) * k, Hh); c.globalAlpha = 1; }
  const vl = tlScroll.scrollLeft / tlPps, vw = Math.max(0, tlScroll.clientWidth - 150) / tlPps;
  c.strokeStyle = acc; c.lineWidth = 1.5; c.strokeRect(vl * k + 0.75, 0.75, Math.min(vw, S.duration) * k - 1.5, Hh - 1.5);
  c.fillStyle = cs.getPropertyValue('--fg').trim(); c.fillRect(Math.round(S.time * k), 0, 1.5, Hh);
}
function miniScroll(e) { const r = tlMini.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width * S.duration, 0, S.duration); tlScroll.scrollLeft = Math.max(0, t * tlPps - (tlScroll.clientWidth - 150) / 2); }
tlMini.addEventListener('pointerdown', e => { miniDrag = true; tlMini.setPointerCapture(e.pointerId); miniScroll(e); });
tlMini.addEventListener('pointermove', e => { if (miniDrag) miniScroll(e); });
tlMini.addEventListener('pointerup', () => { miniDrag = false; }); tlMini.addEventListener('pointercancel', () => { miniDrag = false; });
tlMini.addEventListener('dblclick', e => { const r = tlMini.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * S.duration); });
