// Tracks: reorder, rename and render one video per track.
'use strict';

// reorder and rename tracks
function moveTrack(f, from, to) {
  if (to < 0 || to >= f.tracks.length || from === to) return;
  // the lyric track is stored as file:track numbers, so follow it to its new place
  let keep = null; const sel = look.lyrTrack;
  if (sel && sel !== 'auto') { const [fi, ti] = sel.split(':').map(Number), ff = S.files[fi]; if (ff && ff.tracks[ti]) keep = { ff, t: ff.tracks[ti] }; }
  const [t] = f.tracks.splice(from, 1); f.tracks.splice(to, 0, t);
  if (keep) look.lyrTrack = S.files.indexOf(keep.ff) + ':' + keep.ff.tracks.indexOf(keep.t);
  S.linesDirty = true; recalc(); renderProjects(); tlSig = ''; save(); histSoon();
}
function dragTrack(e, f, t, row) {
  if (e.button !== 0) return; e.preventDefault();
  const rows = [...row.parentNode.querySelectorAll(':scope > .trk')], from = rows.indexOf(row); let to = from;
  row.classList.add('drag');
  const mv = ev => {
    to = rows.length - 1;
    for (let i = 0; i < rows.length; i++) { const r = rows[i].getBoundingClientRect(); if (ev.clientY < r.top + r.height / 2) { to = i; break; } }
    rows.forEach((r, i) => { r.classList.toggle('dt', i === to && to !== from); });
  };
  const up = () => { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); rows.forEach(r => r.classList.remove('drag', 'dt')); moveTrack(f, from, to); };
  document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
}
function gripKey(e, f, t) {
  const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (!d) return;
  e.preventDefault(); e.stopPropagation(); const i = f.tracks.indexOf(t); moveTrack(f, i, i + d);
  const g = [...document.querySelectorAll('#fileList .grip')].find(b => b.getAttribute('aria-label') === 'Move track ' + t.name); if (g) g.focus();
}
// portraits and mouth images are kept by track name only, so move them unless another track still uses the old name
function rekeyMaps(old, n, t) {
  if (allTracks().some(x => x.t !== t && x.t.name === old)) return;
  for (const m of [S.ports, S.ls]) if (m.has(old)) { m.set(n, m.get(old)); m.delete(old); }
}
function renameTrack(f, t, nn) {
  nn = String(nn).trim().slice(0, 60); const old = t.name;
  if (!nn || nn === old) { renderProjects(); tlSig = ''; return; }
  let n = nn, k = 2; while (f.tracks.some(x => x !== t && x.name === n)) n = nn + ' (' + k++ + ')';
  const ok = f.name + '|' + old, nk = f.name + '|' + n;
  for (const o of [look.tc, look.ta]) if (ok in o) { o[nk] = o[ok]; delete o[ok]; }
  for (const k2 of Object.keys(look.lo)) if (k2.startsWith(ok + '|')) { look.lo[nk + k2.slice(ok.length)] = look.lo[k2]; delete look.lo[k2]; }
  if (old in look.pt && !allTracks().some(x => x.t !== t && x.t.name === old)) { look.pt[n] = look.pt[old]; delete look.pt[old]; }
  rekeyMaps(old, n, t);
  t.name = n; S.linesDirty = true; recalc(); renderProjects(); renderVis(); renderLs(); tlSig = ''; save(); histSoon();
}
function startRename(span, f, t) {
  const inp = h('input', { type: 'text', class: 'rn', value: t.name, maxlength: 60, 'aria-label': 'Track name' });
  span.replaceWith(inp); inp.focus(); inp.select();
  let done = false; const fin = ok => { if (done) return; done = true; if (ok) renameTrack(f, t, inp.value); else { renderProjects(); tlSig = ''; } };
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') fin(true); else if (e.key === 'Escape') fin(false); });
  inp.addEventListener('blur', () => fin(true));
  inp.addEventListener('pointerdown', e => e.stopPropagation());
}

// one video per track
async function renderEachTrack() {
  const list = allTracks().filter(x => x.t.on);
  if (list.length < 2) { msg('Turn on at least two tracks to render them one by one.', 'err'); return; }
  if (S.exporting || S.qrun) return;
  const base = projName(), was = list.map(x => x.t.on); let ok = 0;
  try {
    for (let i = 0; i < list.length; i++) {
      list.forEach((x, j) => { x.t.on = j === i; }); recalc();
      msg('Track ' + (i + 1) + ' of ' + list.length + ': ' + list[i].t.name);
      const res = await startExport();
      if (!res) break;
      await saveBlobAs(res.blob, base + '-' + list[i].t.name.replace(/[\\/:*?"<>|]+/g, '_') + '-utaviewer.' + res.ext); ok++;
    }
  } finally { list.forEach((x, j) => { x.t.on = was[j]; }); recalc(); renderProjects(); }
  msg(ok + (ok === 1 ? ' video saved.' : ' videos saved.'), ok === list.length ? 'ok' : 'err');
}
function syncTrackOpts() { $('#perTrack').checked = !!look.perTrack; $('#tlSnap').checked = !!look.snap; }
$('#perTrack').addEventListener('change', e => { look.perTrack = e.target.checked; save(); });
$('#tlSnap').addEventListener('change', e => { look.snap = e.target.checked; save(); });
