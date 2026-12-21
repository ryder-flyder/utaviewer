// Undo and redo.
'use strict';

// undo and redo: snapshots of the settings and of each track's on/off, color, opacity and offset.
// Loading or removing a project starts a fresh history, because those files are not kept in the snapshots.
let uidN = 0; const trackUid = t => t._uid || (t._uid = ++uidN);
const HS = { list: [], at: -1, busy: false, timer: 0, ids: '' };
function snapState() {
  return JSON.stringify({ fx, look, shift: S.shift, markers: S.markers, stems: S.stems.map(x => ({ id: x.id, vol: x.vol, on: x.on, off: x.off })), files: S.files.map(f => ({ id: f.id, offset: f.offset, tracks: f.tracks.map(t => ({ u: trackUid(t), n: t.name, on: t.on, color: t.color, alpha: t.alpha })) })) });
}
function histBtns() { $('#btnUndo').disabled = HS.at <= 0; $('#btnRedo').disabled = HS.at >= HS.list.length - 1; }
function histCheck() {
  clearTimeout(HS.timer); HS.timer = 0; if (HS.busy || S.exporting) return;
  const ids = S.files.map(f => f.id).join(',') + '/' + S.stems.map(x => x.id).join(','), cur = snapState();
  if (ids !== HS.ids || !HS.list.length) { HS.ids = ids; HS.list = [cur]; HS.at = 0; histBtns(); return; }
  if (cur === HS.list[HS.at]) return;
  HS.list.length = HS.at + 1; HS.list.push(cur); if (HS.list.length > 100) HS.list.shift();
  HS.at = HS.list.length - 1; histBtns();
}
function histSoon() { clearTimeout(HS.timer); HS.timer = setTimeout(histCheck, 450); }
function restoreState(str) {
  const s = JSON.parse(str);
  for (const k of Object.keys(fx)) delete fx[k]; Object.assign(fx, s.fx);
  for (const k of Object.keys(look)) delete look[k]; Object.assign(look, s.look);
  S.shift = s.shift || 0;
  for (const sf of s.files) {
    const f = S.files.find(x => x.id === sf.id); if (!f) continue;
    f.offset = sf.offset;
    // tracks come back in the saved order and under the saved names
    const left = f.tracks.slice(), order = [];
    for (const st of sf.tracks) {
      const j = left.findIndex(t => trackUid(t) === st.u); if (j < 0) continue;
      const t = left.splice(j, 1)[0]; t.on = st.on; t.color = st.color; t.alpha = st.alpha;
      if (t.name !== st.n) rekeyMaps(t.name, st.n, t);
      t.name = st.n; order.push(t);
    }
    f.tracks = order.concat(left);
  }
  S.markers = cleanMarkers(s.markers);
  for (const sx of s.stems || []) { const x = S.stems.find(y => y.id === sx.id); if (x) { x.vol = sx.vol; x.on = sx.on; x.off = sx.off; } }
  if (S.ctx || !S.stems.length) rebuildMix(); if (S.playing) restartAudio();
  applyUtauMode(); updateP(); setSize();
  for (const k in ctrlRefs) syncControl(k);
  syncWf(); syncWhen(); syncVisInputs(); syncColorInputs(); buildPresets(); syncShade(); syncBgMode();
  syncSize(); $('#caption').value = look.caption; $('#fps').value = look.fps; $('#mbps').value = look.mbps; $('#autoMp4').checked = !!look.autoMp4; $('#autoStyle').checked = !!look.auto; $('#alphaCodec').value = look.alphaCodec; syncTrackOpts();
  S.linesDirty = true; recalc(); renderProjects(); renderAudio(); renderVis(); tlSig = ''; save();
}
function histGo(d) {
  histCheck(); const n = HS.at + d; if (n < 0 || n >= HS.list.length) return;
  HS.at = n; HS.busy = true;
  try { restoreState(HS.list[n]); HS.list[n] = snapState(); } finally { HS.busy = false; }
  histBtns(); msg(d < 0 ? 'Undone.' : 'Redone.');
}
$('#btnUndo').addEventListener('click', () => histGo(-1));
$('#btnRedo').addEventListener('click', () => histGo(1));
for (const ev of ['input', 'change', 'pointerup', 'keyup']) window.addEventListener(ev, histSoon, { passive: true });
window.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  if (e.target.closest && e.target.closest('textarea,input[type=text],input[type=number]')) return;
  if (e.code === 'KeyZ') { e.preventDefault(); histGo(e.shiftKey ? 1 : -1); }
  else if (e.code === 'KeyY') { e.preventDefault(); histGo(1); }
});
histCheck();
