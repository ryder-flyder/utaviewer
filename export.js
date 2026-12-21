// Export: frame rendering, WebCodecs and ffmpeg encoding, transparent video and MP4 conversion.
'use strict';

// export
// export range: an empty From means the start, an empty To means the end of the project
function exportRange(whole) {
  const fr = parseFloat($('#expFrom').value), tr = parseFloat($('#expTo').value);
  const from = whole || !isFinite(fr) ? 0 : clamp(fr, 0, S.duration);
  const to = whole || !isFinite(tr) ? S.duration : clamp(tr, 0, S.duration);
  const err = to - from < 0.5 ? (to <= from ? 'The end (' + fmt(to) + ') is before the start (' + fmt(from) + '). Change the To box or press Whole project.' : 'The range has to be at least half a second long.') : '';
  return { from, to, err };
}
var syncRange = function () {
  const to = $('#expTo'); if (!to) return;
  to.placeholder = S.duration.toFixed(1); to.max = S.duration.toFixed(1); $('#expFrom').max = S.duration.toFixed(1);
  const r = exportRange(false);
  $('#rngInfo').textContent = r.err ? r.err : fmt(r.from) + ' to ' + fmt(r.to) + ' (' + fmt(r.to - r.from) + ')';
  $('#rngInfo').classList.toggle('err', !!r.err);
};
function pickMime(noMp4) {
  const ok = m => window.MediaRecorder && MediaRecorder.isTypeSupported(m);
  if (look.bgMode === 'alpha') { return ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(ok) || ''; }
  // H.264 needs a level that fits the picture size and frame rate, or some encoders (Windows especially) start and then write nothing
  const [w, h] = look.size.split('x').map(Number), mbs = Math.ceil(w / 16) * Math.ceil(h / 16) * (parseInt(look.fps, 10) || 30);
  const lv = mbs <= 245760 ? '28' : mbs <= 522240 ? '2A' : mbs <= 983040 ? '33' : '34';
  const mp4 = noMp4 ? [] : ['video/mp4;codecs=avc1.6400' + lv + ',mp4a.40.2', 'video/mp4;codecs=avc1.4D40' + lv + ',mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4'];
  const c = mp4.concat(['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']);
  // Chromium without an H.264 encoder takes plain video/mp4 but writes VP9 into it, so skip that type there
  const chromium = /Chrome\//.test(navigator.userAgent);
  return c.find(m => ok(m) && !(chromium && m === 'video/mp4')) || '';
}
async function startExport(opts) {
  if (look.method !== 'live' && look.bgMode === 'alpha' && !(opts && opts.noExact)) {
    const r = await renderAlpha(opts);
    if (r !== undefined) return r;
  }
  if (look.method !== 'live' && look.bgMode !== 'alpha' && !(opts && opts.noExact) && exactSupported()) {
    const r = await renderExact(opts);
    if (r !== undefined) return r;
  }
  if (S.converting) { msg('Wait for the conversion.', 'err'); return null; }
  if (S.exporting) return null;
  if (!window.MediaRecorder || !cv.captureStream) { msg('This browser cannot record. Try Chrome, Edge or Safari.', 'err'); return null; }
  const mime = pickMime(opts && opts.noMp4); if (!mime) { msg('No supported video format here.', 'err'); return null; }
  const whole = !!(opts && opts.whole);
  const rg = exportRange(whole);
  if (rg.err) { msg(rg.err, 'err'); return null; }
  const from = rg.from, to = rg.to;
  pause(); await ensureCtx(); S.parts.length = 0;
  S.fullRes = true; applyRes();
  const stream = cv.captureStream(parseInt(look.fps, 10));
  S.dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  // keeps the recorder's audio input alive when nothing is playing, otherwise the file can come out empty
  let keep = null; try { keep = S.ctx.createConstantSource(); keep.offset.value = 1e-5; keep.connect(S.dest); keep.start(); } catch (e) { keep = null; }
  let rec; try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: parseFloat(look.mbps) * 1e6, audioBitsPerSecond: 192000 }); } catch (e) { msg('Recording could not start: ' + e.message, 'err'); S.fullRes = false; S.qDirty = true; return null; }
  const chunks = [], type = mime.split(';')[0];
  let done; const finished = new Promise(r => { done = r; });
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onerror = () => { try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} };
  rec.onstop = async () => {
    const ex = S.exporting, early = ex && !ex.cancel && !ex.ended;
    S.exporting = null; S.fullRes = false; S.qDirty = true; $('#recState').hidden = true;
    if (keep) { try { keep.stop(); keep.disconnect(); } catch (e) {} }
    const blob = new Blob(chunks, { type });
    if (early) pause();
    if (ex && !ex.cancel && blob.size < 2048) {
      // the recorder produced nothing (it failed to start, or stopped by itself)
      $('#rec').disabled = false;
      if (type.includes('mp4') && !(opts && opts.noMp4)) { msg('MP4 failed, trying WebM...'); done(await startExport({ ...(opts || {}), noMp4: true })); return; }
      msg('Empty recording. Try a smaller size or lower frame rate.', 'err'); done(null); return;
    }
    let res = ex && !ex.cancel ? { blob, ext: type.includes('mp4') ? 'mp4' : 'webm', len: to - from } : null;
    if (res) {
      showResult(res.blob, res.ext, res.len);
      if (look.autoMp4 && res.blob.size > 250e6) msg('Large file. Press Fix length to repair it.', 'ok');
      else if (look.autoMp4) {
        const kind = res.ext === 'webm' && look.bgMode !== 'alpha' ? 'mp4' : 'fix';
        try { const m = await ffConvert(res.blob, kind, res.len); res = { blob: m, ext: kind === 'mp4' ? 'mp4' : res.ext, len: res.len }; showResult(m, res.ext, res.len, true); }
        catch (e) { if (e && e.cancelled) msg('Cancelled. Original kept.'); else msg('Failed (' + (e && e.message || 'error') + '). Original kept.', 'err'); }
      }
    }
    $('#rec').disabled = false;
    done(res);
  };
  S.exporting = { rec, cancel: false, from, to }; $('#rec').disabled = true; $('#recState').hidden = false; $('#result').hidden = true;
  seek(from); rec.start(250); await play(); msg('');
  return finished;
}
// exact render: each frame is drawn at its own moment and encoded with WebCodecs, so the frame rate is what the project says on any computer
function exactSupported() { return !!(window.VideoEncoder && window.AudioEncoder && window.VideoFrame && window.AudioData && window.MessageChannel); }
let exactLibs = null;
async function exactReady() {
  if (!exactLibs) exactLibs = (async () => { if (!window.Mp4Muxer) await loadScript('vendor/webcodecs/mp4-muxer.js'); if (!window.WebMMuxer) await loadScript('vendor/webcodecs/webm-muxer.js'); })();
  try { await exactLibs; return true; } catch (e) { exactLibs = null; return false; }
}
// vi picks another encoder setup when a browser's encoder drops frames (Firefox does at 60 fps)
const EX_VARIANTS = 4;
async function exactPlan(w, h, fps, bps, sr, nch, vi) {
  const mbs = Math.ceil(w / 16) * Math.ceil(h / 16) * fps, luma = w * h * fps;
  const al = mbs <= 245760 ? '28' : mbs <= 522240 ? '2A' : mbs <= 983040 ? '33' : '34';
  const vl = luma <= 36864000 ? '31' : luma <= 83558400 ? '40' : luma <= 160432128 ? '41' : luma <= 311951360 ? '50' : '51';
  const base = { width: w, height: h, bitrate: bps, framerate: fps, latencyMode: 'quality' };
  if (vi === 1) base.bitrateMode = 'variable'; else if (vi === 2) { base.bitrateMode = 'variable'; base.hardwareAcceleration = 'prefer-software'; } else if (vi === 3) { base.bitrateMode = 'constant'; base.hardwareAcceleration = 'prefer-hardware'; }
  const vids = [
    { cfg: { ...base, codec: 'avc1.6400' + al, avc: { format: 'avc' } }, box: 'mp4', mux: 'avc' },
    { cfg: { ...base, codec: 'avc1.4D40' + al, avc: { format: 'avc' } }, box: 'mp4', mux: 'avc' },
    { cfg: { ...base, codec: 'vp09.00.' + vl + '.08' }, box: 'webm', mux: 'V_VP9' },
    { cfg: { ...base, codec: 'vp8' }, box: 'webm', mux: 'V_VP8' }
  ];
  for (const v of vids) {
    try { if (!(await VideoEncoder.isConfigSupported(v.cfg)).supported) continue; } catch (e) { continue; }
    let audio = null;
    if (nch) {
      const cands = v.box === 'mp4' ? [{ codec: 'mp4a.40.2', mux: 'aac' }, { codec: 'opus', mux: 'opus' }] : [{ codec: 'opus', mux: 'A_OPUS' }];
      for (const c of cands) { const cfg = { codec: c.codec, sampleRate: sr, numberOfChannels: nch, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(cfg)).supported) { audio = { cfg, mux: c.mux }; break; } } catch (e) {} }
      if (!audio) continue;
    }
    return { ...v, audio };
  }
  return null;
}
const yieldUI = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
function bgSeek(T) {
  const b = S.bg; if (!b || b.kind !== 'video' || !b.el.duration) return Promise.resolve();
  return new Promise(res => { const v = b.el, t = T % v.duration; if (Math.abs(v.currentTime - t) < 0.001) return res(); const done = () => { v.removeEventListener('seeked', done); res(); }; v.addEventListener('seeked', done); try { v.currentTime = t; } catch (e) { done(); } setTimeout(done, 400); });
}
// resolves with { blob, ext, len }, null when cancelled or failed, and undefined when the live recorder should be used instead
async function renderExact(opts, vi) {
  vi = vi || 0;
  if (S.converting) { msg('Wait for the conversion.', 'err'); return null; }
  if (S.exporting) return null;
  const rg = exportRange(!!(opts && opts.whole)); if (rg.err) { msg(rg.err, 'err'); return null; }
  if (!(await exactReady())) return undefined;
  pause(); await ensureCtx();
  const fps = parseInt(look.fps, 10) || 30, from = rg.from, to = rg.to, total = Math.max(1, Math.round((to - from) * fps));
  S.fullRes = true; applyRes(); const W = cv.width, H = cv.height;
  const buf = S.buf, sr = buf ? buf.sampleRate : 0, nch = buf ? Math.min(2, buf.numberOfChannels) : 0;
  const plan = await exactPlan(W, H, fps, parseFloat(look.mbps) * 1e6, sr, nch, vi);
  if (!plan) { S.fullRes = false; S.qDirty = true; return undefined; }
  const M = plan.box === 'mp4' ? Mp4Muxer : WebMMuxer;
  let muxer, venc, aenc, err = null, outN = 0, retry = false, forceKey = false, checked = false;
  try {
    muxer = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: plan.mux, width: W, height: H, frameRate: fps },
      ...(plan.audio ? { audio: { codec: plan.audio.mux, numberOfChannels: nch, sampleRate: sr } } : {}),
      ...(plan.box === 'mp4' ? { fastStart: 'in-memory' } : {}), firstTimestampBehavior: 'offset' });
    venc = new VideoEncoder({ output: (c, m) => { outN++; muxer.addVideoChunk(c, m); }, error: e => { err = err || e; } }); venc.configure(plan.cfg);
    if (plan.audio) { aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: e => { err = err || e; } }); aenc.configure(plan.audio.cfg); }
  } catch (e) { S.fullRes = false; S.qDirty = true; return undefined; }
  const ex = S.exporting = { cancel: false, from, to, exact: true }; S.rendering = true;
  $('#rec').disabled = true; $('#recState').hidden = false; $('#result').hidden = true; S.parts.length = 0;
  const t0 = performance.now(); let n = 0, last = t0;
  try {
    // audio first: the project's audio over the chosen range, cut into one second pieces
    if (aenc) {
      const per = sr, nA = Math.round((to - from) * sr), off0 = Math.round((from + S.shift) * sr), chd = [buf.getChannelData(0), buf.getChannelData(Math.min(1, nch - 1))];
      for (let i = 0; i < nA && !ex.cancel; i += per) {
        const len = Math.min(per, nA - i), data = new Float32Array(len * nch);
        for (let c = 0; c < nch; c++) { const src = chd[c], dst = data.subarray(c * len, (c + 1) * len); for (let k = 0; k < len; k++) { const j = off0 + i + k; dst[k] = j >= 0 && j < src.length ? src[j] : 0; } }
        const ad = new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: len, numberOfChannels: nch, timestamp: Math.round(i / sr * 1e6), data });
        aenc.encode(ad); ad.close();
        if (err) throw err; if (aenc.encodeQueueSize > 20) await yieldUI();
      }
    }
    S.time = from; S.dt = 1 / fps; S.act = null;
    for (; n < total && !ex.cancel; n++) {
      const T = Math.min(to, from + n / fps); S.time = T; S.prevT = T;
      await bgSeek(T);
      stepParticles(1 / fps); S.dt = 1 / fps; draw(T);
      const vf = new VideoFrame(cv, { timestamp: Math.round(n * 1e6 / fps), duration: Math.round(1e6 / fps) });
      venc.encode(vf, { keyFrame: forceKey || n % (fps * 2) === 0 }); vf.close(); forceKey = false;
      if (err) throw err;
      // some encoders (Firefox's) silently drop frames: check after 1.5 s, and try another setup if so
      if (!checked && n === Math.round(fps * 1.5)) {
        checked = true; await venc.flush(); forceKey = true;
        if (err) throw err;
        if (outN < (n + 1) * 0.97 && vi + 1 < EX_VARIANTS) { retry = true; ex.cancel = true; break; }
      }
      const now = performance.now();
      if (now - last > 120 || venc.encodeQueueSize > 6) {
        last = now;
        const k = n / total, sp = n / ((now - t0) / 1000), eta = (total - n) / Math.max(0.1, sp);
        $('#recBar').style.width = (k * 100).toFixed(1) + '%';
        $('#recText').textContent = 'Frame ' + n + ' of ' + total + ' · ' + sp.toFixed(1) + ' fps · ' + (eta < 90 ? Math.ceil(eta) + ' s' : Math.ceil(eta / 60) + ' min') + ' left';
        while (venc.encodeQueueSize > 12 && !ex.cancel) await new Promise(r => setTimeout(r, 4));
        await yieldUI();
      }
    }
    if (!ex.cancel) { $('#recText').textContent = 'Finishing...'; await venc.flush(); if (aenc) await aenc.flush(); if (err) throw err; muxer.finalize(); }
  } catch (e) {
    err = e; ex.cancel = true;
  }
  try { venc.close(); } catch (e) {} try { aenc && aenc.close(); } catch (e) {}
  if (retry) { S.exporting = null; S.rendering = false; S.fullRes = false; S.qDirty = true; $('#recState').hidden = true; $('#rec').disabled = false; return renderExact(opts, vi + 1); }
  const cancelled = ex.cancel && !err;
  S.exporting = null; S.rendering = false; S.fullRes = false; S.qDirty = true; $('#recState').hidden = true; $('#rec').disabled = false; seek(from);
  if (cancelled) { msg('Cancelled.'); return null; }
  if (err) { msg('Rendering failed (' + (err.message || err) + '). Switching to live recording.', 'err'); return undefined; }
  const ext = plan.box === 'mp4' ? 'mp4' : 'webm', blob = new Blob([muxer.target.buffer], { type: ext === 'mp4' ? 'video/mp4' : 'video/webm' });
  showResult(blob, ext, to - from, true);
  const lost = total - outN;
  if (lost > total * 0.02) {
    $('#resInfo').textContent += ' This browser\'s encoder dropped ' + lost + ' of ' + total + ' frames, so it is not a true ' + fps + ' fps.';
    msg('This browser dropped ' + lost + ' of ' + total + ' frames. For a true ' + fps + ' fps, render in Chrome or Edge.', 'err');
  } else {
    $('#resInfo').textContent += ' Exact ' + fps + ' fps' + (plan.box === 'webm' ? ' (no H.264 here)' : '') + '.';
    msg('Rendering finished.', 'ok');
  }
  let out = { blob, ext, len: to - from };
  const needFix = ext === 'webm' ? 'mp4' : plan.audio && plan.audio.mux === 'opus' ? 'aac' : '';
  if (needFix && look.autoMp4) {
    try { const m = await ffConvert(blob, needFix, out.len); out = { blob: m, ext: 'mp4', len: out.len }; showResult(m, 'mp4', out.len, true); }
    catch (e) { if (e && e.cancelled) msg('Cancelled. Original kept.'); else msg('Failed (' + (e && e.message || 'error') + '). Original kept.', 'err'); }
  }
  return out;
}
// transparent video with exact frames: each frame is drawn at its own moment and kept as a PNG with alpha, and ffmpeg (in the page) packs them into a .mov in batches
async function renderAlpha(opts) {
  if (S.converting) { msg('Wait for the conversion.', 'err'); return null; }
  if (S.exporting) return null;
  const rg = exportRange(!!(opts && opts.whole)); if (rg.err) { msg(rg.err, 'err'); return null; }
  pause(); await ensureCtx();
  const fps = parseInt(look.fps, 10) || 30, from = rg.from, to = rg.to, total = Math.max(1, Math.round((to - from) * fps));
  S.fullRes = true; applyRes();
  const buf = S.buf, sr = buf ? buf.sampleRate : 0, nch = buf ? Math.min(2, buf.numberOfChannels) : 0;
  const ex = S.exporting = { cancel: false, from, to, exact: true, ff: null }; S.rendering = true;
  $('#rec').disabled = true; $('#recState').hidden = false; $('#result').hidden = true; S.parts.length = 0;
  const say = (t, k) => { $('#recText').textContent = t; if (k != null) $('#recBar').style.width = (k * 100).toFixed(1) + '%'; };
  const t0 = performance.now(); let n = 0, err = null, blob = null;
  const pad = i => String(i).padStart(6, '0'), codec = look.alphaCodec === 'qtrle' ? ['-c:v', 'qtrle', '-pix_fmt', 'argb'] : ['-c:v', 'prores_ks', '-profile:v', '4', '-pix_fmt', 'yuva444p10le', '-vendor', 'apl0'];
  try {
    say('Loading the encoder...', 0);
    const ff = await ffEngine(say); ex.ff = ff;
    const logs = []; ff.on('log', ({ message }) => { logs.push(message); if (logs.length > 12) logs.shift(); });
    const segs = []; let start = 0;
    const pack = async upto => {
      const cnt = upto - start; if (cnt <= 0) return;
      const name = 's' + segs.length + '.mov', code = await ff.exec(['-framerate', String(fps), '-start_number', String(start), '-i', 'f%06d.png', '-frames:v', String(cnt), ...codec, name]);
      if (ex.cancel) return;
      if (code !== 0) throw new Error('ffmpeg stopped with code ' + code + (logs.length ? ': ' + logs.slice(-3).join(' / ') : ''));
      for (let i = start; i < upto; i++) await ff.deleteFile('f' + pad(i) + '.png');
      segs.push(name); start = upto;
    };
    S.time = from; S.dt = 1 / fps; S.act = null;
    for (; n < total && !ex.cancel; n++) {
      const T = Math.min(to, from + n / fps); S.time = T; S.prevT = T;
      await bgSeek(T);
      stepParticles(1 / fps); S.dt = 1 / fps; draw(T);
      const png = await new Promise(r => cv.toBlob(r, 'image/png'));
      if (!png) throw new Error('could not read the picture');
      await ff.writeFile('f' + pad(n) + '.png', new Uint8Array(await png.arrayBuffer()));
      if ((n + 1) % 60 === 0) { say('Packing frames...', n / total); await pack(n + 1); }
      const sp = (n + 1) / ((performance.now() - t0) / 1000), eta = (total - n) / Math.max(0.1, sp);
      if ((n & 3) === 0) { say('Frame ' + n + ' of ' + total + ' · ' + sp.toFixed(1) + ' fps · ' + (eta < 90 ? Math.ceil(eta) + ' s' : Math.ceil(eta / 60) + ' min') + ' left', n / total); await yieldUI(); }
    }
    if (!ex.cancel) {
      say('Finishing...', 1); await pack(total);
      let audio = false;
      if (nch && !ex.cancel) {
        const nA = Math.round((to - from) * sr), off0 = Math.round((from + S.shift) * sr), chs = [];
        for (let c = 0; c < nch; c++) { const src = buf.getChannelData(c), d = new Float32Array(nA); for (let k = 0; k < nA; k++) { const j = off0 + k; d[k] = j >= 0 && j < src.length ? src[j] : 0; } chs.push(d); }
        await ff.writeFile('a.wav', UVProject.encodeWav(chs, sr)); audio = true;
      }
      await ff.writeFile('list.txt', segs.map(s => "file '" + s + "'").join('\n'));
      const args = ['-f', 'concat', '-safe', '0', '-i', 'list.txt'].concat(audio ? ['-i', 'a.wav'] : [], ['-c:v', 'copy'], audio ? ['-c:a', 'aac', '-b:a', '192k', '-shortest'] : [], ['out.mov']);
      const code = await ff.exec(args);
      if (!ex.cancel) {
        if (code !== 0) throw new Error('ffmpeg stopped with code ' + code + (logs.length ? ': ' + logs.slice(-3).join(' / ') : ''));
        const data = await ff.readFile('out.mov'); blob = new Blob([data.buffer || data], { type: 'video/quicktime' });
      }
    }
  } catch (e) { err = e; ex.cancel = true; }
  try { if (ex.ff) ex.ff.terminate(); } catch (e) {}
  const cancelled = ex.cancel && !err;
  S.exporting = null; S.rendering = false; S.fullRes = false; S.qDirty = true; $('#recState').hidden = true; $('#rec').disabled = false; seek(from);
  if (cancelled) { msg('Cancelled.'); return null; }
  if (err) { msg('Transparent render failed (' + (err.message || err) + '). Switching to live recording.', 'err'); return undefined; }
  showResult(blob, 'mov', to - from, true);
  $('#resInfo').textContent += ' Exact ' + fps + ' fps, with transparency.';
  msg('Rendering finished.', 'ok');
  return { blob, ext: 'mov', len: to - from };
}
function finishExport() { const ex = S.exporting; if (ex) ex.ended = true; if (ex) setTimeout(() => { try { ex.rec.stop(); } catch (e) {} }, 400); }
$('#rec').addEventListener('click', () => { if (look.perTrack) renderEachTrack(); else startExport(); });
$('#recCancel').addEventListener('click', () => { const ex = S.exporting; if (!ex) return; S.qstop = true; ex.cancel = true; pause(); try { ex.ff && ex.ff.terminate(); } catch (e) {} try { ex.rec && ex.rec.stop(); } catch (e) {} msg('Recording cancelled.'); });
let lastBlob = null, lastExt = 'mp4', lastUrl = null, lastLen = 0;
function showResult(blob, ext, len, fixed) {
  lastBlob = blob; lastExt = ext; lastLen = len || lastLen;
  const base = ((S.files[0] || {}).name || 'utaviewer').replace(/\.[^.]+$/, '');
  $('#result').hidden = false;
  const alpha = look.bgMode === 'alpha';
  $('#resInfo').textContent = (blob.size / 1048576).toFixed(1) + ' MB, ' + ext.toUpperCase() + (ext === 'mov' ? '. Transparent.' : '.') + (fixed ? ' Length stored.' : ' No end time? Press Fix length.');
  $('#resConv').hidden = ext === 'mov'; $('#resMp4').hidden = ext !== 'webm' || alpha; $('#resFix').hidden = ext === 'mov';
  const v = $('#resVideo'); v.hidden = true;
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  try { lastUrl = URL.createObjectURL(blob); v.onloadedmetadata = () => { v.hidden = false; }; v.src = lastUrl; } catch (e) {}
  $('#resSave').dataset.name = base + '-utaviewer.' + ext; $('#resSave').hidden = false;
  msg('Video ready.', 'ok');
}

// MP4 conversion with ffmpeg (WebAssembly). Loaded only when asked for; the files live in vendor/ffmpeg, so nothing is downloaded from other sites.
const FF = { urls: null };
const FF_BASE = 'vendor/ffmpeg/';
function loadScript(src) { return new Promise((res, rej) => { const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => { e.remove(); rej(new Error(src + ' could not be loaded')); }; document.head.append(e); }); }
// Everything is loaded with script tags (the files hold their data as text), so it also works when index.html is opened straight from disk, where browsers refuse to read other files.
const FF_PARTS = ['ffmpeg.js', 'ffmpeg-worker.js', 'ffmpeg-core-js.js', 'ffmpeg-wasm-1.js', 'ffmpeg-wasm-2.js'];
async function ffEngine(status) {
  let step = 'start';
  try {
    if (!FF.urls) {
      for (let i = 0; i < FF_PARTS.length; i++) {
        step = FF_PARTS[i]; status('Loading the converter (one time)...', i / FF_PARTS.length);
        if (i === 0 ? !window.FFmpegWASM : !window.__uvFF || !(i === 1 ? window.__uvFF.worker : i === 2 ? window.__uvFF.core : window.__uvFF.wasm && window.__uvFF.wasm[i - 3])) await loadScript(FF_BASE + FF_PARTS[i]);
      }
      step = 'preparing'; const d = window.__uvFF;
      // blob URLs can't be imported or fetched by a worker when the page was opened from disk, but data URLs can. The wasm is too big for one, so it travels (gzipped) inside the worker's own text and is handed to fetch().
      const hook = '";(function(){var b=atob(self.__uvWasm),u=new Uint8Array(b.length),i,w;for(i=0;i<b.length;i++)u[i]=b.charCodeAt(i);self.__uvWasm=null;var f=self.fetch;self.fetch=function(x){if(String(x).indexOf("uvwasm:")!==0)return f.apply(this,arguments);w=w||new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();return w.then(function(a){return new Response(a,{headers:{"Content-Type":"application/wasm"}})})}})();\n';
      FF.urls = {
        worker: URL.createObjectURL(new Blob(['self.__uvWasm="', d.wasm[0], d.wasm[1], hook, d.worker], { type: 'text/javascript' })),
        core: 'data:text/javascript;charset=utf-8,' + encodeURIComponent(d.core),
        wasm: 'uvwasm:core'
      };
      delete window.__uvFF;
    }
    step = 'starting'; status('Starting the converter...', 1);
    const ff = new FFmpegWASM.FFmpeg(), RealWorker = window.Worker;
    // ffmpeg builds its worker from a file path, which fails from disk, so hand it the worker text as a blob instead
    window.Worker = function () { return new RealWorker(FF.urls.worker); };
    try { await ff.load({ coreURL: FF.urls.core, wasmURL: FF.urls.wasm }); } finally { window.Worker = RealWorker; }
    return ff;
  } catch (e) { throw new Error('the converter could not be loaded at the "' + step + '" step' + (e && e.message ? ' (' + e.message + ')' : '') + '. The vendor/ffmpeg folder has to sit next to index.html, with all five files'); }
}
// kind 'mp4': re-encode to H.264 + AAC. kind 'fix': copy the streams into a clean WebM that has its length and a seek index.
async function ffConvert(blob, kind, len) {
  if (S.converting) throw new Error('already converting');
  S.converting = { cancel: false, ff: null }; $('#rec').disabled = true; $('#convState').hidden = false; $('#resMp4').disabled = true; $('#resFix').disabled = true;
  const conv = S.converting, bar = $('#convBar'), txt = $('#convText');
  const status = (t, k) => { txt.textContent = t; bar.style.width = (k == null ? 0 : Math.round(k * 100)) + '%'; };
  const inExt = blob.type.includes('mp4') ? 'mp4' : 'webm', outExt = kind === 'mp4' || kind === 'aac' ? 'mp4' : inExt, inName = 'in.' + inExt, outName = 'out.' + outExt;
  try {
    const ff = await ffEngine(status); conv.ff = ff;
    if (conv.cancel) throw Object.assign(new Error('cancelled'), { cancelled: true });
    const logs = []; ff.on('log', ({ message }) => { logs.push(message); if (logs.length > 12) logs.shift(); });
    ff.on('progress', ({ progress, time }) => {
      const k = len && time > 0 ? time / 1e6 / len : progress;
      status((kind === 'mp4' ? 'Converting to MP4' : kind === 'aac' ? 'Making the audio AAC' : 'Fixing the length') + ' ' + Math.round(clamp(k, 0, 1) * 100) + '%', clamp(k, 0, 1));
    });
    status('Preparing...', 0);
    const inBytes = new Uint8Array(await blob.arrayBuffer());
    await ff.writeFile(inName, inBytes);
    const crf = { '4': '28', '8': '24', '16': '20' }[look.mbps] || '22', fps = String(parseInt(look.fps, 10) || 30);
    const args = kind === 'aac'
      ? ['-i', inName, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outName]
      : kind === 'mp4'
      ? ['-i', inName, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', crf, '-pix_fmt', 'yuv420p', '-r', fps, '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', outName]
      : ['-i', inName, '-c', 'copy'].concat(outExt === 'mp4' ? ['-movflags', '+faststart'] : [], [outName]);
    const code = await ff.exec(args);
    if (conv.cancel) throw Object.assign(new Error('cancelled'), { cancelled: true });
    if (code !== 0) throw new Error('ffmpeg stopped with code ' + code + (logs.length ? ': ' + logs.slice(-3).join(' / ') : ''));
    const data = await ff.readFile(outName);
    return new Blob([data.buffer || data], { type: outExt === 'mp4' ? 'video/mp4' : 'video/webm' });
  } catch (e) { if (conv.cancel) throw Object.assign(new Error('cancelled'), { cancelled: true }); throw e; }
  finally {
    try { if (conv.ff) conv.ff.terminate(); } catch (e) {}
    S.converting = null; $('#convState').hidden = true; $('#resMp4').disabled = false; $('#resFix').disabled = false; if (!S.exporting) $('#rec').disabled = false;
  }
}
async function resConvert(kind) {
  if (!lastBlob || S.converting) return;
  try {
    const out = await ffConvert(lastBlob, kind, lastLen);
    showResult(out, kind === 'mp4' ? 'mp4' : lastExt, lastLen, true); msg(kind === 'mp4' ? 'Converted to MP4.' : 'The length is fixed.', 'ok');
  } catch (e) { if (e && e.cancelled) msg('Cancelled.'); else msg('Failed: ' + (e && e.message || 'error') + '.', 'err'); }
}
$('#resMp4').addEventListener('click', () => resConvert('mp4'));
$('#resFix').addEventListener('click', () => resConvert('fix'));
$('#convCancel').addEventListener('click', () => { const c = S.converting; if (!c) return; c.cancel = true; try { if (c.ff) c.ff.terminate(); } catch (e) {} });
$('#autoMp4').checked = !!look.autoMp4; $('#autoMp4').addEventListener('change', e => { look.autoMp4 = e.target.checked; save(); });
$('#resSave').addEventListener('click', async () => {
  if (!lastBlob) return;
  if (!S.dl) { const a = document.createElement('a'); a.href = URL.createObjectURL(lastBlob); a.download = $('#resSave').dataset.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); msg('Saved.', 'ok'); return; }
  try { await S.dl.save({ filename: $('#resSave').dataset.name, data: lastBlob }); msg('Saved.', 'ok'); }
  catch (e) { if (e && e.code === 'declined') return; msg('Could not save (' + (e && e.code || 'error') + ').', 'err'); }
});
