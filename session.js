// Look files, project files (.utav), opening files from the desktop app and the light/dark switch.
'use strict';

// export shape and range
$('#fromHere').addEventListener('click', () => { $('#expFrom').value = S.time.toFixed(1); syncRange(); });
$('#toHere').addEventListener('click', () => { $('#expTo').value = S.time.toFixed(1); syncRange(); });
$('#expFrom').addEventListener('input', syncRange); $('#expTo').addEventListener('input', syncRange);
$('#rngAll').addEventListener('click', () => { $('#expFrom').value = ''; $('#expTo').value = ''; syncRange(); });

// look files
function saveBlobAs(blob, name) {
  if (S.dl) return S.dl.save({ filename: name, data: blob });
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); return Promise.resolve();
}

// project files (.utav): save and open the whole session, see project.js
const projName = () => ((S.files[0] || {}).name || 'utaviewer').replace(/\.[^.]+$/, '');
async function saveProject() {
  if (!S.files.length) { msg('Load a project first.', 'err'); return; }
  try {
    msg('Saving project...');
    const ls = [], ports = [];
    for (const [track, set] of S.ls) for (const k in set) if (set[k] && set[k].data) ls.push({ track, key: k, dataUrl: set[k].data });
    for (const [track, p] of S.ports) if (p && p.data) ports.push({ track, dataUrl: p.data });
    // every audio file is kept as it was loaded, with its volume and offset
    const stems = S.stems.map(x => {
      const o = { name: x.name, vol: x.vol, on: x.on, off: x.off };
      if (x.bytes) o.bytes = x.bytes; else o.wav = { sampleRate: x.buf.sampleRate, channels: Array.from({ length: Math.min(2, x.buf.numberOfChannels) }, (_, c) => x.buf.getChannelData(c)) };
      return o;
    });
    let bg = null;
    if (S.bg) bg = S.bg.kind === 'video' ? (S.bg.file ? { kind: 'video', name: S.bg.name, mime: S.bg.file.type, bytes: new Uint8Array(await S.bg.file.arrayBuffer()) } : null) : { kind: 'image', name: S.bg.name, dataUrl: S.bg.data };
    const res = await UVProject.pack({ files: S.files, stems, shift: S.shift, markers: S.markers, ls, ports, bg, fx, look, time: S.time, ci: S.ci, appVersion: VERSION });
    await saveBlobAs(new Blob([res.data], { type: 'application/zip' }), projName() + UVProject.EXT);
    msg('Project saved.' + (res.skipped.length ? ' Left out (too large): ' + res.skipped.join(', ') + '.' : ''), res.skipped.length ? 'err' : 'ok');
  } catch (e) { msg('Could not save the project. ' + (e && e.message || ''), 'err'); }
}
async function openProject(file) {
  let r;
  try { r = await UVProject.unpack(new Uint8Array(await file.arrayBuffer()), { makeTm: makeTempoMap }); }
  catch (e) { msg(file.name + ': ' + (e && e.message || 'could not be read'), 'err'); return; }
  pause(); stopSrc();
  // settings: plain values only, anything else falls back to the defaults
  const nfx = { ...FX0 }; migrateFx(r.fx); for (const k in r.fx) if (k !== '__proto__' && (r.fx[k] === null || typeof r.fx[k] !== 'object')) nfx[k] = r.fx[k];
  for (const k of Object.keys(fx)) delete fx[k]; Object.assign(fx, nfx);
  for (const k of Object.keys(look)) delete look[k]; Object.assign(look, LOOK0, r.look); delete look.__proto__;
  if (!look.colors || typeof look.colors !== 'object') look.colors = {};
  for (const k of ['tc', 'pt', 'ta', 'lo', 'themes', 'styles']) if (!look[k] || typeof look[k] !== 'object') look[k] = {};
  PRESETS['My theme'] = look.mine || Object.assign({}, PRESETS.Default, { g: 'Yours', fx: {} });
  for (const n in look.themes) { const P = cleanTheme({ dark: look.themes[n], light: look.themes[n].alt, fx: look.themes[n].fx }); if (P) PRESETS[n] = P; else delete look.themes[n]; }
  if (OLD_NAMES[look.preset]) look.preset = OLD_NAMES[look.preset];
  if (!PRESETS[look.preset]) look.preset = 'Default';
  // content
  S.files = r.files.map(f => Object.assign(f, { id: S.nextId++ })); S.ci = r.ci;
  S.ls = new Map(); S.ports = new Map(); clearAudio(); S.shift = 0; S.markers = cleanMarkers(r.markers);
  const bad = [];
  for (const l of r.ls) { try { const img = await imgFromSrc(l.dataUrl), set = S.ls.get(l.track) || {}; set[l.key] = { data: l.dataUrl, img }; S.ls.set(l.track, set); } catch (e) { bad.push('image'); } }
  for (const p of r.ports) { try { S.ports.set(p.track, { data: p.dataUrl, img: await imgFromSrc(p.dataUrl) }); } catch (e) { bad.push('portrait'); } }
  const stemList = r.stems && r.stems.length ? r.stems : r.audio ? [r.audio] : [];
  for (const a of stemList) {
    try { await ensureCtx(); S.stems.push({ id: S.nextId++, name: a.name, buf: await S.ctx.decodeAudioData(a.bytes.slice().buffer), bytes: a.bytes, vol: a.vol == null ? 100 : a.vol, on: a.on !== false, off: a.off || 0 }); }
    catch (e) { bad.push('audio'); }
  }
  if (stemList.length) { S.shift = r.shift != null ? r.shift : (r.audio ? r.audio.shift : 0); rebuildMix(); }
  clearBg();
  if (r.bg) {
    try {
      if (r.bg.kind === 'video') await setBg(new File([r.bg.bytes], r.bg.name, { type: r.bg.mime || 'video/mp4' }));
      else S.bg = { kind: 'image', el: await imgFromSrc(r.bg.dataUrl), data: r.bg.dataUrl, name: r.bg.name };
    } catch (e) { bad.push('background'); }
  }
  // interface
  S.time = clamp(r.time, 0, 1e6); S.prevT = S.time; S.parts.length = 0; S.loop = { a: null, b: null, on: false };
  applyUtauMode(); updateP(); setSize();
  for (const k in ctrlRefs) syncControl(k);
  syncWf(); syncWhen(); syncVisInputs(); syncColorInputs(); buildPresets(); syncShade(); syncBgMode();
  syncSize(); $('#caption').value = look.caption; $('#fps').value = look.fps; $('#mbps').value = look.mbps; $('#autoMp4').checked = !!look.autoMp4; $('#autoStyle').checked = !!look.auto; syncTrackOpts();
  S.linesDirty = true; recalc(); renderProjects(); renderAudio(); renderLs(); renderVis(); save();
  msg('Opened ' + file.name + '.' + (bad.length ? ' Could not restore: ' + [...new Set(bad)].join(', ') + '.' : ''), bad.length ? 'err' : 'ok');
}
$('#btnSave').addEventListener('click', saveProject);
// the desktop app passes in files it was opened with
if (window.uvDesktop) window.uvDesktop.onOpenFiles(list => addFiles(list.map(x => new File([x.bytes], x.name))));
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyS') { e.preventDefault(); saveProject(); } });
$('#themeName').value = look.preset === 'Default' || look.preset === 'My theme' ? '' : look.preset;
$('#themeSave').addEventListener('click', async () => {
  const cur = PRESETS[look.preset] || PRESETS.Default;
  const name = ($('#themeName').value.trim() || (look.preset === 'Default' ? 'My theme' : look.preset)).slice(0, 40);
  const mine = Object.assign({}, S.P); if (look.palette) mine.palette = look.palette.slice();
  const cv_ = variantOut(mine), other = cur.alt ? (look.shade === 'light' ? variantOut(cur) : variantOut(cur.alt)) : null;
  const o = {}; for (const k of STYLEKEYS) o[k] = fx[k];
  const doc = { utaviewer: 'theme', version: VERSION, name };
  if (other) { doc[look.shade === 'light' ? 'light' : 'dark'] = cv_; doc[look.shade === 'light' ? 'dark' : 'light'] = other; } else doc[S.P.light ? 'light' : 'dark'] = cv_;
  doc.fx = o;
  try { await saveBlobAs(new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.utatheme.json'); msg('Theme saved.', 'ok'); }
  catch (e) { if (!(e && e.code === 'declined')) msg('Could not save the theme.', 'err'); }
});
$('#themeLoad').addEventListener('click', () => $('#fileTheme').click());
$('#fileTheme').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if (f.size > 200000) throw new Error('big');
    const d = JSON.parse(await f.text()); if (!d || d.utaviewer !== 'theme') throw new Error('not a theme');
    const P = cleanTheme(d); if (!P) throw new Error('empty');
    const name = registerTheme(String(d.name || f.name.replace(/\.utatheme\.json$|\.json$/i, '') || 'Imported theme').slice(0, 40), P);
    if (d.dark && !d.light) look.shade = 'dark'; else if (d.light && !d.dark) look.shade = 'light';
    applyPreset(name); msg('Theme "' + name + '" added.', 'ok'); $('#themeName').value = name;
  } catch (er) { msg('Not a theme file.', 'err'); }
});
$('#themeRemove').addEventListener('click', () => { const n = look.preset; if (!look.themes[n]) return; delete look.themes[n]; delete PRESETS[n]; applyPreset('Default'); msg('Theme removed.', 'ok'); });

// light / dark: follows the system until you pick one
const THEMES = ['auto', 'light', 'dark'];
let theme = 'auto'; try { theme = localStorage.getItem('utaviewer.theme') || 'auto'; } catch (e) {}
if (!THEMES.includes(theme)) theme = 'auto';
function applyTheme() {
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  $('#btnTheme').textContent = 'Theme: ' + theme[0].toUpperCase() + theme.slice(1);
  try { localStorage.setItem('utaviewer.theme', theme); } catch (e) {}
}
$('#btnTheme').addEventListener('click', () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % 3]; applyTheme(); });
applyTheme();
