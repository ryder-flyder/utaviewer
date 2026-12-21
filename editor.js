// Lyric lines, the Editor tab, the Visuals tab and saved styles.
'use strict';

// lyric lines are rebuilt only when something they depend on changes
function lyricTrack() {
  const on = allTracks().filter(x => x.t.on), sel = look.lyrTrack;
  if (sel && sel !== 'auto') { const [fi, ti] = sel.split(':').map(Number), f = S.files[fi], t = f && f.tracks[ti]; if (t && t.on) return { f, t }; }
  let best = null, bc = 0;
  for (const x of on) { const c = UVLyrics.lyricCount(x.t); if (c > bc) { bc = c; best = x; } }
  return best;
}
function refreshLines() {
  const src = lyricTrack(), pre = src ? tkey(src.f, src.t) + '|' : '', ms = n => Math.round(n.t0 * 1000);
  const ph = src ? UVLyrics.phrases(src.t, src.f.offset / 1000, undefined, n => look.lo[pre + ms(n)]) : []; S.lyrTr = src ? src.t : null;
  S.lines = UVLyrics.buildLines(fx.lyrSrc, ph, look.lyricText || '', S.duration); S.linesDirty = false;
  S.loN = Object.keys(look.lo).length;
  for (const L of S.lines) for (const tk of L.tokens) if (tk.n) tk.key = pre + ms(tk.n);
  if (!S.editing) renderLoList();
  S.lines2 = (look.lyricText2 || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const info = $('#lyrInfo'); if (!info) return;
  const rows = (look.lyricText || '').split(/\r?\n/).filter(x => x.trim()).length;
  if (fx.lyrSrc === 'notes') info.textContent = ph.length ? ph.length + ' phrases.' : 'No lyrics in the notes.';
  else if (UVLyrics.parseLRC(look.lyricText || '').length) info.textContent = S.lines.length + ' timed lines.';
  else if (fx.lyrSrc === 'text') info.textContent = rows + ' lines, ' + ph.length + ' phrases.' + (rows > ph.length ? ' Extra lines hidden.' : '');
  else info.textContent = rows + ' lines over ' + fmt(S.duration) + '.';
}
function drawLyricBox(W, H, sc, keysW, P, T) {
  if (!fx.lyrShow || !S.lines.length) return;
  const cur = UVLyrics.current(S.lines, T); if (!cur || cur.alpha <= 0.01) return;
  // empty tokens are notes whose text was cleared in the editor
  const L = Object.assign({}, cur.line, { tokens: cur.line.tokens.filter(t => t.text !== '') }); if (!L.tokens.length) return;
  const mg = Math.max(14 * sc, H * 0.025), fs = 28 * sc * fx.lyrSize / 100, maxW = Math.min(W * 0.42, W - keysW - 2 * mg);
  const cs = t => caseOf(t, sv('lb', 'Case')), shadow = sv('lb', 'Shadow') || !fx.lyrBox;
  ctx.save(); ctx.font = fontStr('lb', lbW(), fs); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; setSpacing(sv('lb', 'Spacing') * sc);
  const spW = ctx.measureText(' ').width, sepAfter = tk => (L.join === ' ' || tk.gap ? spW : 0), rows = [];
  let row = { items: [], w: 0 };
  for (const tk of L.tokens) {
    const txt = cs(tk.text), tw = ctx.measureText(txt).width, lead = row.items.length ? sepAfter(row.items[row.items.length - 1].tk) : 0;
    if (row.items.length && row.w + lead + tw > maxW && rows.length < 2) { rows.push(row); row = { items: [], w: 0 }; }
    const gapBefore = row.items.length ? sepAfter(row.items[row.items.length - 1].tk) : 0;
    row.w += gapBefore + tw; row.items.push({ tk, txt, tw, gapBefore });
  }
  rows.push(row);
  // optional second line: romaji of the kana, or a line the user typed
  const fs2 = fs * fx.lbSec / 100, lh2 = fs2 * 1.45; let sec = null, w2 = 0;
  if (fx.lyr2 === 'romaji') {
    const rt = UVLyrics.romajiTokens(L);
    if (rt.some((x, i) => x.text !== L.tokens[i].text)) { ctx.font = fontStr('lb', 600, fs2); const sp2 = ctx.measureText(' ').width; sec = rt.map(x => { const t = cs(x.text), tw = ctx.measureText(t).width; return { x, t, tw, sp: x.sp ? sp2 : 0 }; }); w2 = sec.reduce((a, o) => a + o.tw + o.sp, 0) - (sec.length ? sec[sec.length - 1].sp : 0); }
  } else if (fx.lyr2 === 'typed' && S.lines2[cur.idx]) {
    ctx.font = fontStr('lb', 600, fs2); const txt = cs(S.lines2[cur.idx]); sec = [{ x: { text: txt, t: -1 }, t: txt, tw: ctx.measureText(txt).width, sp: 0, plain: true }]; w2 = sec[0].tw;
  }
  let nextTxt = ''; if (fx.lyrNext && cur.next) nextTxt = cs(cur.next.tokens.filter(t => t.text !== '').map(t => t.text).join(cur.next.join));
  ctx.font = fontStr('lb', 600, fs * 0.7); const nW = nextTxt ? Math.min(ctx.measureText(nextTxt).width, maxW) : 0;
  const wid = Math.max(...rows.map(r => r.w), w2, nW), k = Math.min(1, maxW / wid), lh = fs * fx.lbLine / 100, padX = 18 * sc * fx.lbPad / 100, padY = 12 * sc * fx.lbPad / 100;
  const bw = wid * k + padX * 2, bh = (rows.length * lh + (sec ? lh2 : 0) + (nextTxt ? lh * 0.8 : 0)) * k + padY * 2;
  const left = fx.lyrPos === 'bl' || fx.lyrPos === 'tl', center = fx.lyrPos === 'bc', top = fx.lyrPos === 'tl' || fx.lyrPos === 'tr';
  const x = center ? (W + keysW - bw) / 2 : left ? keysW + mg : W - mg - bw;
  const capOff = top && left && look.caption ? 44 * sc : 0;
  const y = top ? mg + capOff : H - mg - bh;
  ctx.globalAlpha = cur.alpha;
  if (fx.lyrBox) {
    const pc = fx.lbPanel === 'black' ? '#000000' : fx.lbPanel === 'white' ? '#ffffff' : fx.lbPanel === 'custom' ? fx.lbPanelC : P.bg1;
    if (fx.lbPanelA > 0) { ctx.fillStyle = css(hex2rgb(pc), fx.lbPanelA / 100); rr(x, y, bw, bh, fx.lbRadius * sc); ctx.fill(); ctx.strokeStyle = css(hex2rgb(P.grid), 0.4 * fx.lbPanelA / 100); ctx.lineWidth = Math.max(1, sc); ctx.stroke(); }
  }
  ctx.translate(x + padX, y + padY); ctx.scale(k, k);
  const sung = fx.lbLit === 'custom' ? fx.lbLitC : fx.lbLit === 'track' && S.lyrTr ? S.lyrTr.color : css(hex2rgb(P.act || P.hi));
  const idle = sv('lb', 'Color') === 'custom' ? sv('lb', 'ColorC') : P.fg, al = fx.lbAlign, off = w => al === 'center' ? (wid - w) / 2 : al === 'right' ? wid - w : 0;
  ctx.font = fontStr('lb', lbW(), fs);
  const teOf = new Map(L.tokens.map((t, i) => [t, L.tokens[i + 1] ? L.tokens[i + 1].t : (L.t1 || t.t + 0.5)]));
  rows.forEach((r, ri) => {
    let px = off(r.w); const cy = (ri + 0.5) * lh;
    r.items.forEach(it => {
      px += it.gapBefore;
      const kar = fx.lyrKaraoke, on = kar && T >= it.tk.t, te = teOf.get(it.tk), prog = clamp((T - it.tk.t) / Math.max(0.05, te - it.tk.t), 0, 1), live = on && T < te;
      const ks = fx.lbKStyle, ua = fx.lbUnsung / 100;
      if (kar && ks === 'sweep') {
        ctx.globalAlpha = cur.alpha * (on && prog >= 1 ? 0 : ua);
        if (!(on && prog >= 1)) putText(it.txt, px, cy, idle, sv('lb', 'Out'), shadow, sc);
        if (on) {
          ctx.save(); ctx.beginPath(); ctx.rect(px - 4 * sc, cy - lh, it.tw * prog + 4 * sc, lh * 2); ctx.clip();
          ctx.globalAlpha = cur.alpha; putText(it.txt, px, cy, sung, sv('lb', 'Out'), shadow, sc); ctx.restore();
        }
      } else {
        ctx.globalAlpha = cur.alpha * (kar && !on ? ua : 1);
        if (kar && ks === 'pop' && live) {
          const g = 1 + 0.16 * Math.sin(Math.PI * prog); ctx.save(); ctx.translate(px + it.tw / 2, cy); ctx.scale(g, g); ctx.translate(-(px + it.tw / 2), -cy);
          putText(it.txt, px, cy, sung, sv('lb', 'Out'), shadow, sc); ctx.restore();
        } else putText(it.txt, px, cy, on ? sung : idle, sv('lb', 'Out'), shadow, sc);
        if (kar && ks === 'underline' && live) { ctx.globalAlpha = cur.alpha; ctx.fillStyle = sung; ctx.fillRect(px, cy + fs * 0.52, it.tw, Math.max(2, fs * 0.07)); }
      }
      px += it.tw;
    });
  });
  let yy = rows.length * lh;
  if (sec) {
    ctx.font = fontStr('lb', 600, fs2); let px = off(w2);
    for (const o of sec) {
      const on = !o.plain && fx.lyrKaraoke && T >= o.x.t;
      ctx.globalAlpha = cur.alpha * (on ? 0.95 : 0.55);
      putText(o.t, px, yy + lh2 / 2, on ? sung : idle, sv('lb', 'Out'), shadow, sc); px += o.tw + o.sp;
    }
    yy += lh2;
  }
  if (nextTxt) { ctx.font = fontStr('lb', 600, fs * 0.7); ctx.globalAlpha = cur.alpha * 0.5; putText(fitText(nextTxt, wid), off(nW), yy + lh * 0.4, idle, sv('lb', 'Out'), shadow, sc); }
  ctx.restore();
}


// Editor tab: the settings that get reached for most, plus per-note lyric editing
function buildEditor() {
  const q = $('#quick'); if (!q) return;
  const acc = (title, kids, open) => { const d = h('details', { class: 'ac' }, h('summary', null, title), h('div', { class: 'acbody' }, ...kids)); if (open) d.open = true; return d; };
  const ctl = k => makeCtl(FXMAP[k], 'q-');
  const chk = (id, label, get, set) => h('label', { class: 'chk', for: id }, h('input', { type: 'checkbox', id, onchange: e => { set(e.target.checked); syncVisInputs(); save(); } }), h('span', null, label));
  q.append(
    acc('Lyric box text, note by note', [
      h('p', { class: 'hint', id: 'loHint' }),
      ctl('lyrRoll'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn small', type: 'button', id: 'loReset', onclick: () => { look.lo = {}; save(); refreshLines(); } }, 'Undo all edits'),
        h('label', { class: 'chk', for: 'loFollow', style: 'margin:0' }, h('input', { type: 'checkbox', id: 'loFollow' }), h('span', null, 'Follow playback'))),
      h('div', { id: 'loList', class: 'lolist' })], false));
  q.querySelector('#loReset').dataset.tip = 'Put every note back to the lyric written in the project.';
}
function renderLoList() {
  const box = $('#loList'), hint = $('#loHint'); if (!box) return;
  box.replaceChildren(); S.loRows = []; S.loIdx = -1;
  if (fx.lyrSrc !== 'notes') { hint.textContent = ''; return; }
  const src = lyricTrack();
  if (!S.lines.length || !src) { hint.textContent = 'No lyrics found in the loaded notes.'; return; }
  hint.textContent = '';
  S.lines.forEach((L, li) => {
    const row = h('div', { class: 'lorow' }, h('button', { class: 'lot', type: 'button', title: 'Jump to this line', onclick: () => seek(Math.max(0, L.t0 - 0.3)) }, fmt(L.t0)));
    for (const tk of L.tokens) {
      if (!tk.key) continue;
      const inp = h('input', {
        type: 'text', class: 'loi' + (tk.key in look.lo ? ' mod' : ''), value: tk.text, size: Math.max(2, Array.from(tk.text).length + 1), spellcheck: 'false', 'aria-label': 'Lyric of the note at ' + fmt(tk.t),
        oninput: e => {
          const v = e.target.value;
          if (v === tk.orig) delete look.lo[tk.key]; else look.lo[tk.key] = v;
          e.target.classList.toggle('mod', tk.key in look.lo); e.target.size = Math.max(2, Array.from(v).length + 1);
          save(); S.editing = true; refreshLines(); S.editing = false;
        }
      });
      row.append(inp);
    }
    box.append(row); S.loRows.push(row);
  });
}
function markLoRow() {
  if (!S.loRows || !S.loRows.length || !$('#quick').offsetParent) return;
  const c = UVLyrics.current(S.lines, S.time), idx = c ? c.idx : -1;
  if (idx === S.loIdx) return;
  if (S.loRows[S.loIdx]) S.loRows[S.loIdx].classList.remove('now');
  S.loIdx = idx; const r = S.loRows[idx]; if (!r) return;
  r.classList.add('now');
  const list = $('#loList'), f = $('#loFollow');
  if (f && f.checked && list.offsetParent) list.scrollTop = Math.max(0, r.offsetTop - list.offsetTop - list.clientHeight / 3);
}

// visuals tab
function renderVis() {
  renderLs();
  const box = $('#portList'); if (!box) return;
  box.replaceChildren();
  const names = []; for (const { t } of allTracks()) if (!names.includes(t.name)) names.push(t.name);
  if (!names.length) box.append(h('div', { class: 'empty' }, 'Load a project to add portraits for its tracks.'));
  for (const n of names) {
    const p = S.ports.get(n);
    box.append(h('div', { class: 'prow' }, h('div', { class: 'th', style: p ? 'background-image:url(' + p.data + ')' : null }), h('span', { class: 'tn', title: n }, n),
      h('button', { class: 'btn small', type: 'button', onclick: () => pickPortrait(n) }, p ? 'Change' : 'Choose'),
      p ? h('button', { class: 'btn small', type: 'button', onclick: () => { S.ports.delete(n); renderVis(); } }, 'Clear') : null));
    if (p) box.append(posCtl(n));
  }
  const bg = $('#bgBox'); bg.replaceChildren();
  bg.append(h('div', { class: 'prow' }, h('span', { class: 'tn', title: S.bg ? S.bg.name : '' }, S.bg ? S.bg.name : 'No background'),
    h('button', { class: 'btn small', type: 'button', onclick: () => { $('#fileBg').click(); } }, S.bg ? 'Change' : 'Choose image or video'),
    S.bg ? h('button', { class: 'btn small', type: 'button', onclick: clearBg }, 'Clear') : null));
  const sel = $('#lyrTrack'); sel.replaceChildren(h('option', { value: 'auto' }, 'Auto (most lyrics)'));
  S.files.forEach((f, fi) => f.tracks.forEach((t, ti) => sel.append(h('option', { value: fi + ':' + ti }, t.name + (S.files.length > 1 ? ' (' + f.name + ')' : '')))));
  sel.value = [...sel.options].some(o => o.value === look.lyrTrack) ? look.lyrTrack : 'auto';
  $('#lyrTrack').disabled = !S.files.length;
}
function syncVisInputs() { $('#portShow').checked = !!fx.portShow; $('#lyrShow').checked = !!fx.lyrShow; const a = $('#qLyrShow'), b = $('#qPortShow'); if (a) a.checked = !!fx.lyrShow; if (b) b.checked = !!fx.portShow; $('#lyrSrc').value = fx.lyrSrc; $('#lyrText').value = look.lyricText || ''; $('#lyr2').value = fx.lyr2; $('#lyrText2').value = look.lyricText2 || ''; $('#lyrText2').hidden = fx.lyr2 !== 'typed'; }
$('#fileBg').addEventListener('change', e => { if (e.target.files[0]) setBg(e.target.files[0]); e.target.value = ''; });
$('#portShow').addEventListener('change', e => { fx.portShow = e.target.checked; syncVisInputs(); save(); });
$('#lyrShow').addEventListener('change', e => { fx.lyrShow = e.target.checked; syncVisInputs(); save(); });
$('#lyrSrc').addEventListener('change', e => { fx.lyrSrc = e.target.value; save(); refreshLines(); });
$('#lyrTrack').addEventListener('change', e => { look.lyrTrack = e.target.value; save(); refreshLines(); });
$('#lyrText').addEventListener('input', e => { look.lyricText = e.target.value; save(); refreshLines(); });
$('#lyrClear').addEventListener('click', () => { look.lyricText = ''; $('#lyrText').value = ''; save(); refreshLines(); });
$('#lyrFile').addEventListener('click', () => $('#fileLyr').click());
$('#fileLyr').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  look.lyricText = (await f.text()).replace(/^﻿/, ''); $('#lyrText').value = look.lyricText;
  if (fx.lyrSrc === 'notes') { fx.lyrSrc = UVLyrics.parseLRC(look.lyricText).length ? 'even' : 'text'; $('#lyrSrc').value = fx.lyrSrc; }
  fx.lyrShow = true; syncVisInputs(); save(); refreshLines(); msg('Lyrics loaded.', 'ok');
});

// my styles = the Visuals settings saved under a name
function applyFx(o) {
  fx = migrateFx({ ...FX0, ...cleanFx(o) });
  for (const k in ctrlRefs) syncControl(k);
  syncVisInputs(); syncWf(); syncWhen(); S.linesDirty = true; save(); recalc(); histSoon();
}
const cleanFx = o => { const r = {}; for (const k in FX0) if (o && typeof o[k] === typeof FX0[k] && (typeof FX0[k] !== 'number' || isFinite(o[k]))) r[k] = o[k]; return r; };
function myStylesBox() {
  const sel = h('select', { id: 'myStyles', 'aria-label': 'My styles' }), nm = h('input', { type: 'text', id: 'styleName', maxlength: 40, placeholder: 'Style name', 'aria-label': 'Style name' });
  const del = h('button', { class: 'btn small', type: 'button', onclick: () => { if (sel.value) { delete look.styles[sel.value]; save(); fill(); } } }, 'Delete');
  const fill = () => {
    sel.replaceChildren(h('option', { value: '' }, 'My styles'), ...Object.keys(look.styles).sort().map(n => h('option', { value: n }, n)));
    del.hidden = sel.value === '';
  };
  sel.addEventListener('change', () => { del.hidden = !sel.value; if (sel.value) { nm.value = sel.value; applyFx(look.styles[sel.value]); } });
  const saveBtn = h('button', { class: 'btn small', type: 'button', onclick: () => {
    const n = nm.value.trim().slice(0, 40); if (!n || /^(__proto__|constructor|prototype)$/.test(n)) { msg('Type a name for the style.', 'err'); return; }
    look.styles[n] = cleanFx(fx); save(); fill(); sel.value = n; del.hidden = false; msg('Style "' + n + '" saved.');
  } }, 'Save');
  fill();
  return h('div', { class: 'mystyles' }, h('div', { class: 'row' }, sel), h('div', { class: 'row' }, nm, saveBtn, del));
}
