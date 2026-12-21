// Export presets, the size estimate and lyric export (.lrc, .srt).
'use strict';

// export presets and the size / memory estimate
const EXP_PRESETS = {
  yt: { size: '1920x1080', fps: '60', mbps: '16', bg: 'normal' },
  yt4k: { size: '3840x2160', fps: '30', mbps: '16', bg: 'normal' },
  tt: { size: '1080x1920', fps: '60', mbps: '16', bg: 'normal' },
  ig: { size: '1080x1350', fps: '30', mbps: '8', bg: 'normal' },
  sq: { size: '1080x1080', fps: '30', mbps: '8', bg: 'normal' },
  alpha: { size: '1920x1080', fps: '30', bg: 'alpha' },
  green: { size: '1920x1080', fps: '60', mbps: '16', bg: 'green' }
};
function syncPreset() {
  let hit = 'custom';
  for (const k in EXP_PRESETS) { const p = EXP_PRESETS[k]; if (p.size === look.size && p.fps === String(look.fps) && p.bg === look.bgMode && (!p.mbps || p.mbps === String(look.mbps))) { hit = k; break; } }
  $('#expPreset').value = hit; updateEst();
}
$('#expPreset').addEventListener('change', e => {
  const p = EXP_PRESETS[e.target.value]; if (!p) return;
  const [w, h] = parseSize(p.size); look.fps = p.fps; if (p.mbps) look.mbps = p.mbps; look.bgMode = p.bg; if (p.bg === 'alpha') look.method = 'exact';
  $('#fps').value = look.fps; $('#mbps').value = look.mbps; syncBgMode(); setVideoSize(w, h);
});
for (const id of ['#fps', '#mbps', '#bgMode', '#method', '#alphaCodec']) $(id).addEventListener('change', syncPreset);
const _syncSize = syncSize; syncSize = function () { _syncSize(); syncPreset(); };
function updateEst() {
  const el = $('#estInfo'); if (!el) return;
  const r = exportRange(false); if (r.err) { el.textContent = ''; return; }
  const [w, h] = parseSize(look.size), fps = parseInt(look.fps, 10) || 30, dur = r.to - r.from, frames = Math.round(dur * fps);
  const al = look.bgMode === 'alpha', exact = al || (look.method !== 'live' && exactSupported());
  let mb, peak; const warn = [];
  if (al && exact) { mb = dur * (look.alphaCodec === 'qtrle' ? 12 : 40) * (w * h) / (1920 * 1080) * (fps / 30); peak = mb * 2; }
  else { mb = (parseFloat(look.mbps) || 8) * dur / 8; peak = exact ? mb * 1.5 : mb; }
  if (peak > 1800) warn.push('This may run out of memory' + (al ? '. Use a shorter range, a smaller size, or Live recording.' : '. Use a shorter range or lower quality.'));
  if (w * h * fps > 3840 * 2160 * 30) warn.push('This size and frame rate may not be supported by your encoder. If it fails, try 30 fps or a smaller size.');
  const sz = mb >= 1000 ? (mb / 1000).toFixed(1) + ' GB' : Math.max(1, Math.round(mb)) + ' MB';
  el.textContent = fmt(dur) + ', ' + frames.toLocaleString() + ' frames, about ' + sz + '.' + (warn.length ? ' ' + warn.join(' ') : '');
  el.classList.toggle('warn', warn.length > 0);
}
const _syncRange = syncRange; syncRange = function () { _syncRange(); updateEst(); };
syncPreset();

// lyric export (.lrc and .srt) from the lines the lyric box shows
function lyricRows() {
  if (S.linesDirty) refreshLines();
  const r = exportRange(false), from = r.err ? 0 : r.from, to = r.err ? S.duration : r.to, out = [];
  S.lines.forEach((L, i) => {
    if (L.t1 < from || L.t0 > to) return;
    let text = L.tokens.map((tk, k) => tk.text + (k < L.tokens.length - 1 && (L.join === ' ' || tk.gap) ? ' ' : '')).join('').trim(); if (!text) return;
    let second = '';
    if (fx.lyr2 === 'romaji') second = UVLyrics.romajiTokens(L).map((x, k, a) => x.text + (k < a.length - 1 && x.sp ? ' ' : '')).join('').trim();
    else if (fx.lyr2 === 'typed') second = S.lines2[i] || '';
    out.push({ t0: Math.max(0, L.t0 - from), t1: Math.max(0, Math.min(L.t1, to) - from), text, second });
  });
  return out;
}
const pad2 = n => String(n).padStart(2, '0');
function lrcTime(t) { const c = Math.round(t * 100); return '[' + pad2(Math.floor(c / 6000)) + ':' + pad2(Math.floor(c / 100) % 60) + '.' + pad2(c % 100) + ']'; }
function srtTime(t) { const ms = Math.round(t * 1000); return pad2(Math.floor(ms / 3600000)) + ':' + pad2(Math.floor(ms / 60000) % 60) + ':' + pad2(Math.floor(ms / 1000) % 60) + ',' + String(ms % 1000).padStart(3, '0'); }
async function saveLyrics(kind) {
  const rows = lyricRows(); if (!rows.length) { msg('No lyrics to save. Check the lyric box source.', 'err'); return; }
  let body;
  if (kind === 'lrc') body = rows.map(r => lrcTime(r.t0) + r.text + (r.second ? '\n' + lrcTime(r.t0) + r.second : '')).join('\n') + '\n';
  else body = rows.map((r, i) => (i + 1) + '\n' + srtTime(r.t0) + ' --> ' + srtTime(Math.max(r.t1, r.t0 + 0.5)) + '\n' + r.text + (r.second ? '\n' + r.second : '')).join('\n\n') + '\n';
  try { await saveBlobAs(new Blob([body], { type: 'text/plain;charset=utf-8' }), projName() + '.' + kind); msg('Saved ' + rows.length + ' lines as .' + kind + '.', 'ok'); }
  catch (e) { if (!(e && e.code === 'declined')) msg('Could not save the lyrics.', 'err'); }
}
$('#lyrLrc').addEventListener('click', () => saveLyrics('lrc'));
$('#lyrSrt').addEventListener('click', () => saveLyrics('srt'));
