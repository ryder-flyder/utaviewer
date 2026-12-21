// Panels: project list, visual controls, preview size, tabs, resizable sidebars and file drops.
'use strict';

// project list UI
function renderProjects() {
  const box = $('#fileList'); box.replaceChildren();
  if (!S.files.length) { box.append(h('div', { class: 'empty' }, 'Nothing loaded yet.')); return; }
  for (const f of S.files) {
    const el = h('div', { class: 'file', style: 'margin-bottom:10px' },
      h('div', { class: 'fh' }, h('span', { class: 'fn', title: f.name }, f.name), h('span', { class: 'badge' }, f.fmt + (f.variant ? ' · ' + f.variant : '')),
        h('button', { class: 'btn small', type: 'button', 'aria-label': 'Remove file ' + f.name, onclick: () => { S.files = S.files.filter(x => x !== f); recalc(); renderProjects(); } }, 'Remove')));
    for (const t of f.tracks) {
      const row = h('div', { class: 'trk' },
        h('button', { class: 'grip', type: 'button', title: 'Drag to reorder', 'aria-label': 'Move track ' + t.name, onpointerdown: e => dragTrack(e, f, t, e.currentTarget.parentNode), onkeydown: e => gripKey(e, f, t) }, '\u22EE\u22EE'),
        h('input', { type: 'checkbox', checked: t.on, 'aria-label': 'Show track ' + t.name, onchange: e => { t.on = e.target.checked; recalc(); } }),
        h('input', { type: 'color', value: t.color, title: 'Note color for this track', 'aria-label': 'Color for ' + t.name, oninput: e => { t.color = e.target.value; look.tc[tkey(f, t)] = t.color; save(); }, onchange: () => renderProjects() }),
        h('span', { class: 'tn', title: 'Double-click to rename', ondblclick: e => startRename(e.currentTarget, f, t) }, t.name), h('span', { class: 'nc' }, t.notes.length + ' notes'),
        look.tc[tkey(f, t)] ? h('button', { class: 'btn small', type: 'button', title: 'Back to the theme color', 'aria-label': 'Reset color for ' + t.name, onclick: () => { delete look.tc[tkey(f, t)]; recolorTracks(); save(); } }, 'Reset') : null,
        h('label', { class: 'top' }, h('span', null, 'Opacity'),
          h('input', { type: 'range', min: 5, max: 100, step: 5, value: t.alpha, 'aria-label': 'Opacity for ' + t.name, oninput: e => { t.alpha = +e.target.value; if (t.alpha >= 100) delete look.ta[tkey(f, t)]; else look.ta[tkey(f, t)] = t.alpha; e.target.nextSibling.textContent = t.alpha + '%'; save(); } }),
          h('span', { class: 'ov' }, t.alpha + '%')));
      el.append(row);
    }
    el.append(h('div', { class: 'foff' }, h('label', { for: 'off' + f.id }, 'Time offset'),
      h('input', { id: 'off' + f.id, type: 'number', step: 10, value: f.offset, oninput: e => { f.offset = parseFloat(e.target.value) || 0; recalc(); } }), 'ms'));
    box.append(el);
  }
}
function renderAudio() {
  const b = $('#audioBox'); b.replaceChildren(); if (!S.stems.length) return;
  for (const x of S.stems) {
    b.append(h('div', { class: 'file', style: 'margin-bottom:10px' },
      h('div', { class: 'fh' }, h('span', { class: 'fn', title: x.name }, x.name), h('span', { class: 'badge' }, 'AUDIO'),
        h('button', { class: 'btn small', type: 'button', 'aria-label': 'Remove audio ' + x.name, onclick: () => { stopSrc(); S.stems = S.stems.filter(y => y !== x); rebuildMix(); if (S.playing) restartAudio(); recalc(); renderAudio(); } }, 'Remove')),
      h('div', { class: 'trk' },
        h('input', { type: 'checkbox', checked: x.on, 'aria-label': 'Play ' + x.name, onchange: e => { x.on = e.target.checked; mixSoon(); } }),
        h('label', { class: 'top', style: 'padding-left:0;flex:1 1 0' }, h('span', null, 'Volume'),
          h('input', { type: 'range', min: 0, max: 150, step: 5, value: x.vol, 'aria-label': 'Volume of ' + x.name, oninput: e => { x.vol = +e.target.value; e.target.nextSibling.textContent = x.vol + '%'; mixSoon(); } }),
          h('span', { class: 'ov' }, x.vol + '%'))),
      S.stems.length > 1 ? h('div', { class: 'foff' }, h('label', { for: 'so' + x.id }, 'Offset'),
        h('input', { id: 'so' + x.id, type: 'number', step: 10, min: 0, value: x.off, oninput: e => { x.off = Math.max(0, parseFloat(e.target.value) || 0); mixSoon(); } }), 'ms') : null));
  }
  b.append(h('div', { class: 'foff' }, h('label', { for: 'ash' }, 'Audio offset'),
    h('input', { id: 'ash', type: 'number', step: 10, value: Math.round(S.shift * 1000), oninput: e => { S.shift = (parseFloat(e.target.value) || 0) / 1000; recalc(); if (S.playing) restartAudio(); } }), 'ms'));
}

// effects + look UI
const ctrlRefs = {}, whenRows = [], wfRows = [];
// a control can appear in more than one place (Effects and the Editor tab), so every key keeps a list of its inputs
function syncControl(k) {
  for (const r of ctrlRefs[k] || []) { if (r.type === 'checkbox') r.checked = !!fx[k]; else { r.value = fx[k]; if (r.nextOutput) r.nextOutput.textContent = fx[k] + (r.u || ''); } }
}
function syncWhen() { for (const w of whenRows) w.el.hidden = !w.c.every(([k, v]) => fx[k] === v); }
function syncWf() { for (const e of wfRows) e.hidden = fx.wfStyle === 'off' || (e.dataset.show !== 'any' && !e.dataset.show.split(',').includes(fx.wfStyle)); }
const FXMAP = {}; for (const d of FXDEF) if (d.k) FXMAP[d.k] = d;
function makeCtl(d, pre) {
  const id = pre + d.k, put = (v) => { fx[d.k] = v; if (d.k === 'utauClean') { applyUtauMode(); } if (d.k.startsWith('pv')) { S.qDirty = true; S.adapt = 1; S.noUp = false; S.upTried = false; } syncControl(d.k); if (d.k === 'wfStyle') syncWf(); syncWhen(); save(); };
  const reg = inp => { (ctrlRefs[d.k] = ctrlRefs[d.k] || []).push(inp); return inp; };
  let el;
  if (d.t === 'color') {
    const inp = reg(h('input', { type: 'color', id, value: fx[d.k], oninput: e => put(e.target.value) }));
    el = h('label', { class: 'cell', for: id, style: 'margin:0' }, h('span', null, d.l), inp);
  } else if (d.t === 'toggle') {
    const inp = reg(h('input', { type: 'checkbox', id, checked: !!fx[d.k], onchange: e => put(e.target.checked) }));
    el = h('label', { class: 'chk', for: id }, inp, h('span', null, d.l));
  } else if (d.t === 'range') {
    const out = h('output', { for: id }, fx[d.k] + d.u);
    const inp = reg(h('input', { type: 'range', id, min: d.min, max: d.max, step: d.step, value: fx[d.k], oninput: e => { put(parseFloat(e.target.value)); if (d.k === 'pad') recalc(); } }));
    if (d.reload) inp.addEventListener('change', () => { if (S.files.some(f => f.fmt === 'MIDI')) msg('Bend range applies to new MIDI files.'); });
    inp.nextOutput = out; inp.u = d.u;
    el = h('div', { class: 'row r' }, h('label', { for: id }, d.l), out, inp);
  } else {
    const sel = reg(h('select', { id, onchange: e => put(e.target.value) }, d.opts.map(o => h('option', { value: o[0] }, o[1]))));
    sel.value = fx[d.k]; el = h('div', { class: 'row' }, h('label', { for: id }, d.l), sel);
    el.style.gridTemplateColumns = 'minmax(0,1fr)';
  }
  const tip = d.tip || TIPS[d.k]; if (tip) el.dataset.tip = tip;
  if (d.show) { el.dataset.show = d.show; wfRows.push(el); }
  if (d.when) whenRows.push({ el, c: Array.isArray(d.when[0]) ? d.when : [d.when] });
  return el;
}
function buildFx() {
  const pane = $('#fxPane'); let box = pane, first = true;
  for (const d of FXDEF) {
    if (d.ls) continue;
    if (d.sec) {
      const body = h('div', { class: 'acbody' }), det = h('details', { class: 'ac' }, h('summary', null, d.sec), body);
      if (first) { det.open = true; first = false; }
      pane.append(det); box = body; continue;
    }
    if (d.hint) { box.append(h('p', { class: 'hint' }, d.hint)); continue; }
    box.append(makeCtl(d, 'fx-'));
  }
  syncWf(); syncWhen();
  pane.append(myStylesBox());
  pane.append(h('button', { class: 'btn small', type: 'button', onclick: () => { fx = { ...FX0 }; for (const k in ctrlRefs) syncControl(k); syncVisInputs(); syncWf(); syncWhen(); save(); recalc(); } }, 'Reset visuals'));
}
const COLORDEF = [['bg1', 'Background top'], ['bg2', 'Background bottom'], ['rowW', 'Row, white key'], ['rowB', 'Row, black key'], ['grid', 'Grid lines'], ['keyW', 'Key, white'], ['keyB', 'Key, black'], ['play', 'Playhead'], ['pitch', 'Pitch curve'], ['act', 'Active outline'], ['edge', 'Note outline'], ['fg', 'Text']];
const colorRefs = {}, palRefs = [];
function syncColorInputs() {
  for (const [k] of COLORDEF) { const v = S.P[k]; colorRefs[k].value = /^#[0-9a-f]{6}$/i.test(v || '') ? v : (k === 'pitch' ? '#ffffff' : '#808080'); }
  S.P.palette.forEach((c, i) => { if (palRefs[i]) palRefs[i].value = c; });
}
function buildColorUI() {
  const grid = $('#colorGrid'), pal = $('#palette');
  for (const [k, l] of COLORDEF) {
    const id = 'col-' + k, inp = h('input', { type: 'color', id, oninput: e => { look.colors = look.colors || {}; look.colors[k] = e.target.value; updateP(); save(); } });
    colorRefs[k] = inp; grid.append(h('label', { class: 'cell', for: id }, h('span', null, l), inp));
  }
  for (let i = 0; i < 6; i++) {
    const inp = h('input', { type: 'color', 'aria-label': 'Palette color ' + (i + 1), oninput: () => { look.palette = palRefs.map(r => r.value); updateP(); save(); } });
    palRefs.push(inp); pal.append(inp);
  }
}
function recolorTracks(all) { const pal = S.P.palette; let i = 0; if (all) look.tc = {}; for (const { f, t } of allTracks()) { const c = look.tc[tkey(f, t)]; t.color = c || pal[i % pal.length]; i++; } S.ci = i; renderProjects(); if (all) save(); }
function applyPreset(name, auto) {
  if (!PRESETS[name]) return;
  look.preset = name; look.colors = {}; look.palette = null; if (!auto) look.auto = false;
  const p = presetOf(name);
  for (const k of STYLEKEYS) fx[k] = (p.fx && p.fx[k] !== undefined) ? p.fx[k] : FX0[k];
  updateP(); recolorTracks();
  for (const k in ctrlRefs) syncControl(k);
  syncColorInputs(); $('#autoStyle').checked = !!look.auto; save(); buildPresets(); syncShade();
}
function buildPresets() {
  const box = $('#presetGroups'); box.replaceChildren();
  let open = {}; try { open = JSON.parse(localStorage.getItem('utaviewer.pg') || '{}') || {}; } catch (e) {}
  const groups = [['Yours', 'Yours'], ['Editors', 'Editor styles'], ['Characters', 'Characters'], ['Colors', 'Color themes']];
  const btn = name => {
    const P = presetOf(name);
    return h('button', { class: 'preset', type: 'button', 'aria-pressed': String(look.preset === name), onclick: () => applyPreset(name) },
      h('div', { class: 'sw' }, h('i', { style: 'background:' + P.bg1 }), P.palette.slice(0, 4).map(c => h('i', { style: 'background:' + c }))), h('span', null, PRESETS[name].label || name));
  };
  for (const [g, title] of groups) {
    const names = Object.keys(PRESETS).filter(n => PRESETS[n].g === g); if (!names.length) continue;
    const here = names.includes(look.preset), isOpen = g in open ? !!open[g] : (here || g === 'Yours');
    const d = h('details', { class: 'pg' },
      h('summary', null, h('span', { class: 'pgt' }, title), h('span', { class: 'pgn' }, here && !isOpen ? PRESETS[look.preset].label ? PRESETS[look.preset].shade + ' ' + PRESETS[look.preset].label : look.preset : String(names.length))));
    if (isOpen) d.open = true;
    d.addEventListener('toggle', () => { open[g] = d.open; try { localStorage.setItem('utaviewer.pg', JSON.stringify(open)); } catch (e) {} const n = d.querySelector('.pgn'); if (n) n.textContent = here && !d.open ? (PRESETS[look.preset].label ? PRESETS[look.preset].shade + ' ' + PRESETS[look.preset].label : look.preset) : String(names.length); });
    if (g === 'Colors') {
      for (const sh of ['Black', 'White']) {
        d.append(h('div', { class: 'sub' }, sh + ' and a color'));
        d.append(h('div', { class: 'presets' }, names.filter(n => PRESETS[n].shade === sh).map(btn)));
      }
    } else d.append(h('div', { class: 'presets' }, names.map(btn)));
    box.append(d);
  }
}
function syncShade() {
  const has = !!(PRESETS[look.preset] && PRESETS[look.preset].alt);
  document.querySelectorAll('#shade button').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === look.shade)); b.disabled = !has; });
  $('#themeRemove').hidden = !look.themes[look.preset];
}
document.querySelectorAll('#shade button').forEach(b => b.addEventListener('click', () => { look.shade = b.dataset.v; applyPreset(look.preset, look.auto); syncShade(); }));
$('#autoStyle').addEventListener('change', e => { look.auto = e.target.checked; save(); });
$('#applyPal').addEventListener('click', () => recolorTracks(true));
$('#resetColors').addEventListener('click', () => applyPreset(look.preset, true));
$('#saveMine').addEventListener('click', () => {
  const o = {}; for (const k of STYLEKEYS) o[k] = fx[k];
  const P = {}; for (const k in S.P) if (!['light', 'pitchRgb', 'edgeRgb', 'actC'].includes(k)) P[k] = S.P[k];
  PRESETS['My theme'] = Object.assign(P, { g: 'Yours', fx: o }); look.mine = PRESETS['My theme'];
  look.preset = 'My theme'; look.colors = {}; look.palette = null; updateP(); save(); buildPresets(); msg('Saved as My theme.', 'ok');
});
// The preview is drawn at the size it is shown (or a chosen scale), never bigger than the video size.
// Recording always switches to the full video size first.
S.adapt = 1;
function previewScale() {
  if (S.fullRes) return 1;
  if (fx.pvQ !== 'auto') return parseFloat(fx.pvQ) || 1;
  const r = cv.getBoundingClientRect(), w = look.size.split('x').map(Number)[0];
  const fit = r.width > 20 ? Math.min(1, r.width * (window.devicePixelRatio || 1) / w) : 1;
  return Math.max(0.25, Math.round(fit * S.adapt * 20) / 20);
}
function applyRes() {
  S.qDirty = false; const [w, hh] = look.size.split('x').map(Number), q = previewScale();
  const nw = Math.max(16, Math.round(w * q / 2) * 2), nh = Math.max(16, Math.round(hh * q / 2) * 2);
  if (cv.width !== nw || cv.height !== nh) { cv.width = nw; cv.height = nh; S.curQ = q; }
}
function setSize() { S.adapt = 1; applyRes(); }
if (window.ResizeObserver) new ResizeObserver(() => { S.qDirty = true; S.wake = performance.now(); }).observe(cv);
// video size: presets, or any width and height (even numbers, 64 to 4096)
function parseSize(v) { const [w, h] = String(v).split('x').map(Number); return [w || 1920, h || 1080]; }
function setVideoSize(w, h) {
  const f = v => clamp(Math.round(v / 2) * 2, 64, 4096);
  look.size = f(w) + 'x' + f(h); setSize(); save(); syncSize();
}
var syncSize = function () {
  const [w, h] = parseSize(look.size), sel = $('#size');
  sel.value = [...sel.options].some(o => o.value === look.size) ? look.size : 'custom';
  $('#sizeW').value = w; $('#sizeH').value = h;
};
$('#size').addEventListener('change', e => { if (e.target.value === 'custom') { $('#sizeW').focus(); return; } const [w, h] = parseSize(e.target.value); setVideoSize(w, h); });
for (const id of ['#sizeW', '#sizeH']) $(id).addEventListener('change', () => setVideoSize(+$('#sizeW').value || 1920, +$('#sizeH').value || 1080));
$('#sizeSwap').addEventListener('click', () => { const [w, h] = parseSize(look.size); setVideoSize(h, w); });
syncSize();
$('#caption').value = look.caption; $('#caption').addEventListener('input', e => { look.caption = e.target.value; save(); });
$('#fps').value = look.fps; $('#fps').addEventListener('change', e => { look.fps = e.target.value; save(); });
function syncMethod() {
  const al = look.bgMode === 'alpha', ok = al || exactSupported(), exact = al || (look.method !== 'live' && ok);
  $('#method').value = al ? 'exact' : ok ? look.method : 'live'; $('#method').disabled = !ok || al; $('#rec').textContent = exact ? 'Render video' : 'Record video';
  $('#alphaRow').hidden = !(al && exact);
}
$('#method').addEventListener('change', e => { look.method = e.target.value; save(); syncMethod(); });
$('#alphaCodec').value = look.alphaCodec; $('#alphaCodec').addEventListener('change', e => { look.alphaCodec = e.target.value; save(); });
syncMethod();
$('#mbps').value = look.mbps; $('#mbps').addEventListener('change', e => { look.mbps = e.target.value; save(); });

// tabs
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  const rail = b.closest('.rail');
  rail.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  rail.querySelectorAll('.pane').forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
}));

// resizable sidebars
(function () {
  const win = document.querySelector('.win'), KEY = 'utaviewer.rails', DEF = { l: 330, r: 330 }, MIN = 240;
  let w = Object.assign({}, DEF);
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { w.l = +s.l || DEF.l; w.r = +s.r || DEF.r; } } catch (e) {}
  const maxFor = other => Math.max(MIN, Math.min(640, innerWidth - other - 6 * 2 - 320));
  function apply() {
    w.l = clamp(w.l, MIN, maxFor(w.r)); w.r = clamp(w.r, MIN, maxFor(w.l));
    win.style.setProperty('--wl', w.l + 'px'); win.style.setProperty('--wr', w.r + 'px');
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) {} }
  function wire(id, side) {
    const h = document.getElementById(id);
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('rzing');
      const x0 = e.clientX, w0 = w[side];
      const mv = ev => { w[side] = w0 + (side === 'l' ? ev.clientX - x0 : x0 - ev.clientX); apply(); };
      const up = () => { h.classList.remove('drag'); document.body.classList.remove('rzing'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); persist(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', () => { w[side] = DEF[side]; apply(); persist(); });
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      const d = (e.key === 'ArrowRight' ? 1 : -1) * (side === 'l' ? 1 : -1) * (e.shiftKey ? 60 : 20);
      w[side] += d; apply(); persist();
    });
  }
  wire('rzL', 'l'); wire('rzR', 'r'); apply();
  // timeline height
  const tl = document.querySelector('.tl'), hT = document.getElementById('rzT'), TKEY = 'utaviewer.tlh';
  let th = 0; try { th = +localStorage.getItem(TKEY) || 0; } catch (e) {}
  const tlMax = () => Math.max(80, innerHeight - 47 - 24 - 6 - 43 - 150 - 140);
  function applyT() { if (!th) { tl.classList.remove('sized'); return; } th = clamp(th, 50, tlMax()); tl.classList.add('sized'); tl.style.setProperty('--ht', th + 'px'); }
  const curT = () => document.getElementById('tlScroll').getBoundingClientRect().height;
  hT.addEventListener('pointerdown', e => {
    e.preventDefault(); hT.setPointerCapture(e.pointerId); hT.classList.add('drag'); document.body.classList.add('rzing'); document.body.style.cursor = 'row-resize';
    const y0 = e.clientY, h0 = th || curT();
    const mv = ev => { th = h0 + (y0 - ev.clientY); applyT(); };
    const up = () => { hT.classList.remove('drag'); document.body.classList.remove('rzing'); document.body.style.cursor = ''; hT.removeEventListener('pointermove', mv); hT.removeEventListener('pointerup', up); hT.removeEventListener('pointercancel', up); try { localStorage.setItem(TKEY, String(Math.round(th))); } catch (e2) {} };
    hT.addEventListener('pointermove', mv); hT.addEventListener('pointerup', up); hT.addEventListener('pointercancel', up);
  });
  hT.addEventListener('dblclick', () => { th = 0; applyT(); try { localStorage.removeItem(TKEY); } catch (e) {} });
  hT.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); e.stopPropagation(); th = (th || curT()) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 60 : 20); applyT();
    try { localStorage.setItem(TKEY, String(Math.round(th))); } catch (e2) {}
  });
  applyT(); addEventListener('resize', applyT);
  addEventListener('resize', apply);
})();

// file inputs and drag/drop
$('#btnProj').addEventListener('click', () => $('#fileProj').click());
$('#fileProj').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
const scr = $('#screen');
['dragenter', 'dragover'].forEach(ev => window.addEventListener(ev, e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); scr.classList.add('over'); } }));
['dragleave', 'drop'].forEach(ev => window.addEventListener(ev, e => { if (ev === 'drop') { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); } scr.classList.remove('over'); }));
