// Files and playback: reading project files, audio stems, transport and keyboard shortcuts.
'use strict';

// file model
// UST and USTX notes keep both readings of their lyric; this picks the one to show
function applyUtauMode() {
  const on = !!fx.utauClean; let any = false;
  for (const { t } of allTracks()) for (const n of t.notes) {
    const u = n.u; if (!u) continue; any = true;
    if (on) { n.lyric = u.k.t; n.rest = u.k.k === 'rest'; n.conn = u.k.k === 'conn'; }
    else { n.lyric = u.old; n.rest = u.oldRest; n.conn = false; }
  }
  if (any) { S.linesDirty = true; if (S.lines) refreshLines(); tlSig = ''; }
}
function allTracks() { const r = []; for (const f of S.files) for (const t of f.tracks) r.push({ f, t }); return r; }
function recalc() {
  let end = 0, any = false;
  for (const { f, t } of allTracks()) { if (!t.on) continue; const sh = f.offset / 1000; for (const n of t.notes) { end = Math.max(end, n.t1 + sh); any = true; } }
  let d = any ? end + 1.5 : 8;
  if (S.buf) d = Math.max(d, S.buf.duration - S.shift);
  S.duration = Math.max(3, d);
  S.time = clamp(S.time, 0, S.duration);
  if (typeof syncRange === 'function') syncRange();
  const real = S.files[0];
  S.tm = real ? real.tm : null;
  let lo = 127, hi = 0;
  for (const { t } of allTracks()) { if (!t.on) continue; for (const n of t.notes) { lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch); } }
  if (lo > hi) { lo = 60; hi = 72; }
  lo = Math.floor(lo) - fx.pad; hi = Math.ceil(hi) + fx.pad;
  while (hi - lo < 11) { hi++; if (hi - lo < 11) lo--; }
  S.range = { lo, hi };
  $('#tEnd').textContent = fmt(S.duration);
  S.linesDirty = true; refreshLines(); renderVis();
}
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

function addProject(res, name) {
  const pal = S.P.palette;
  const f = { id: S.nextId++, name, fmt: res.fmt, variant: res.variant || '', tm: res.tm, offset: 0, tracks: res.tracks.map(t => ({ name: t.name, notes: t.notes, on: true, color: pal[S.ci++ % pal.length] })) };
  for (const t of f.tracks) { const c = look.tc[tkey(f, t)]; if (c) t.color = c; t.alpha = clamp(+look.ta[tkey(f, t)] || 100, 5, 100); }
  S.files.push(f); applyUtauMode();
}
// extension wins over the browser's guess: Chrome reports .mid as audio/mid
const PROJ_EXT = ['ustx', 'ust', 'mid', 'midi', 'vsq', 'vsqx', 'vpr', 'vprx', 'svp', 'ccs', 'tssln', 'zip', 'ntpj', 'xml', 'musicxml', 'mxl'];
async function addFiles(list) {
  const pj = Array.from(list).filter(f => /\.utav$/i.test(f.name));
  if (pj.length) { await openProject(pj[0]); list = Array.from(list).filter(f => !/\.utav$/i.test(f.name)); if (!list.length) return; }
  const files = Array.from(list), audio = [], proj = [];
  for (const f of files) { const e = f.name.split('.').pop().toLowerCase(); (PROJ_EXT.includes(e) ? proj : (['wav', 'mp3', 'ogg', 'flac', 'm4a', 'aac', 'opus'].includes(e) || f.type.startsWith('audio/') ? audio : proj)).push(f); }
  const errs = []; let added = 0, styled = '', vocalsMsg = '';
  for (const f of proj) {
    try {
      const r = await parseProjectFile(f, fx.bend);
      const first = !S.files.length;
      // only UST files stack, anything else replaces what's loaded
      const keep = r.fmt === 'UST' ? S.files.filter(x => x.fmt === 'UST') : [];
      if (keep.length !== S.files.length) { S.files = keep; if (!keep.length) S.ci = 0; }
      addProject(r, f.name); added++;
      if (r.vocals && !S.buf) { vocalsMsg = await loadVocals(r.vocals); }
      if (first && look.auto && FMT_STYLE[r.fmt] && look.preset !== FMT_STYLE[r.fmt]) { applyPreset(FMT_STYLE[r.fmt], true); styled = FMT_STYLE[r.fmt]; }
    } catch (e) { errs.push(f.name + ': ' + (e && e.message || 'could not be read')); }
  }
  for (const a of audio) await loadAudio(a);
  recalc(); renderProjects();
  if (errs.length) msg(errs.join('  |  '), 'err');
  else if (added) msg(added + (added === 1 ? ' project' : ' projects') + ' loaded.' + (styled ? ' Style: ' + styled + '.' : '') + vocalsMsg, 'ok');
}

// import tracks from another file into a loaded project
let impRes = null, impName = '';
$('#btnImp').addEventListener('click', () => { if (!S.files.length) { msg('Load a project first.', 'err'); return; } $('#fileImp').click(); });
$('#fileImp').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    let r;
    if (/\.utav$/i.test(f.name)) { const u = await UVProject.unpack(new Uint8Array(await f.arrayBuffer()), { makeTm: makeTempoMap }); r = { tracks: u.files.flatMap(x => x.tracks) }; }
    else r = await parseProjectFile(f, fx.bend);
    if (!r.tracks.length) { msg(f.name + ' has no tracks.', 'err'); return; }
    impRes = r; impName = f.name;
    const sel = h('select', { id: 'impTo' }, S.files.map(x => h('option', { value: x.id }, x.name)));
    $('#impBody').replaceChildren(
      h('div', { class: 'row stack' }, h('label', { for: 'impTo' }, 'Add to'), sel),
      h('div', { class: 'sec' }, impName),
      ...r.tracks.map((t, i) => h('label', { class: 'chk', for: 'impT' + i }, h('input', { type: 'checkbox', id: 'impT' + i, checked: true, 'data-i': i }), h('span', null, t.name + ' · ' + t.notes.length + ' notes'))));
    $('#impDlg').showModal();
  } catch (err) { msg(f.name + ': ' + (err && err.message || 'could not be read'), 'err'); }
});
$('#impNo').addEventListener('click', () => $('#impDlg').close());
$('#impOk').addEventListener('click', () => {
  const to = S.files.find(x => x.id == $('#impTo').value), pick = [...document.querySelectorAll('#impBody input[data-i]')].filter(c => c.checked).map(c => impRes.tracks[+c.dataset.i]);
  $('#impDlg').close(); if (!to || !pick.length) return;
  const pal = S.P.palette;
  for (const t of pick) {
    let name = t.name, n = 2; while (to.tracks.some(x => x.name === name)) name = t.name + ' (' + n++ + ')';
    const nt = { name, notes: t.notes, on: true, color: pal[S.ci++ % pal.length] };
    const c = look.tc[tkey(to, nt)]; if (c) nt.color = c; nt.alpha = clamp(+look.ta[tkey(to, nt)] || 100, 5, 100);
    to.tracks.push(nt);
  }
  applyUtauMode(); recalc(); renderProjects();
  msg(pick.length + (pick.length === 1 ? ' track' : ' tracks') + ' imported into ' + to.name + '.', 'ok');
});

// audio
async function ensureCtx() {
  if (!S.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; S.ctx = new AC();
    S.master = S.ctx.createGain(); S.master.gain.value = 1;
    S.dest = S.ctx.createMediaStreamDestination();
    S.master.connect(S.ctx.destination); S.master.connect(S.dest);
  }
  if (S.ctx.state !== 'running') { try { await S.ctx.resume(); } catch (e) {} }
}
// a NEUTRINO project that has been rendered carries the sound of every phrase; lay them end to end as the project's audio
async function loadVocals(list) {
  try {
    await ensureCtx(); const sr = S.ctx.sampleRate, parts = [];
    for (const v of list) { try { parts.push({ t0: v.t0, ab: await S.ctx.decodeAudioData(v.data.slice(0)) }); } catch (e) {} }
    if (!parts.length) return '';
    const end = Math.max(...parts.map(p => p.t0 + p.ab.duration)), out = S.ctx.createBuffer(1, Math.ceil(end * sr) + 1, sr), ch = out.getChannelData(0);
    for (const p of parts) {
      const o = Math.round(p.t0 * sr), n = p.ab.numberOfChannels;
      for (let c = 0; c < n; c++) { const d = p.ab.getChannelData(c); for (let i = 0; i < d.length && o + i < ch.length; i++) ch[o + i] += d[i] / n; }
    }
    S.shift = 0; addStem({ name: 'Rendered vocals', buf: out });
    return ' The rendered vocals were added as audio.';
  } catch (e) { return ''; }
}
async function loadAudio(file) {
  try {
    await ensureCtx();
    const ab = await file.arrayBuffer(), raw = new Uint8Array(ab.slice(0));
    const buf = await S.ctx.decodeAudioData(ab);
    addStem({ name: file.name, buf, bytes: raw }); msg('Audio: ' + file.name, 'ok');
  } catch (e) { msg('Could not read that audio. Try WAV, MP3 or OGG.', 'err'); }
}
// audio files are mixed into one buffer (S.buf), which playback, the waveform and every export read
function addStem(o) {
  S.stems.push({ id: S.nextId++, name: o.name, buf: o.buf, bytes: o.bytes || null, vol: o.vol == null ? 100 : o.vol, on: o.on !== false, off: o.off || 0 });
  rebuildMix(); if (S.playing) restartAudio(); recalc(); renderAudio();
}
function clearAudio() { S.stems = []; rebuildMix(); }
function rebuildMix() {
  const all = S.stems;
  if (!all.length) { S.buf = null; S.bufName = ''; S.audioRaw = null; return; }
  S.bufName = all.length === 1 ? all[0].name : all.length + ' audio files';
  const one = all.length === 1 && all[0].on && all[0].vol === 100 && !all[0].off;
  if (one) { S.buf = all[0].buf; S.audioRaw = all[0].bytes ? { buf: all[0].buf, name: all[0].name, bytes: all[0].bytes } : null; return; }
  S.audioRaw = null;
  const sr = S.ctx.sampleRate, play = all.filter(x => x.on && x.vol > 0);
  let len = Math.round(sr * 0.1);
  for (const x of play) len = Math.max(len, Math.ceil((x.off / 1000 + x.buf.duration) * sr) + 1);
  const out = S.ctx.createBuffer(2, len, sr), L = out.getChannelData(0), R = out.getChannelData(1);
  for (const x of play) {
    const g = x.vol / 100, o = Math.round(x.off / 1000 * sr), a = x.buf.getChannelData(0), b = x.buf.numberOfChannels > 1 ? x.buf.getChannelData(1) : a;
    for (let i = 0; i < a.length && o + i < len; i++) { L[o + i] += a[i] * g; R[o + i] += b[i] * g; }
  }
  S.buf = out;
}
let mixT = 0;
function mixSoon() { clearTimeout(mixT); mixT = setTimeout(() => { rebuildMix(); if (S.playing) restartAudio(); recalc(); tlSig = ''; save(); }, 150); }
function stopSrc() { if (S.src) { try { S.src.stop(); } catch (e) {} S.src.disconnect(); S.src = null; } }
function restartAudio() {
  stopSrc(); if (!S.buf || !S.ctx || !S.playing) return;
  const s = S.ctx.createBufferSource(); s.buffer = S.buf; s.connect(S.master);
  const a = S.time + S.shift;
  if (a >= 0) { if (a < S.buf.duration) s.start(0, a); else return; } else s.start(S.ctx.currentTime - a, 0);
  S.src = s;
}

// transport
async function play() {
  if (S.playing) return;
  await ensureCtx();
  if (S.time >= S.duration - 0.05) S.time = 0;
  S.playing = true; S.c0 = S.ctx.currentTime; S.t0 = S.time; S.prevT = S.time;
  restartAudio(); setPlayIcon(); bgSync();
}
function pause() { if (!S.playing) return; S.playing = false; stopSrc(); setPlayIcon(); bgSync(); }
function seek(t) {
  S.time = clamp(t, 0, S.duration); S.prevT = S.time; S.parts.length = 0;
  if (S.playing) { S.c0 = S.ctx.currentTime; S.t0 = S.time; restartAudio(); }
  bgSync(true);
}
function setPlayIcon() {
  $('#playIcon').innerHTML = S.playing ? '<path d="M3 1.5h3.4v13H3zM9.6 1.5H13v13H9.6z"/>' : '<path d="M3 1.5v13l11-6.5z"/>';
  $('#play').setAttribute('aria-label', S.playing ? 'Pause' : 'Play');
}
$('#play').addEventListener('click', () => S.playing ? pause() : play());
$('#toStart').addEventListener('click', () => seek(0));
// keyboard shortcuts: every action has a default key that can be changed in the Shortcuts dialog (kept in this browser)
const ACTIONS = [
  { id: 'play', l: 'Play or pause', k: ['Space'], fn: () => { S.playing ? pause() : play(); } },
  { id: 'start', l: 'Go to start', k: ['Home'], fn: () => seek(0) },
  { id: 'end', l: 'Go to end', k: ['End'], fn: () => seek(S.duration) },
  { id: 'back', l: 'Back 2 s', k: ['ArrowLeft'], fn: () => seek(S.time - 2) },
  { id: 'fwd', l: 'Forward 2 s', k: ['ArrowRight'], fn: () => seek(S.time + 2) },
  { id: 'back10', l: 'Back 10 s', k: ['Shift+ArrowLeft'], fn: () => seek(S.time - 10) },
  { id: 'fwd10', l: 'Forward 10 s', k: ['Shift+ArrowRight'], fn: () => seek(S.time + 10) },
  { id: 'zin', l: 'Zoom in', k: ['+', '='], fn: () => nudgeWindow(-1) },
  { id: 'zout', l: 'Zoom out', k: ['-', '_'], fn: () => nudgeWindow(1) },
  { id: 'full', l: 'Full screen', k: ['f'], fn: () => { if (document.fullscreenElement) document.exitFullscreen(); else if ($('#screen').requestFullscreen) $('#screen').requestFullscreen().catch(() => {}); } },
  { id: 'vz', l: 'Zoom preview', k: ['z'], fn: () => vzStep() },
  { id: 'vz0', l: 'Fit preview', k: ['0'], fn: () => vzReset() },
  { id: 'lyr', l: 'Lyric box on or off', k: ['l'], fn: () => { fx.lyrShow = !fx.lyrShow; syncVisInputs(); save(); msg('Lyric box ' + (fx.lyrShow ? 'on.' : 'off.')); } },
  { id: 'la', l: 'Loop start here', k: ['['], fn: () => loopPoint('a') },
  { id: 'lb', l: 'Loop end here', k: [']'], fn: () => loopPoint('b') },
  { id: 'mk', l: 'Add marker', k: ['m'], fn: () => addMarker() },
  { id: 'mkp', l: 'Previous marker', k: [','], fn: () => gotoMarker(-1) },
  { id: 'mkn', l: 'Next marker', k: ['.'], fn: () => gotoMarker(1) },
  { id: 'lt', l: 'Loop on or off', k: ['r'], fn: () => toggleLoop() },
  { id: 'lc', l: 'Clear loop', k: ['Escape'], fn: () => clearLoop() },
  { id: 't1', l: 'Media panel', k: ['1'], fn: () => gotoTab(0) },
  { id: 't2', l: 'Visuals tab', k: ['2'], fn: () => gotoTab(1) },
  { id: 't3', l: 'Themes tab', k: ['3'], fn: () => gotoTab(2) },
  { id: 't4', l: 'Export', k: ['4'], fn: () => openExport() },
  { id: 'help', l: 'Shortcuts', k: ['?', '/'], fn: () => openHelp() }
];
function gotoTab(i) { const b = document.querySelectorAll('.tabs button')[i]; if (b) b.click(); }
const KEYS0 = Object.fromEntries(ACTIONS.map(x => [x.id, x.k.slice()]));
try { const s = JSON.parse(localStorage.getItem('utaviewer.keys') || 'null'); if (s) for (const x of ACTIONS) if (Array.isArray(s[x.id])) x.k = s[x.id].filter(k => typeof k === 'string').slice(0, 3); } catch (e) {}
function saveKeys() { try { localStorage.setItem('utaviewer.keys', JSON.stringify(Object.fromEntries(ACTIONS.map(x => [x.id, x.k])))); } catch (e) {} }
function keyName(e) {
  if (/^(Space|Home|End|Arrow(Left|Right|Up|Down)|Escape|Enter|PageUp|PageDown)$/.test(e.code)) return (e.shiftKey && /Arrow/.test(e.code) ? 'Shift+' : '') + e.code;
  return e.key && e.key.length === 1 ? e.key.toLowerCase() : '';
}
function keyLabel(k) { return k.replace('Shift+', 'Shift ').replace('ArrowLeft', '←').replace('ArrowRight', '→').replace('ArrowUp', '↑').replace('ArrowDown', '↓').replace('Escape', 'Esc').replace('PageUp', 'Page up').replace('PageDown', 'Page down').replace(/^[a-z]$/, c => c.toUpperCase()); }
window.addEventListener('keydown', e => {
  if (S.rebind) {
    e.preventDefault(); e.stopImmediatePropagation();
    const x = ACTIONS.find(a => a.id === S.rebind), k = keyName(e);
    if (e.key === 'Escape') { S.rebind = null; renderHelp(); return; }
    if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
    for (const o of ACTIONS) if (o !== x) o.k = o.k.filter(z => z !== k);
    x.k = [k]; S.rebind = null; saveKeys(); renderHelp(); return;
  }
}, true);
window.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,select,textarea,button,dialog')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = keyName(e); if (!k) return;
  const x = ACTIONS.find(a => a.k.includes(k)); if (!x) return;
  e.preventDefault(); x.fn();
});
function renderHelp() {
  const dl = $('#helpList'); dl.replaceChildren();
  for (const x of ACTIONS) dl.append(h('dt', null, x.l), h('dd', null, h('button', { class: 'btn small kb', type: 'button', 'aria-label': x.l + ': ' + (x.k.map(keyLabel).join(' or ') || 'none') + '. Change', onclick: () => { S.rebind = x.id; renderHelp(); } }, S.rebind === x.id ? 'Press a key' : (x.k.map(keyLabel).join(' / ') || 'None'))));
  for (const [a, b] of [['Ctrl Z', 'Undo'], ['Ctrl Shift Z', 'Redo'], ['Ctrl S', 'Save project'], ['Drag audio', 'Slide the audio lane (Alt: free)'], ['Shift-drag', 'Loop a section on the timeline']]) dl.append(h('dt', null, a), h('dd', null, b));
}
function openHelp() { S.rebind = null; renderHelp(); $('#more').open = false; if (!$('#help').open) $('#help').showModal(); }
$('#helpReset').addEventListener('click', () => { for (const x of ACTIONS) x.k = KEYS0[x.id].slice(); S.rebind = null; saveKeys(); renderHelp(); });
function nudgeWindow(dir) { fx.window = clamp(Math.round(fx.window * (dir > 0 ? 1.25 : 0.8) * 2) / 2, 2, 24); syncControl('window'); save(); msg('Time window ' + fx.window + ' s'); }
$('#btnHelp').addEventListener('click', openHelp);
// the More menu closes on a click elsewhere or Escape
document.addEventListener('click', e => { const m = $('#more'); if (m.open && !m.contains(e.target)) m.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('#more').open = false; });
