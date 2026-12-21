// Lip sync: a set of mouth images per track, picked by the vowel being sung.
'use strict';

// the lip sync tab: controls, and one card per track with its seven slots
const LS_WORDS = { a: 'a', i: 'i', u: 'u', e: 'e', o: 'o', n: 'n', m: 'n', closed: 'n', rest: 'r', sil: 'r', silent: 'r', silence: 'r', idle: 'r', neutral: 'r', none: 'r', default: 'r', x: 'r' };
function lsKeyFor(name) {
  const tok = name.replace(/\.[^.]+$/, '').toLowerCase().split(/[^a-z]+/).filter(Boolean);
  for (let i = tok.length - 1; i >= 0; i--) if (LS_WORDS[tok[i]]) return LS_WORDS[tok[i]];
  return null;
}
async function setLsImage(track, key, file) {
  try { const p = await shrink(await readAsDataURL(file), 768, 'image/png'); const set = S.ls.get(track) || {}; set[key] = p; S.ls.set(track, set); renderLs(); }
  catch (e) { msg('Could not read that image.', 'err'); }
}
function pickLs(track, key) {
  const inp = $('#filePort'); inp.onchange = () => { if (inp.files[0]) setLsImage(track, key, inp.files[0]); inp.value = ''; }; inp.click();
}
function pickLsMany(track) {
  const inp = $('#fileLs'); inp.onchange = async () => {
    const files = Array.from(inp.files); inp.value = ''; const miss = [];
    for (const f of files) { const k = lsKeyFor(f.name); if (k) await setLsImage(track, k, f); else miss.push(f.name); }
    msg(miss.length ? 'Could not tell which mouth these are for: ' + miss.join(', ') + '. Name them a, i, u, e, o, n or silent.' : 'Mouth images added for ' + track + '.', miss.length ? 'err' : 'ok');
  }; inp.click();
}
function renderLs() {
  const box = $('#lsList'); if (!box) return;
  box.replaceChildren();
  const names = []; for (const { t } of allTracks()) if (!names.includes(t.name)) names.push(t.name);
  if (!names.length) { box.append(h('div', { class: 'empty' }, 'Load a project to add mouth images for its tracks.')); return; }
  S.lsSlots = {};
  for (const n of names) {
    const set = S.ls.get(n) || {}, have = VIS.filter(([k]) => set[k]).length;
    const grid = h('div', { class: 'lsg' }, VIS.map(([k, label]) => {
      const p = set[k], b = h('button', { class: 'lss', type: 'button', 'aria-label': label + ' image for ' + n, onclick: () => pickLs(n, k) },
        h('div', { class: 'im', style: p ? 'background-image:url(' + p.data + ')' : null }, p ? null : '+'), h('span', { class: 'nm' }, label));
      b.dataset.tip = p ? 'Click to change the ' + label + ' image.' : 'Click to choose the ' + label + ' image.' + (k === 'r' ? ' It shows while nothing is sung.' : '');
      (S.lsSlots[n] = S.lsSlots[n] || {})[k] = b; return b;
    }));
    box.append(h('div', { class: 'lsc' },
      h('div', { class: 'lh' }, h('span', { class: 'tn', title: n }, n), h('span', { class: 'nc' }, have + ' of 7'),
        h('button', { class: 'btn small', type: 'button', onclick: () => pickLsMany(n) }, 'Choose several'),
        have ? h('button', { class: 'btn small', type: 'button', onclick: () => { S.ls.delete(n); renderLs(); } }, 'Clear') : null),
      grid, have ? posCtl(n) : null));
  }
}
function buildLsCtl() { const b = $('#lsCtl'); if (!b) return; for (const d of FXDEF) if (d.ls) b.append(makeCtl(d, 'ls-')); syncWhen(); }
let lsNowSig = '';
function markLsNow() {
  if (!S.lsSlots || !S.lsNow) return;
  const sig = JSON.stringify(S.lsNow); if (sig === lsNowSig) return; lsNowSig = sig;
  for (const n in S.lsSlots) for (const k in S.lsSlots[n]) S.lsSlots[n][k].classList.toggle('now', !!fx.lsOn && S.lsNow[n] === k);
}
// lip sync: a set of mouth images for each track, picked by the vowel of the note being sung
const VIS = [['a', 'A'], ['i', 'I'], ['u', 'U'], ['e', 'E'], ['o', 'O'], ['n', 'N'], ['r', 'Silent']];
const KANA_V = { a: 'あかさたなはまやらわがざだばぱゃぁ', i: 'いきしちにひみりぎじぢびぴぃゐ', u: 'うくすつぬふむゆるぐずづぶぷゅぅゔ', e: 'えけせてねへめれげぜでべぺぇゑ', o: 'おこそとのほもよろをごぞどぼぽょぉ', n: 'んっ' };
const KANA_MAP = {}; for (const v in KANA_V) for (const c of KANA_V[v]) KANA_MAP[c] = v;
// the vowel a lyric ends on: a, i, u, e, o, n (ん and closed mouths), or null when it says nothing (a hold, or empty)
function vowelOf(lyric) {
  const s = (lyric || '').trim().toLowerCase(); if (!s || /^[+\-~ー]$/.test(s)) return null;
  const chars = Array.from(s);
  for (let i = chars.length - 1; i >= 0; i--) {
    let c = chars[i]; if (c === 'ー') continue;
    if (c >= 'ァ' && c <= 'ヶ') c = String.fromCharCode(c.charCodeAt(0) - 0x60);
    if (KANA_MAP[c]) return c === 'っ' ? 'n' : KANA_MAP[c];
  }
  if (/^(?:n|m|ng|nn)$/.test(s)) return 'n';
  const m = s.match(/[aiueo](?=[^aiueo]*$)/); return m ? m[0] : null;
}
function lsSegs(t, off) {
  const sig = t.notes.length + '|' + off + '|' + fx.utauClean;
  if (t._vs && t._vs.src === t.notes && t._vs.sig === sig) return t._vs.segs;
  const segs = []; let prev = 'r';
  for (const n of t.notes) {
    if (n.rest) continue;
    const v = vowelOf(n.lyric);
    if (v === null && n.conn) continue;
    const cur = v || prev; prev = cur;
    segs.push({ t0: n.t0 + off, t1: n.t1 + off, v: cur });
  }
  segs.sort((x, y) => x.t0 - y.t0);
  t._vs = { src: t.notes, sig, segs }; return segs;
}
function lsAt(segs, T, hold) {
  let lo = 0, hi = segs.length - 1, k = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (segs[m].t0 <= T) { k = m; lo = m + 1; } else hi = m - 1; }
  for (let i = k; i >= 0 && i > k - 4; i--) if (T < segs[i].t1 + hold) return { v: segs[i].v, t0: segs[i].t0 };
  return null;
}
function lsActive(t) { const s = S.ls.get(t.name); return !!(fx.lsOn && s && VIS.some(([k]) => s[k])); }
function drawLipsync(W, H, keysW, P, T) {
  if (!fx.lsOn || !S.ls.size) return;
  const list = [];
  for (const { f, t } of allTracks()) if (t.on && lsActive(t) && !list.some(x => x.t.name === t.name)) list.push({ f, t, set: S.ls.get(t.name) });
  if (!list.length) return;
  const left = keysW, span = W - keysW, n = list.length, hh = H * fx.lsSize / 100, hold = fx.lsHold / 1000, fade = fx.lsFade / 1000;
  ctx.save(); ctx.beginPath(); ctx.rect(left, 0, span, H); ctx.clip();
  list.forEach((it, i) => {
    const seg = lsAt(lsSegs(it.t, it.f.offset / 1000), T, hold), v = seg ? seg.v : 'r';
    const pick = k => it.set[k] || it.set.r || it.set.a || VIS.map(([x]) => it.set[x]).find(Boolean);
    const st = it.t._ls || (it.t._ls = { cur: v, prev: v, ts: -1e9, lastT: T });
    if (Math.abs(T - st.lastT) > 0.5) { st.cur = st.prev = v; st.ts = -1e9; }
    if (v !== st.cur) { st.prev = st.cur; st.cur = v; st.ts = T; }
    st.lastT = T; S.lsNow = S.lsNow || {}; S.lsNow[it.t.name] = v;
    const cur = pick(st.cur); if (!cur) return;
    const pp = ptOf(it.t.name), hz = hh * pp.z / 100, w0 = hz * cur.img.naturalWidth / cur.img.naturalHeight, slot = span / n;
    const cx = (n > 1 ? left + slot * (i + 0.5) : fx.lsPos === 'l' ? left + w0 / 2 + span * 0.04 : fx.lsPos === 'c' ? left + span / 2 : W - w0 / 2 - span * 0.04) + pp.x / 100 * span;
    const pop = seg && fx.lsPop > 0 ? 1 + fx.lsPop / 100 * Math.exp(-Math.max(0, T - seg.t0) * 10) : 1, base = fx.lsOpacity / 100;
    const draw = (p, a) => { const wp = hz * p.img.naturalWidth / p.img.naturalHeight, h2 = hz * pop, w2 = wp * pop; ctx.globalAlpha = clamp(a, 0, 1); ctx.drawImage(p.img, cx - w2 / 2, H - h2 + pp.y / 100 * H, w2, h2); };
    const k = fade > 0 ? clamp((T - st.ts) / fade, 0, 1) : 1, pv = k < 1 ? pick(st.prev) : null;
    if (pv && pv !== cur) { draw(pv, base * (1 - k)); draw(cur, base * k + (1 - k) * 0); }
    else draw(cur, base);
  });
  ctx.restore();
}
