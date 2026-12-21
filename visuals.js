// Backgrounds, portraits and the audio visualizer.
'use strict';

// background, portraits, lyric box, look files
function readAsDataURL(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
function imgFromSrc(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('image')); i.src = src; }); }
// shrink big images so the look file and memory stay small
async function shrink(src, max, type, q) {
  const img = await imgFromSrc(src), k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  if (k === 1 && src.length < 400000) return { data: src, img };
  const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const data = c.toDataURL(type, q); return { data, img: await imgFromSrc(data) };
}
async function setPortrait(name, file) {
  try { const p = await shrink(await readAsDataURL(file), 1024, 'image/png'); S.ports.set(name, p); renderVis(); msg('Portrait set for ' + name + '.' + (fx.portShow ? '' : ' Tick Portraits to show it.'), 'ok'); }
  catch (e) { msg('Could not read that image.', 'err'); }
}
function pickPortrait(name) {
  const inp = $('#filePort'); inp.onchange = () => { if (inp.files[0]) setPortrait(name, inp.files[0]); inp.value = ''; }; inp.click();
}
function clearBg() { if (S.bg && S.bg.url) URL.revokeObjectURL(S.bg.url); S.bg = null; renderVis(); }
async function setBg(file) {
  try {
    if (file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file), v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
      await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('video')); });
      if (S.bg && S.bg.url) URL.revokeObjectURL(S.bg.url);
      S.bg = { kind: 'video', el: v, url, name: file.name, file }; bgSync(true);
    } else {
      const p = await shrink(await readAsDataURL(file), 1920, 'image/jpeg', 0.86);
      if (S.bg && S.bg.url) URL.revokeObjectURL(S.bg.url);
      S.bg = { kind: 'image', el: p.img, data: p.data, name: file.name };
    }
    renderVis(); msg('Background set.', 'ok');
  } catch (e) { msg('Could not open that file.', 'err'); }
}
function bgSync(jump) {
  const b = S.bg; if (!b || b.kind !== 'video') return;
  const v = b.el;
  if (jump && v.duration) { try { v.currentTime = S.time % v.duration; } catch (e) {} }
  if (S.playing) v.play().catch(() => {}); else v.pause();
}
function drawBg(W, H, P) {
  const b = S.bg; if (!b) return;
  const el = b.el, v = b.kind === 'video', iw = v ? el.videoWidth : el.naturalWidth, ih = v ? el.videoHeight : el.naturalHeight;
  if (!iw || !ih || (v && el.readyState < 2)) return;
  const k = Math.max(W / iw, H / ih), blur = fx.bgBlur * Math.min(W, H) / 720, m = blur * 2;
  if (blur > 0) ctx.filter = 'blur(' + blur + 'px)';
  ctx.drawImage(el, (W - iw * k) / 2 - m, (H - ih * k) / 2 - m, iw * k + 2 * m, ih * k + 2 * m);
  ctx.filter = 'none';
  ctx.globalAlpha = fx.bgDim / 100; ctx.fillStyle = css(hex2rgb(P.bg1)); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
}

// audio visualizer: scope line, spectrum bars and a spectrum laid along the piano rows. Reads the loaded audio at the current time, so it scrubs and exports exactly.
const FFTN = 4096, FFT = (() => {
  const rev = new Uint16Array(FFTN), cs = new Float32Array(FFTN / 2), sn = new Float32Array(FFTN / 2), win = new Float32Array(FFTN);
  for (let i = 0; i < FFTN; i++) { let r = 0, x = i; for (let b = 0; b < 12; b++) { r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (FFTN - 1)); }
  for (let i = 0; i < FFTN / 2; i++) { cs[i] = Math.cos(2 * Math.PI * i / FFTN); sn[i] = -Math.sin(2 * Math.PI * i / FFTN); }
  const re = new Float32Array(FFTN), im = new Float32Array(FFTN), mag = new Float32Array(FFTN / 2);
  return function (x) {
    for (let i = 0; i < FFTN; i++) { re[rev[i]] = x[i] * win[i]; im[rev[i]] = 0; }
    for (let size = 2; size <= FFTN; size <<= 1) {
      const half = size >> 1, step = FFTN / size;
      for (let i = 0; i < FFTN; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half, tr = re[b] * cs[k] - im[b] * sn[k], ti = re[b] * sn[k] + im[b] * cs[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
      }
    }
    for (let i = 0; i < FFTN / 2; i++) mag[i] = Math.hypot(re[i], im[i]) / FFTN * 4;
    return mag;
  };
})();
const wfBuf = new Float32Array(FFTN);
function audioSamples(from, n, out) {
  const b = S.buf, a0 = b.getChannelData(0), a1 = b.numberOfChannels > 1 ? b.getChannelData(1) : null, s0 = Math.round(from);
  for (let i = 0; i < n; i++) { const k = s0 + i; out[i] = k < 0 || k >= a0.length ? 0 : (a1 ? (a0[k] + a1[k]) * 0.5 : a0[k]); }
  return out;
}
const dbNorm = (v, floor, range, gain) => clamp((20 * Math.log10(v * gain + 1e-6) + floor) / range, 0, 1);
function binMax(mag, f0, f1, hz) { let i0 = Math.floor(f0 / hz), i1 = Math.ceil(f1 / hz); if (i1 <= i0) i1 = i0 + 1; let m = 0; for (let i = Math.max(1, i0); i <= Math.min(mag.length - 1, i1); i++) if (mag[i] > m) m = mag[i]; return m; }
function drawWave(W, H, keysW, P, T, hi, loI, hiI, rowH, sc, playX, over) {
  if (!S.buf || fx.wfStyle === 'off' || !!fx.wfOver !== over) return;
  const sr = S.buf.sampleRate, a = (T + S.shift) * sr, gain = fx.wfGain / 100;
  const cA = fx.wfColor === 'custom' ? fx.wfColA : (P.palette[0] || '#39c5bb'), cB = fx.wfColor === 'custom' ? fx.wfColB : (P.palette[1] || P.palette[0] || '#ff6fae');
  ctx.save(); ctx.globalAlpha = fx.wfOpacity / 100; ctx.shadowBlur = 0;
  const rw = (W - keysW) * fx.wfW / 100, rh = H * fx.wfH / 100, left = keysW + (W - keysW - rw) * fx.wfPX / 100, span = rw, ry = (H - rh) * fx.wfPY / 100;
  if (fx.wfStyle === 'scope') {
    const N = Math.round(sr * 0.045), pts = 512; const buf = audioSamples(a - N / 2, N, S.wfScope && S.wfScope.length >= N ? S.wfScope : (S.wfScope = new Float32Array(N + 4)));
    let st = 0; for (let i = 1; i < N * 0.3; i++) if (buf[i - 1] < 0 && buf[i] >= 0) { st = i; break; }
    const len = N - st - 1, cy = ry + rh * (1 - fx.wfScopeY / 100), amp = rh * 0.3 * gain;
    ctx.strokeStyle = cA; ctx.lineWidth = fx.wfScopeW * sc; ctx.lineJoin = 'round'; ctx.shadowColor = cA; ctx.shadowBlur = liteOn() ? 0 : 14 * sc;
    ctx.beginPath(); for (let i = 0; i < pts; i++) { const v = buf[st + Math.floor(i / (pts - 1) * len)], x = left + span * i / (pts - 1), y = cy - clamp(v, -1, 1) * amp; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); ctx.shadowBlur = 0;
  }
  if (['bars', 'keys', 'area', 'ring'].includes(fx.wfStyle)) {
    const key = Math.round(a) + '|' + S.buf.length;
    if (S.wfKey !== key) { S.wfMag = FFT(audioSamples(a - FFTN / 2, FFTN, wfBuf)); S.wfKey = key; }
    const mag = S.wfMag, hz = sr / FFTN;
    if (fx.wfStyle === 'bars') {
      const n = fx.wfBarN, bw = span / n, maxH = rh * fx.wfBarH / 100, f0 = 50, f1 = Math.min(12000, sr / 2 - 1), r = Math.pow(f1 / f0, 1 / n), pos = fx.wfBarPos;
      const bot = ry + rh, g = ctx.createLinearGradient(0, pos === 'top' ? ry : bot - maxH, 0, pos === 'top' ? ry + maxH : bot);
      if (pos === 'top') { g.addColorStop(0, cA); g.addColorStop(1, cB); } else { g.addColorStop(0, cB); g.addColorStop(1, cA); }
      if (pos === 'center') { const g2 = ctx.createLinearGradient(0, ry + rh / 2 - maxH / 2, 0, ry + rh / 2 + maxH / 2); g2.addColorStop(0, cB); g2.addColorStop(0.5, cA); g2.addColorStop(1, cB); ctx.fillStyle = g2; } else ctx.fillStyle = g;
      for (let i = 0; i < n; i++) {
        const v = dbNorm(binMax(mag, f0 * Math.pow(r, i), f0 * Math.pow(r, i + 1), hz), 70, 60, gain), hh = Math.max(0, v * maxH); if (hh < 1) continue;
        const x = left + i * bw + bw * 0.08, w = Math.max(1, bw * 0.84);
        if (pos === 'center') rr(x, ry + rh / 2 - hh / 2, w, hh, Math.min(w / 2, 3 * sc)); else rr(x, pos === 'top' ? ry : bot - hh, w, hh, Math.min(w / 2, 3 * sc)); ctx.fill();
      }
    }
    if (fx.wfStyle === 'area' || fx.wfStyle === 'ring') {
      const n = fx.wfBarN, f0 = 50, f1 = Math.min(12000, sr / 2 - 1), r = Math.pow(f1 / f0, 1 / n), maxH = (fx.wfStyle === 'ring' ? Math.min(rw, rh) * 0.5 : rh) * fx.wfBarH / 100, vals = [];
      for (let i = 0; i < n; i++) vals.push(dbNorm(binMax(mag, f0 * Math.pow(r, i), f0 * Math.pow(r, i + 1), hz), 70, 60, gain));
      ctx.lineJoin = 'round'; ctx.lineWidth = 2 * sc;
      if (fx.wfStyle === 'area') {
        const pos = fx.wfBarPos, bot = ry + rh, base = pos === 'top' ? ry : pos === 'center' ? ry + rh / 2 : bot, dir = pos === 'top' ? 1 : -1;
        const g = ctx.createLinearGradient(left, 0, left + span, 0); g.addColorStop(0, cA); g.addColorStop(1, cB); ctx.fillStyle = g; ctx.strokeStyle = g;
        ctx.beginPath(); ctx.moveTo(left, base);
        vals.forEach((v, i) => ctx.lineTo(left + span * i / (n - 1), base + dir * v * maxH * (pos === 'center' ? 0.5 : 1)));
        if (pos === 'center') { for (let i = n - 1; i >= 0; i--) ctx.lineTo(left + span * i / (n - 1), base + vals[i] * maxH * 0.5); } else ctx.lineTo(left + span, base);
        ctx.closePath(); ctx.globalAlpha = fx.wfOpacity / 100 * 0.55; ctx.fill(); ctx.globalAlpha = fx.wfOpacity / 100; ctx.stroke();
      } else {
        const cx = left + span / 2, cy = ry + rh / 2, R = Math.min(rw, rh) * 0.28, g = ctx.createLinearGradient(cx - R, cy, cx + R, cy); g.addColorStop(0, cA); g.addColorStop(1, cB);
        ctx.strokeStyle = g; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(2, 2 * Math.PI * R / n * 0.5);
        ctx.beginPath(); for (let i = 0; i < n; i++) { const a2 = -Math.PI / 2 + 2 * Math.PI * i / n, v = vals[i] * maxH; ctx.moveTo(cx + Math.cos(a2) * R, cy + Math.sin(a2) * R); ctx.lineTo(cx + Math.cos(a2) * (R + Math.max(1, v)), cy + Math.sin(a2) * (R + Math.max(1, v))); } ctx.stroke();
      }
    }
    if (fx.wfStyle === 'keys') {
      const maxL = span * fx.wfKeyLen / 100, right = fx.wfKeySide === 'right', rEdge = left + span;
      for (let p = loI; p <= hiI; p++) {
        const f = 440 * Math.pow(2, (p - 69) / 12); if (f < 30 || f > sr / 2 - 1) continue;
        const v = dbNorm(binMax(mag, f * Math.pow(2, -0.5 / 12), f * Math.pow(2, 0.5 / 12), hz), 72, 55, gain), len = Math.pow(v, 1.15) * maxL; if (len < 1) continue;
        const x0 = right ? rEdge - len : left, g = ctx.createLinearGradient(right ? rEdge : left, 0, right ? rEdge - len : left + len, 0);
        g.addColorStop(0, cB); g.addColorStop(1, cA); ctx.globalAlpha = fx.wfOpacity / 100 * 0.85; ctx.fillStyle = g;
        ctx.fillRect(x0, (hi - p) * rowH + rowH * 0.1, len, rowH * 0.8);
      }
    }
  }
  ctx.restore();
}

// per-character placement: zoom (% of the size set in Effects), and X / Y offsets (% of the width / height of the picture area)
const ptOf = n => { const o = Object.assign({ z: 100, x: 0, y: 0 }, look.pt[n]); return { z: clamp(+o.z || 100, 20, 400), x: clamp(+o.x || 0, -100, 100), y: clamp(+o.y || 0, -100, 100) }; };
function posCtl(name) {
  const mk = (k, label, min, max) => {
    const cur = () => ptOf(name)[k], out = h('output', null, cur() + '%');
    const inp = h('input', { type: 'range', min, max, step: 1, value: cur(), 'aria-label': label + ' for ' + name, oninput: e => {
      const o = ptOf(name); o[k] = +e.target.value; out.textContent = o[k] + '%';
      if (o.z === 100 && o.x === 0 && o.y === 0) delete look.pt[name]; else look.pt[name] = o;
      S.wake = performance.now(); save(); } });
    return h('label', { class: 'top' }, h('span', null, label), inp, out);
  };
  const el = h('div', { class: 'ppos' }, mk('z', 'Zoom', 20, 400), mk('x', 'X', -100, 100), mk('y', 'Y', -100, 100),
    h('button', { class: 'btn small', type: 'button', onclick: () => { delete look.pt[name]; save(); renderVis(); } }, 'Reset position'));
  return el;
}
// portraits are laid under the notes, full height, at the chosen opacity. Several tracks share the width.
function drawPortraits(W, H, keysW, P) {
  if (!fx.portShow || !S.ports.size) return;
  const list = [];
  for (const { t } of allTracks()) { const p = S.ports.get(t.name); if (t.on && p && !lsActive(t) && !list.some(x => x.p === p)) list.push({ t, p }); }
  if (!list.length) return;
  const dt = S.dt || 0.016, left = keysW, span = W - keysW, n = list.length, hh = H * fx.portSize / 100, arr = n > 1 ? fx.portArr : 'row';
  ctx.save(); ctx.beginPath(); ctx.rect(left, 0, span, H); ctx.clip();
  list.forEach((it, i) => {
    const t = it.t, on = S.act && S.act.some(a => a.t === t), im = it.p.img;
    t._pa = (t._pa || 0) + ((on ? 1 : 0) - (t._pa || 0)) * (1 - Math.exp(-dt * (on ? 14 : 5)));
    const pp = ptOf(t.name), big = arr === 'active' ? 0.82 + 0.18 * t._pa : 1, h1 = hh * pp.z / 100 * big * (arr === 'overlap' ? Math.min(1, 1.6 / Math.sqrt(n)) : 1), w = h1 * im.naturalWidth / im.naturalHeight, slot = span / n;
    const cx = (arr === 'overlap' ? left + span * (0.18 + 0.64 * (n > 1 ? i / (n - 1) : 0.5)) : arr === 'sides' ? (i % 2 ? W - w / 2 - span * 0.04 - Math.floor(i / 2) * w * 0.7 : left + w / 2 + span * 0.04 + Math.floor(i / 2) * w * 0.7) : n > 1 ? left + slot * (i + 0.5) : fx.portPos === 'l' ? left + w / 2 + span * 0.04 : fx.portPos === 'c' ? left + span / 2 : W - w / 2 - span * 0.04) + pp.x / 100 * span;
    ctx.globalAlpha = clamp(fx.portOpacity / 100 * (fx.portReact ? 0.7 + 0.6 * t._pa : 1), 0, 1);
    ctx.drawImage(im, cx - w / 2, H - h1 + pp.y / 100 * H, w, h1);
  });
  ctx.restore();
}
