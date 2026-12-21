// Drawing: the piano roll, pitch lines, lyrics, timeline canvas and the main loop.
'use strict';

// drawing
function updateP() {
  const base = presetOf(look.preset), P = Object.assign({}, base, look.colors || {});
  if (look.palette && look.palette.length) P.palette = look.palette.slice();
  P.light = lum(P.bg1) > 0.55;
  P.pitchRgb = P.pitch ? hex2rgb(P.pitch) : null;
  P.edgeRgb = P.edge ? hex2rgb(P.edge) : null;
  P.actC = css(hex2rgb(P.act || P.hi));
  S.P = P;
}
function colorsFor(tr, P) {
  const key = tr.color + P.hi; if (tr._k === key) return tr._c;
  const rgb = hex2rgb(tr.color), lift = mixc(tr.color, P.hi, 0.42);
  const c = { base: css(rgb), rgb, lift: css(lift), peak: css(mixc(tr.color, P.hi, 0.8)), hi: css(hex2rgb(P.hi)), hiRgb: mixc(tr.color, P.hi, 0.55), edge: css(mixc(tr.color, '#000000', 0.42)), txt: lum(tr.color) > 0.6 ? '#10132a' : '#ffffff', txtLit: ((0.2126 * lift[0] + 0.7152 * lift[1] + 0.0722 * lift[2]) / 255) > 0.6 ? '#10132a' : '#ffffff' };
  tr._k = key; tr._c = c; return c;
}
// note lyrics and the lyric box share one style (Lyric style) unless they are set to use their own
const sv = (p, k) => fx[p === 'ly' ? 'lyOwn' : 'lbOwn'] ? fx[p + k] : fx['st' + k];
const lbW = () => { const w = sv('lb', 'Weight'); return w === 'auto' ? 650 : w; };
const fontStr = (p, w, size) => (sv(p, 'Italic') ? 'italic ' : '') + w + ' ' + size + 'px ' + (FONTS[sv(p, 'Font')] || FONT);
const setSpacing = px => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };
const fillLum = c => { if (c[0] === '#') return lum(c); const m = c.match(/[\d.]+/g); return m ? (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 : 1; };
// text with an optional outline (dark on light letters, light on dark ones) and drop shadow
function liteOn() { return fx.pvLite && !S.fullRes; }
function glowPx(sc) { return liteOn() ? 0 : fx.glow * sc; }
function putText(txt, x, y, fill, out, shadow, sc) {
  if (shadow && !liteOn()) { ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 5 * sc; ctx.shadowOffsetY = 1.5 * sc; }
  if (out > 0) { ctx.lineJoin = 'round'; ctx.lineWidth = out * sc * 2; ctx.strokeStyle = fillLum(fill) > 0.55 ? 'rgba(10,10,22,.9)' : 'rgba(255,255,255,.92)'; ctx.strokeText(txt, x, y); }
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
  if (shadow && !liteOn()) { ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
}
function rr(x, y, w, hh, r) { ctx.beginPath(); if (w < 0.5) w = 0.5; r = Math.min(r, w / 2, hh / 2); if (ctx.roundRect && r > 0) ctx.roundRect(x, y, w, hh, r); else ctx.rect(x, y, w, hh); }
function curveAt(n, t) {
  const q = n.curve; if (!q) return n.pitch;
  const f = (t - q.a) / q.step, i = clamp(Math.floor(f), 0, q.v.length - 1), j = Math.min(i + 1, q.v.length - 1);
  return q.v[i] + (q.v[j] - q.v[i]) * clamp(f - i, 0, 1);
}
// One continuous pitch line per track. Each note brings its own curve (or a flat line); notes that are
// closer together than `gap` seconds are joined so the line runs through them instead of stopping at each note.
function trackLine(t, gap) {
  const sm = fx.pitchSmooth || 0, c = t._ln; if (c && c.src === t.notes && c.gap === gap && c.sm === sm) return c;
  const X = [], Y = [], B = []; let pe = null, runStart = 0;
  for (const n of t.notes) {
    if (n.rest) { pe = null; continue; }
    const q = n.curve, s = q ? q.a : n.t0 - 0.03;
    const joined = pe !== null && n.t0 - pe <= gap;
    if (joined) {
      // drop what the previous note drew past this note's start, keeping the line at that exact moment
      let lx = null, ly = null;
      while (X.length > runStart + 1 && X[X.length - 1] >= s) { lx = X.pop(); ly = Y.pop(); B.pop(); }
      if (lx !== null && X[X.length - 1] < s) { const x0 = X[X.length - 1], y0 = Y[Y.length - 1], f = (s - x0) / ((lx - x0) || 1e-9); X.push(s); Y.push(y0 + (ly - y0) * f); B.push(0); }
    } else runStart = X.length;
    const first = X.length;
    if (q) {
      for (let k = 0; k < q.v.length; k++) {
        const tt = Math.min(q.a + k * q.step, n.t1);
        if (joined && tt < s + 0.02 && tt < n.t0) continue;   // a short ramp from the previous note instead of a jump
        X.push(tt); Y.push(q.v[k]); B.push(0);
        if (tt >= n.t1) break;
      }
    } else { X.push(n.t0, n.t1); Y.push(n.pitch, n.pitch); B.push(0, 0); }
    if (!joined) B[first] = 1;
    pe = n.t1;
  }
  const r = { src: t.notes, gap, sm, x: Float64Array.from(X), y: Float32Array.from(Y), b: Uint8Array.from(B) };
  if (sm > 0) smoothLine(r, sm / 1000);
  t._ln = r; return r;
}
// Optional smoothing: each unbroken run of the line is resampled every 10 ms and blurred with a Gaussian of width `sig` seconds.
// The ends of a run stay where they are, so notes still start and finish on their own pitch.
function smoothLine(r, sig) {
  const X = r.x, Y = r.y, B = r.b, n = X.length, step = 0.01, ox = [], oy = [], ob = [];
  for (let s = 0; s < n;) {
    let e = s + 1; while (e < n && !B[e]) e++;
    if (e - s < 3) { for (let i = s; i < e; i++) { ox.push(X[i]); oy.push(Y[i]); ob.push(B[i]); } s = e; continue; }
    const t0 = X[s], t1 = X[e - 1], m = Math.max(3, Math.ceil((t1 - t0) / step) + 1), v = new Float32Array(m);
    let j = s;
    for (let i = 0; i < m; i++) {
      const t = Math.min(t0 + i * step, t1); while (j < e - 2 && X[j + 1] <= t) j++;
      const f = clamp((t - X[j]) / ((X[j + 1] - X[j]) || 1e-9), 0, 1); v[i] = Y[j] + (Y[j + 1] - Y[j]) * f;
    }
    const k = Math.ceil(3 * sig / step), w = new Float32Array(2 * k + 1);
    for (let d = -k; d <= k; d++) w[d + k] = Math.exp(-0.5 * (d * step / sig) ** 2);
    for (let i = 0; i < m; i++) {
      let a = 0, b = 0;
      for (let d = -k; d <= k; d++) { const q = i + d; if (q < 0 || q >= m) continue; a += v[q] * w[d + k]; b += w[d + k]; }
      ox.push(i === m - 1 ? t1 : t0 + i * step); oy.push(i === 0 || i === m - 1 ? v[i] : a / b); ob.push(i === 0 ? B[s] : 0);
    }
    s = e;
  }
  r.x = Float64Array.from(ox); r.y = Float32Array.from(oy); r.b = Uint8Array.from(ob);
}
function lineAt(ln, t) {
  const X = ln.x, n = X.length; if (!n || t < X[0] || t > X[n - 1]) return null;
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (X[m] <= t) lo = m; else hi = m; }
  if (ln.b[hi]) return t - X[lo] < X[hi] - t ? ln.y[lo] : null;
  return ln.y[lo] + (ln.y[hi] - ln.y[lo]) * clamp((t - X[lo]) / ((X[hi] - X[lo]) || 1e-9), 0, 1);
}
function drawLine(job, T, tL, tR, playX, pps, yOf, gl, sc) {
  const { t, sh, rgb } = job, ln = trackLine(t, fx.lineGap), X = ln.x, Y = ln.y, B = ln.b, n = X.length; if (!n) return;
  const lw = fx.pitchW * sc, ts = T - sh, mode = fx.pitchMode, pa = Math.min(1, 1.1 - fx.dim / 100) * job.ta;
  const v0 = tL - sh - 0.3, v1 = tR - sh + 0.3, cur = job.cur == null ? ts : job.cur;
  const lower = x => { let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (X[m] < x) lo = m + 1; else hi = m; } return lo; };
  const px = tt => playX + (tt + sh - T) * pps;
  const path = (from, to) => {
    if (to <= from || to < X[0] || from > X[n - 1]) return;
    ctx.beginPath(); let i = lower(from), on = false;
    if (i > 0 && i < n && !B[i] && X[i] > from) { const f = (from - X[i - 1]) / ((X[i] - X[i - 1]) || 1e-9); ctx.moveTo(px(from), yOf(Y[i - 1] + (Y[i] - Y[i - 1]) * f)); on = true; }
    for (; i < n && X[i] <= to; i++) { const x = px(X[i]), y = yOf(Y[i]); if (!on || B[i]) { ctx.moveTo(x, y); on = true; } else ctx.lineTo(x, y); }
    if (on && i > 0 && i < n && !B[i] && X[i] > to) { const f = (to - X[i - 1]) / ((X[i] - X[i - 1]) || 1e-9); ctx.lineTo(px(to), yOf(Y[i - 1] + (Y[i] - Y[i - 1]) * f)); }
    ctx.stroke();
  };
  // already-sung part is dimmed like the notes, the part from the current note on is full strength
  const run = (from, to, col) => {
    from = Math.max(from, v0); to = Math.min(to, v1); if (to <= from) return;
    ctx.strokeStyle = col; const m = clamp(cur, from, to);
    if (m > from) { ctx.globalAlpha = pa; path(from, m); }
    if (to > m) { ctx.globalAlpha = job.ta; path(m, to); }
  };
  ctx.lineWidth = lw; ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
  const glow = () => { if (gl > 0) { ctx.shadowColor = css(rgb); ctx.shadowBlur = gl * 0.7; } };
  if (mode === 'static') run(v0, v1, css(rgb, 1));
  else {
    if (mode === 'always') run(v0, v1, css(rgb, 0.35));
    if (mode === 'trail') {
      const from = Math.max(v0, ts - fx.trail), to = Math.min(ts, v1);
      const xa = px(from), xb = px(to);
      if (to > from && xb - xa > 0.5) { const gg = ctx.createLinearGradient(xa, 0, xb, 0); gg.addColorStop(0, css(rgb, 0)); gg.addColorStop(1, css(rgb, 1)); ctx.globalAlpha = job.ta; ctx.strokeStyle = gg; glow(); path(from, to); ctx.shadowBlur = 0; }
    } else { glow(); run(v0, ts, css(rgb, 1)); ctx.shadowBlur = 0; }
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'round';
}
function fitText(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  const ch = Array.from(text); let n = ch.length;
  while (n > 1) { n--; const t = ch.slice(0, n).join('') + '…'; if (ctx.measureText(t).width <= maxW) return t; }
  return '';
}

// auto follow: the view only recenters once the notes drift past the sensitivity, then eases over
function camUpdate(T) {
  const dt = S.dt || 0.016, win = fx.window * (1 - fx.playPos / 100) * 0.7;
  let mn = 1e9, mx = -1e9;
  for (const { f, t } of allTracks()) { if (!t.on) continue; const sh = f.offset / 1000; for (const n of t.notes) { if (n.t1 + sh < T - 0.2) continue; if (n.t0 + sh > T + win) continue; if (n.pitch < mn) mn = n.pitch; if (n.pitch > mx) mx = n.pitch; } }
  const half = fx.followRows / 2;
  if (mn <= mx) {
    const target = (mn + mx) / 2;
    const jump = S.camT == null || T < S.camT || T - S.camT > 1;
    if (S.camGoal == null || jump || Math.abs(target - S.camGoal) >= fx.followSens || mn < S.camC - half + 1 || mx > S.camC + half - 1) S.camGoal = target;
    if (S.camC == null || jump) S.camC = S.camGoal;
  } else if (S.camC == null) { S.camC = (S.range.lo + S.range.hi) / 2; S.camGoal = S.camC; }
  S.camT = T;
  S.camC += (S.camGoal - S.camC) * (1 - Math.exp(-dt * 5));
  return S.camC;
}

function draw(T) {
  const W = cv.width, H = cv.height, sc = Math.min(W, H) / 720, P = S.P;
  const keysW = fx.keys ? Math.round(W * (W < H ? 0.09 : 0.055)) : 0;
  const playX = keysW + (W - keysW) * fx.playPos / 100, pps = (W - keysW) / fx.window;
  let { lo, hi } = S.range;
  if (fx.follow) { const c = camUpdate(T); const n = fx.followRows; hi = c + n / 2 - 0.5; lo = hi - n + 1; }
  const span = hi - lo + 1, rowH = H / span, yOf = p => (hi - p + 0.5) * rowH, loI = Math.floor(lo) - 1, hiI = Math.ceil(hi) + 1;
  const tL = T - (playX - keysW) / pps, tR = T + (W - playX) / pps, gr = hex2rgb(P.grid);
  ctx.globalAlpha = 1; ctx.shadowBlur = 0; ctx.globalCompositeOperation = 'source-over';
  const bgm = look.bgMode;
  if (bgm === 'alpha') ctx.clearRect(0, 0, W, H);
  else if (bgm === 'green') { ctx.fillStyle = '#00ff00'; ctx.fillRect(0, 0, W, H); }
  else {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, P.bg1); g.addColorStop(1, P.bg2);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawBg(W, H, P);
  }
  const tm = S.tm, bph = tm ? (((tm.s2t(T) / tm.res) % 1) + 1) % 1 : 0, pulse = fx.pulse && (S.playing || S.rendering) ? Math.exp(-bph * 6) : 0;

  ctx.save(); ctx.beginPath(); ctx.rect(keysW, 0, W - keysW, H); ctx.clip();
  if (fx.rows && bgm === 'normal') {
    const tint = fx.rowTint && P.rows;
    for (let p = loI; p <= hiI; p++) {
      const pc = ((p % 12) + 12) % 12, blk = BLACK[pc];
      let c, a;
      if (tint) { c = P.rows[pc]; a = P.rowTintA == null ? 1 : P.rowTintA; } else if (blk) { c = P.rowB; a = P.rowBA; } else { c = P.rowW; a = P.rowWA; }
      if (c && a > 0) { ctx.globalAlpha = a * (S.bg ? 0.55 : 1); ctx.fillStyle = c; ctx.fillRect(keysW, (hi - p) * rowH, W - keysW, rowH + 0.6); }
    }
    ctx.globalAlpha = 1;
  }
  if (fx.grid) {
    ctx.lineWidth = Math.max(1, sc);
    if (rowH > 7 * sc) { ctx.strokeStyle = css(gr, 0.1); ctx.beginPath(); for (let p = loI; p <= hiI; p++) { const y = Math.round((hi - p + 1) * rowH) + 0.5; ctx.moveTo(keysW, y); ctx.lineTo(W, y); } ctx.stroke(); }
    ctx.strokeStyle = css(gr, 0.3); ctx.beginPath();
    for (let p = loI; p <= hiI; p++) if (((p % 12) + 12) % 12 === 0) { const y = Math.round((hi - p + 1) * rowH) + 0.5; ctx.moveTo(keysW, y); ctx.lineTo(W, y); }
    ctx.stroke();
    if (tm) {
      // grid follows the tempo: bars every 4 beats, then beats, then 8th/16th lines when zoomed in
      const kn = Math.floor(tm.s2t(T) / tm.res), beatPx = (tm.t2s((kn + 1) * tm.res) - tm.t2s(kn * tm.res)) * pps;
      const n = fx.gridDiv === 'auto' ? (beatPx >= 150 * sc ? 4 : beatPx >= 70 * sc ? 2 : 1) : parseInt(fx.gridDiv, 10) || 1;
      const k0 = Math.max(0, Math.floor(tm.s2t(tL) / tm.res) * n), k1 = Math.ceil(tm.s2t(tR) / tm.res) * n;
      if (k1 - k0 < 2400) for (let k = k0; k <= k1; k++) {
        const x = Math.round(playX + (tm.t2s(k * tm.res / n) - T) * pps) + 0.5, beat = k % n === 0, bar = k % (4 * n) === 0;
        const on = beat && Math.floor(k / n) === kn;
        ctx.strokeStyle = css(gr, (bar ? 0.3 : beat ? 0.12 : 0.055) + (on ? pulse * 0.3 : 0)); ctx.lineWidth = bar ? Math.max(1.5, 1.5 * sc) : Math.max(1, sc);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
    }
  }

  drawPortraits(W, H, keysW, P);
  drawLipsync(W, H, keysW, P, T);
  drawWave(W, H, keysW, P, T, hi, loI, hiI, rowH, sc, playX, false);
  const act = [], jobs = [], lineJobs = [], gl = glowPx(sc), nh = rowH * fx.noteH / 100, rad = nh * fx.round / 100;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const { f, t } of allTracks()) {
    if (!t.on) continue;
    const sh = f.offset / 1000, col = colorsFor(t, P), notes = t.notes, ta = (t.alpha == null ? 100 : t.alpha) / 100;
    const gcol = fx.glowColor === 'hi' ? col.hi : fx.glowColor === 'white' ? '#ffffff' : col.base;
    let curT = null; const lk = S.loN && fx.lyrRoll ? tkey(f, t) + '|' : null;
    const lineRgb = fx.pitchColor === 'track' ? col.rgb : (fx.pitchColor === 'theme' && P.pitchRgb) ? P.pitchRgb : col.hiRgb;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i], a0 = n.t0 + sh, a1 = n.t1 + sh;
      if (a1 < tL - 0.1 || a0 > tR) continue;
      const x0 = playX + (a0 - T) * pps, x1 = playX + (a1 - T) * pps, w = x1 - x0, y = yOf(n.pitch) - nh / 2;
      const on = T >= a0 && T < a1, past = T >= a1, lit = on && fx.highlight;
      if (on) { act.push({ n, t, col, sh, ta }); curT = n.t0; }
      const alpha = (past ? 1 - fx.dim / 100 : (on ? 1 : 0.95)) * (n.rest ? 0.45 : 1) * ta;
      ctx.globalAlpha = alpha; ctx.fillStyle = lit ? col.lift : col.base;
      if (gl > 0) { ctx.shadowColor = gcol; ctx.shadowBlur = gl * (lit ? 2.2 : past ? 0.3 : 0.75); }
      rr(x0, y, w, nh, rad); ctx.fill(); ctx.shadowBlur = 0;
      if (fx.outline > 0) { ctx.strokeStyle = P.edgeRgb ? css(P.edgeRgb) : col.edge; ctx.lineWidth = fx.outline * sc; rr(x0, y, w, nh, rad); ctx.stroke(); }
      if (on && fx.progress) { const u = (T - a0) / (a1 - a0); ctx.fillStyle = col.peak; if (gl > 0 && lit) { ctx.shadowColor = gcol; ctx.shadowBlur = gl; } rr(x0, y, w * u, nh, rad); ctx.fill(); ctx.shadowBlur = 0; }
      if (fx.flash) { const d = T - a0; if (d >= 0 && d < 0.32) { ctx.globalAlpha = (1 - d / 0.32) * 0.7 * ta; ctx.fillStyle = col.hi; rr(x0, y, w, nh, rad); ctx.fill(); } }
      if (lit) { ctx.globalAlpha = ta; ctx.strokeStyle = P.actC; ctx.lineWidth = Math.max(1.2, 1.7 * sc); rr(x0, y, w, nh, rad); ctx.stroke(); }
      let ltxt = n.lyric; if (ltxt && lk) { const o = look.lo[lk + Math.round(n.t0 * 1000)]; if (o !== undefined) ltxt = o; }
      if (ltxt) jobs.push({ x0, y, w, on, past, col, lit, text: ltxt, rest: n.rest, ta });
    }
    if (fx.pitch) lineJobs.push({ t, sh, rgb: lineRgb, cur: curT, ta });
  }
  ctx.globalAlpha = 1;
  for (const L of lineJobs) drawLine(L, T, tL, tR, playX, pps, yOf, gl, sc);
  ctx.lineCap = 'round';

  for (const a of act) { const lv = lineAt(trackLine(a.t, fx.lineGap), T - a.sh); a.y = yOf(lv == null ? curveAt(a.n, T - a.sh) : lv); }
  if (fx.head) for (const a of act) {
    const hc = P.pitchRgb ? css(P.pitchRgb) : a.col.hi;
    ctx.globalAlpha = a.ta; ctx.fillStyle = hc; if (gl > 0) { ctx.shadowColor = hc; ctx.shadowBlur = gl * 1.4; }
    ctx.beginPath(); ctx.arc(playX, a.y, Math.max(3, (fx.pitchW + 2.5) * sc), 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  if (fx.lyrics && jobs.length) {
    const fs = Math.max(8, Math.min(nh * 0.62, 24 * sc) * fx.lyricSize / 100), fsA = Math.max(8, Math.min(18 * sc, fs * 0.9));
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; setSpacing(sv('ly', 'Spacing') * sc);
    const custom = sv('ly', 'Color') === 'custom' ? sv('ly', 'ColorC') : sv('ly', 'Color') === 'theme' ? P.fg : null;
    for (const j of jobs) {
      if (j.x0 + j.w < -20 || j.x0 > W) continue;
      const wgt = sv('ly', 'Weight') === 'auto' ? (j.on ? 700 : 600) : sv('ly', 'Weight'), word = caseOf(j.text, sv('ly', 'Case')); let done = false;
      if (fx.lyricMode !== 'above') {
        ctx.font = fontStr('ly', wgt, fs);
        const avail = j.w - 8 * sc, txt = fx.lyricMode === 'inside' ? fitText(word, avail) : (ctx.measureText(word).width <= avail ? word : '');
        if (txt) { ctx.globalAlpha = (j.past ? 0.75 : 1) * (j.rest ? 0.5 : 1) * j.ta; putText(txt, j.x0 + 5 * sc, j.y + nh / 2 + sc * 0.5, custom || (j.lit ? j.col.txtLit : j.col.txt), sv('ly', 'Out'), sv('ly', 'Shadow'), sc); done = true; }
      }
      if (!done && fx.lyricMode !== 'inside') {
        ctx.font = fontStr('ly', wgt, fsA);
        const txt = fitText(word, Math.max(j.w, 80 * sc));
        if (txt) { ctx.globalAlpha = (j.past ? 0.55 : 1) * (j.rest ? 0.5 : 1) * j.ta; if (j.on && gl > 0) { ctx.shadowColor = j.col.base; ctx.shadowBlur = gl * 0.6; } putText(txt, j.x0 + 2 * sc, j.y - fsA * 0.7, custom || P.fg, sv('ly', 'Out'), sv('ly', 'Shadow'), sc); ctx.shadowBlur = 0; }
      }
    }
    setSpacing(0); ctx.globalAlpha = 1;
  }

  drawWave(W, H, keysW, P, T, hi, loI, hiI, rowH, sc, playX, true);
  if (S.parts.length) {
    if (!P.light) ctx.globalCompositeOperation = 'lighter';
    for (const p of S.parts) { const k = p.life / p.max; ctx.fillStyle = css(p.c, k * (P.light ? 0.9 : 0.8)); ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.4 + k * 0.6), 0, 6.2832); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = P.play; ctx.lineWidth = Math.max(1.5, 2 * sc) * (1 + pulse * 0.9); ctx.globalAlpha = 0.9 * fx.playOp / 100;
  if (fx.playOp > 0) {
    if (gl > 0) { ctx.shadowColor = P.play; ctx.shadowBlur = gl * (0.8 + pulse); }
    ctx.beginPath(); ctx.moveTo(playX, 0); ctx.lineTo(playX, H); ctx.stroke(); ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  S.act = act; S.playX = playX; S.sc = sc;

  if (keysW) {
    ctx.fillStyle = P.keyW; ctx.fillRect(0, 0, keysW, H);
    for (let p = hiI; p >= loI; p--) if (BLACK[((p % 12) + 12) % 12]) { ctx.fillStyle = P.keyB; ctx.fillRect(0, (hi - p) * rowH, keysW * 0.64, rowH); }
    for (const a of act) { const p = Math.round(a.n.pitch), isB = BLACK[((p % 12) + 12) % 12]; ctx.fillStyle = a.col.base; ctx.fillRect(0, (hi - p) * rowH, isB ? keysW * 0.64 : keysW, rowH); }
    ctx.strokeStyle = css(gr, 0.35); ctx.lineWidth = Math.max(1, sc); ctx.beginPath();
    for (let p = hiI; p >= loI; p--) { const m = ((p % 12) + 12) % 12; if (m === 0 || m === 5) { const y = Math.round((hi - p + 1) * rowH) + 0.5; ctx.moveTo(0, y); ctx.lineTo(keysW, y); } }
    ctx.stroke();
    ctx.fillStyle = lum(P.keyW) > 0.55 ? '#1a1c2a' : '#f2f2f6'; ctx.font = `600 ${Math.min(rowH * 0.7, 13 * sc)}px monospace`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (rowH > 9 * sc) for (let p = loI; p <= hiI; p++) if (((p % 12) + 12) % 12 === 0) ctx.fillText('C' + (Math.floor(p / 12) - 1), keysW - 5 * sc, (hi - p + 0.5) * rowH);
    ctx.textAlign = 'left'; ctx.fillStyle = css(gr, 0.5); ctx.fillRect(keysW - 1, 0, 1.5, H);
  }
  if (!S.files.length) { ctx.font = `600 ${22 * sc}px ${FONT}`; ctx.fillStyle = P.fg; ctx.globalAlpha = 0.6; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(window.UVI18n ? UVI18n.t('Drop files here') : 'Drop files here', W / 2, H / 2); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
  if (look.caption) { ctx.font = `650 ${22 * sc}px ${FONT}`; ctx.fillStyle = P.fg; ctx.globalAlpha = 0.9; ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillText(look.caption, keysW + 22 * sc, 18 * sc); ctx.globalAlpha = 1; }
  drawLyricBox(W, H, sc, keysW, P, T);
}

function stepParticles(dt) {
  const sc = S.sc || 1;
  if (fx.sparks && (S.playing || S.rendering) && S.act) {
    for (const a of S.act) {
      a.t._acc = (a.t._acc || 0) + dt * 70;
      while (a.t._acc >= 1) {
        a.t._acc--;
        const ang = Math.random() * 6.2832, sp = (30 + Math.random() * 120) * sc, life = 0.5 + Math.random() * 0.5;
        S.parts.push({ x: S.playX, y: a.y + (Math.random() - 0.5) * 4 * sc, vx: Math.cos(ang) * sp - 90 * sc, vy: Math.sin(ang) * sp - 20 * sc, life, max: life, s: (1.5 + Math.random() * 3) * sc, c: a.col.hiRgb });
      }
    }
    if (S.parts.length > 700) S.parts.splice(0, S.parts.length - 700);
  }
  if (S.playing || S.rendering || S.parts.length) for (const p of S.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * sc * dt; p.vx *= 0.985; }
  S.parts = S.parts.filter(p => p.life > 0);
  if (!fx.sparks && S.parts.length) S.parts.length = 0;
}


// timeline
const tlScroll = $('#tlScroll'), tlBody = $('#tlBody'), tlCv = $('#tlCv'), tlHead = $('#tlHead'), phead = $('#phead'), tlZoom = $('#tlZoom');
const LANE = 30, RULER = 24;
let tlSig = '', tlPps = 40, tlW = 0;
function tlLanes() {
  const r = [];
  for (const { f, t } of allTracks()) r.push({ name: t.name, color: t.color, on: t.on, f, t });
  if (S.buf) r.push({ name: S.bufName || 'Audio', color: null, audio: true, on: true });
  return r;
}
function tlLayout() {
  const avail = Math.max(200, tlScroll.clientWidth - (window.innerWidth <= 520 ? 96 : 150));
  const fit = avail / S.duration, cap = 16000 / (window.devicePixelRatio || 1) / S.duration;   // canvases break past ~32k px
  const max = Math.min(Math.max(fit, 240), Math.max(fit, cap));
  tlPps = fit * Math.pow(max / fit, tlZoom.value / 100);
  tlW = Math.max(avail, Math.ceil(S.duration * tlPps));
}
function audioPeaks() {
  if (!S.buf) return null;
  if (S.buf._pk) return S.buf._pk;
  const ch = S.buf.getChannelData(0), N = 2000, step = Math.max(1, Math.floor(ch.length / N)), pk = new Float32Array(N);
  for (let i = 0; i < N; i++) { let m = 0; const a = i * step, e = Math.min(ch.length, a + step); for (let j = a; j < e; j += 8) { const v = Math.abs(ch[j]); if (v > m) m = v; } pk[i] = m; }
  return (S.buf._pk = pk);
}
function drawTL() {
  const lanes = tlLanes(), dpr = window.devicePixelRatio || 1, H = RULER + Math.max(lanes.length, 1) * LANE;
  tlLayout();
  tlCv.width = Math.round(tlW * dpr); tlCv.height = Math.round(H * dpr); tlCv.style.width = tlW + 'px'; tlCv.style.height = H + 'px';
  const c = tlCv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const cs = getComputedStyle(document.documentElement), line = cs.getPropertyValue('--line').trim(), mute = cs.getPropertyValue('--mute').trim(), p2 = cs.getPropertyValue('--panel2').trim(), p3 = cs.getPropertyValue('--panel3').trim();
  c.fillStyle = p3; c.fillRect(0, 0, tlW, H);
  c.font = '11px ' + FONT; c.textBaseline = 'middle';
  const steps = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300]; let st = steps.find(x => x * tlPps >= 70) || 600;
  c.fillStyle = p2; c.fillRect(0, 0, tlW, RULER);
  for (let t = 0; t <= S.duration + 1e-6; t += st) {
    const x = Math.round(t * tlPps) + 0.5;
    c.strokeStyle = line; c.beginPath(); c.moveTo(x, RULER - 8); c.lineTo(x, H); c.stroke();
    c.fillStyle = mute; c.fillText(fmt(t).replace(/\.0$/, ''), x + 4, RULER / 2);
  }
  { const ac = cs.getPropertyValue('--accent').trim(); c.font = '10.5px ' + FONT; for (const m of S.markers) { const x = Math.round(m.t * tlPps) + 0.5; c.strokeStyle = ac; c.fillStyle = ac; c.beginPath(); c.moveTo(x, 2); c.lineTo(x, H); c.stroke(); c.beginPath(); c.moveTo(x, 2); c.lineTo(x + 7, 2); c.lineTo(x, 9); c.closePath(); c.fill(); const tw = c.measureText(m.name).width; c.fillStyle = cs.getPropertyValue('--panel').trim(); c.globalAlpha = 0.85; c.fillRect(x + 8, 1, tw + 4, 14); c.globalAlpha = 1; c.fillStyle = ac; c.fillText(m.name, x + 10, 8); } c.font = '11px ' + FONT; }
  lanes.forEach((ln, i) => {
    const y = RULER + i * LANE;
    c.fillStyle = line; c.fillRect(0, y + LANE - 1, tlW, 1);
    if (ln.audio) {
      const pk = audioPeaks(), x0 = -S.shift * tlPps, w = S.buf.duration * tlPps;
      c.fillStyle = mute; c.globalAlpha = 0.55;
      for (let x = 0; x < tlW; x += 2) { const k = Math.floor((x - x0) / w * pk.length); if (k < 0 || k >= pk.length) continue; const hh = Math.max(1, pk[k] * (LANE - 8)); c.fillRect(x, y + LANE / 2 - hh / 2, 1.5, hh); }
      c.globalAlpha = 1; return;
    }
    const notes = ln.t.notes; if (!notes.length) return;
    let lo = 127, hi = 0; for (const n of notes) { if (n.pitch < lo) lo = n.pitch; if (n.pitch > hi) hi = n.pitch; }
    const span = Math.max(12, hi - lo), sh = ln.f.offset / 1000;
    c.fillStyle = ln.color; c.globalAlpha = ln.on ? 0.95 : 0.25;
    for (const n of notes) {
      const x = (n.t0 + sh) * tlPps, w = Math.max(1.5, (n.t1 - n.t0) * tlPps - 0.5);
      const y2 = y + 4 + (1 - (n.pitch - lo) / span) * (LANE - 11);
      c.fillRect(x, y2, w, 3);
    }
    c.globalAlpha = 1;
  });
  tlHead.replaceChildren(h('div', { class: 'ruler' }, 'Time'), ...lanes.map(ln => h('div', { title: ln.name }, h('i', { style: 'background:' + (ln.color || 'var(--mute)') }), h('span', ln.t ? { title: 'Double-click to rename', ondblclick: e => startRename(e.currentTarget, ln.f, ln.t) } : {}, ln.audio ? 'Audio: ' + ln.name : ln.name))));
  if (!lanes.length) tlHead.append(h('div', { style: 'color:var(--mute)' }, 'No tracks'));
}
let sigAt = 0;
function updateTL() {
  const now = performance.now();
  if (tlSig === '' || now - sigAt > 250) {
    sigAt = now;
    const lanes = tlLanes();
    const sig = S.markers.map(m => m.t + m.name).join(',') + '~' + lanes.map(l => l.name + l.color + l.on + (l.f ? l.f.offset : '')).join('|') + '|' + Math.round(S.shift * 1000) + '|' + S.duration.toFixed(2) + '|' + tlZoom.value + '|' + tlScroll.clientWidth + '|' + (S.buf ? 1 : 0) + '|' + (document.documentElement.dataset.theme || '') + '|' + window.innerWidth;
    if (sig !== tlSig) { tlSig = sig; drawTL(); }
  }
  if (S.loop.a != null) syncLoopUI();
  if (typeof drawMini === 'function') drawMini();
  const x = S.time * tlPps; phead.style.transform = 'translateX(' + x + 'px)';
  if (S.playing && !tlDrag) { const l = tlScroll.scrollLeft, vw = tlScroll.clientWidth - 150; if (x < l || x > l + vw - 40) tlScroll.scrollLeft = Math.max(0, x - 40); }
}
let tlDrag = false;
function tlSeekFrom(e) { const r = tlBody.getBoundingClientRect(); seek(snapBeat((e.clientX - r.left) / tlPps)); }
tlBody.addEventListener('pointerdown', e => { tlDrag = true; S.scrub = true; tlBody.setPointerCapture(e.pointerId); tlSeekFrom(e); });
tlBody.addEventListener('pointermove', e => { if (tlDrag) tlSeekFrom(e); });
const tlEnd = () => { tlDrag = false; S.scrub = false; };
tlBody.addEventListener('pointerup', tlEnd); tlBody.addEventListener('pointercancel', tlEnd);
// drag the audio lane to move the audio; snaps to beats and note starts, hold Alt (or Ctrl) to move freely
let adrag = null;
function audioHit(e) {
  if (!S.buf || e.shiftKey) return false;
  const r = tlBody.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, i = tlLanes().length - 1, y0 = RULER + i * LANE;
  const x0 = -S.shift * tlPps; return y >= y0 && y < y0 + LANE && x >= x0 && x <= x0 + S.buf.duration * tlPps;
}
function snapAudioStart(ts) {
  const tm = S.tm, thr = 10 / tlPps; let best = ts, bd = thr;
  const tryT = t => { const d = Math.abs(t - ts); if (d < bd) { bd = d; best = t; } };
  tryT(0);
  if (tm) {
    const beatS = (tm.t2s(tm.res) - tm.t2s(0)), fine = beatS * tlPps >= 60 ? 2 : 1, tk = tm.s2t(Math.max(0, ts)), q = tm.res / fine;
    for (const k of [Math.floor(tk / q), Math.ceil(tk / q)]) tryT(tm.t2s(k * q));
  }
  for (const { f, t } of allTracks()) { if (!t.on) continue; const sh = f.offset / 1000; for (const n of t.notes) { const s = n.t0 + sh; if (s > ts + thr) break; tryT(s); } }
  return best;
}
tlBody.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !audioHit(e)) return;
  adrag = { x: e.clientX, s0: -S.shift }; tlBody.style.cursor = 'grabbing'; tlBody.setPointerCapture(e.pointerId); e.stopImmediatePropagation(); e.preventDefault();
}, true);
tlBody.addEventListener('pointermove', e => {
  if (!adrag) { tlBody.style.cursor = audioHit(e) ? 'grab' : ''; return; }
  let ts = adrag.s0 + (e.clientX - adrag.x) / tlPps;
  if (!(e.altKey || e.ctrlKey)) ts = snapAudioStart(ts);
  S.shift = -ts; const ash = $('#ash'); if (ash) ash.value = Math.round(S.shift * 1000); recalc(); tlSig = ''; drawTL(); e.stopImmediatePropagation();
}, true);
const adEnd = () => { if (!adrag) return; adrag = null; tlBody.style.cursor = ''; if (S.playing) restartAudio(); msg('Audio starts at ' + (-S.shift).toFixed(3).replace(/\.?0+$/, '') + ' s'); };
tlBody.addEventListener('pointerup', adEnd, true); tlBody.addEventListener('pointercancel', adEnd, true);
let zoomRaf = 0;
tlZoom.addEventListener('input', () => {
  if (zoomRaf) return;
  zoomRaf = requestAnimationFrame(() => { zoomRaf = 0; const t = S.time; tlSig = ''; updateTL(); tlScroll.scrollLeft = Math.max(0, t * tlPps - tlScroll.clientWidth / 3); });
});

// main loop
let lastTxt = '', lastInfo = '';
function bpmText() {
  if (!S.tm || !S.files.length) return '';
  const b = S.tm.segs.map(g => g.bpm), lo = Math.min(...b), hi = Math.max(...b), f = v => (Math.round(v * 10) / 10).toString();
  return '  ·  ' + (hi - lo < 0.05 ? f(lo) : f(lo) + '–' + f(hi)) + ' BPM';
}
// redraw at full speed only while something is happening, otherwise ~5 fps
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'input', 'change', 'wheel', 'drop', 'dragover', 'resize']) window.addEventListener(ev, () => { S.wake = performance.now(); }, { passive: true });
// build the pitch lines while nothing is happening, so the first play does not hitch
function warmLines() {
  if (S.playing || S.exporting) return;
  for (const { t } of allTracks()) { const c = t._ln; if (!(c && c.src === t.notes && c.gap === fx.lineGap && c.sm === (fx.pitchSmooth || 0))) { trackLine(t, fx.lineGap); return; } }
}
function adaptQuality(dt) {
  // while playing on automatic, step the preview down when frames are arriving late, and back up only cautiously
  if (!S.playing || S.exporting || fx.pvQ !== 'auto' || document.hidden || dt <= 0 || dt >= 0.25) { S.ivN = 0; return; }
  S.iv = S.ivN ? S.iv * 0.92 + dt * 0.08 : dt; S.ivN = (S.ivN || 0) + 1;
  const want = fx.pvFps === '30' ? 1 / 30 : 1 / 58, now = performance.now();
  if (S.ivN < 40 || now - (S.adT || 0) < 2500) return;
  if (S.iv > want * 1.35 && S.adapt > 0.5) { S.adapt = Math.max(0.5, +(S.adapt - 0.15).toFixed(2)); S.adT = now; S.qDirty = true; S.ivN = 0; if (S.upTried) S.noUp = true; }
  else if (S.iv < want * 1.08 && S.adapt < 1 && !S.noUp && now - (S.adT || 0) > 9000) { S.adapt = Math.min(1, +(S.adapt + 0.15).toFixed(2)); S.adT = now; S.qDirty = true; S.ivN = 0; S.upTried = true; }
}
function loop(ts) {
  if (S.rendering) { requestAnimationFrame(loop); return; }
  const busy = S.playing || S.exporting || S.parts.length || ts - (S.wake || 0) < 1500;
  if (!busy && ts - (S.last || 0) < 200) { warmLines(); setTimeout(() => requestAnimationFrame(loop), 50); return; }
  if (!S.exporting && S.playing && fx.pvFps === '30' && ts - (S.last || 0) < 29) { requestAnimationFrame(loop); return; }
  const dt = clamp((ts - (S.last || ts)) / 1000, 0, 0.1); S.last = ts;
  if (S.playing) adaptQuality((ts - (S.rafT || ts)) / 1000); S.rafT = ts;
  if (S.qDirty) applyRes();
  if (S.playing && S.ctx) {
    S.time = S.t0 + (S.ctx.currentTime - S.c0);
    if (S.loop.on && !S.exporting && S.time >= S.loop.b) seek(S.loop.a);
    const lim = S.exporting && S.exporting.to != null ? S.exporting.to : S.duration;
    if (S.time >= lim) {
      S.time = lim; pause();
      if (S.exporting) finishExport();
    }
    S.prevT = S.time;
  }
  stepParticles(dt); S.dt = dt;
  draw(S.time);
  if (ts - (S.loT || 0) > 250) { S.loT = ts; markLoRow(); markLsNow(); }
  const tx = fmt(S.time); if (tx !== lastTxt) { $('#tNow').textContent = tx; lastTxt = tx; tlBody.setAttribute('aria-valuenow', S.time.toFixed(1)); tlBody.setAttribute('aria-valuemax', S.duration.toFixed(1)); tlBody.setAttribute('aria-valuetext', tx + ' of ' + fmt(S.duration)); }
  updateTL(); { const ti = S.files.map(f => f.name).join(', ') + bpmText(); if (ti !== lastInfo) { lastInfo = ti; $('#tcInfo').textContent = ti; } }
  if (S.exporting) { const x = S.exporting, k = clamp((S.time - x.from) / Math.max(0.1, x.to - x.from), 0, 1); $('#recBar').style.width = (k * 100).toFixed(1) + '%'; $('#recText').textContent = 'Recording ' + Math.round(k * 100) + '%  (' + fmt(S.time - x.from) + ' of ' + fmt(x.to - x.from) + ')'; }
  requestAnimationFrame(loop);
}
