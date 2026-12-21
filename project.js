// UtaViewer project files (.utav): a ZIP holding project.json, curves.bin and a media folder.
// This file only converts between a plain snapshot object and bytes. app.js builds and applies the snapshot.
(function (root) {
  const APP = 'UtaViewer', FORMAT = 'utav', EXT = '.utav', VERSION = 1;
  const MAX_MEDIA = 150 * 1024 * 1024;   // larger audio or video is left out of the file and reported back

  const zipLib = () => root.JSZip || (typeof require !== 'undefined' ? require('./vendor/jszip.min.js') : null);
  const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
  const EXT_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };
  const extOf = name => { const m = /\.([a-z0-9]{1,5})$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
  const num = v => typeof v === 'number' && isFinite(v);

  function dataUrlToBytes(u) {
    const i = u.indexOf(','), mime = u.slice(5, i).split(';')[0], bin = atob(u.slice(i + 1)), b = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) b[j] = bin.charCodeAt(j);
    return { mime, bytes: b };
  }
  function bytesToDataUrl(bytes, mime) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:' + mime + ';base64,' + btoa(s);
  }

  // 16-bit PCM WAV, used when the audio only exists as a decoded buffer (for example rendered vocals)
  function encodeWav(channels, sr) {
    const nc = channels.length, n = channels[0].length, buf = new ArrayBuffer(44 + n * nc * 2), dv = new DataView(buf);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * nc * 2, true); str(8, 'WAVEfmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, nc, true); dv.setUint32(24, sr, true);
    dv.setUint32(28, sr * nc * 2, true); dv.setUint16(32, nc * 2, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * nc * 2, true);
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) { const s = Math.max(-1, Math.min(1, channels[c][i])); dv.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
    return new Uint8Array(buf);
  }

  // projects: notes keep their pitch curves as Float32 arrays, which all go into one binary file
  function packFiles(files) {
    const curves = []; let off = 0;
    const out = files.map(f => ({
      name: f.name, fmt: f.fmt, variant: f.variant || '', offset: f.offset || 0,
      tm: f.tm ? { res: f.tm.res, tempos: f.tm.segs.map(s => ({ tick: s.tick, bpm: s.bpm })) } : null,
      tracks: f.tracks.map(t => ({
        name: t.name, on: !!t.on, color: t.color, alpha: t.alpha,
        notes: t.notes.map(n => {
          const o = {};
          for (const k in n) if (k !== 'curve') o[k] = n[k];
          if (n.curve && n.curve.v) { o.curve = { a: n.curve.a, step: n.curve.step, o: off, n: n.curve.v.length }; curves.push(n.curve.v); off += n.curve.v.length; }
          return o;
        })
      }))
    }));
    const all = new Float32Array(off); let p = 0;
    for (const v of curves) { all.set(v, p); p += v.length; }
    return { files: out, curves: all };
  }
  function unpackFiles(list, curves, makeTm) {
    if (!Array.isArray(list)) throw new Error('Project data is damaged.');
    return list.map(f => {
      if (!f || !Array.isArray(f.tracks) || !f.tm || !Array.isArray(f.tm.tempos)) throw new Error('Project data is damaged.');
      return {
        name: String(f.name || 'Project'), fmt: String(f.fmt || ''), variant: String(f.variant || ''), offset: num(f.offset) ? f.offset : 0,
        tm: makeTm(f.tm.tempos.map(t => ({ tick: t.tick, bpm: t.bpm })), f.tm.res || 480),
        tracks: f.tracks.map(t => ({
          name: String(t.name || 'Track'), on: t.on !== false, color: t.color, alpha: num(t.alpha) ? t.alpha : 100,
          notes: (Array.isArray(t.notes) ? t.notes : []).filter(n => n && num(n.t0) && num(n.t1) && num(n.pitch)).map(n => {
            const q = n.curve;
            if (q && num(q.o) && num(q.n) && q.o >= 0 && q.o + q.n <= curves.length) n.curve = { a: q.a, step: q.step, v: curves.subarray(q.o, q.o + q.n) };
            else n.curve = null;
            return n;
          })
        }))
      };
    });
  }

  // snap: { files, stems, shift, markers, ls, bg, fx, look, time, ci, appVersion }
  //   stems: [{ name, vol, on, off, bytes?: Uint8Array, wav?: { sampleRate, channels: Float32Array[] } }]
  //   ls:    [{ track, key, dataUrl }]     ports: [{ track, dataUrl }]
  //   bg:    { kind: 'image', name, dataUrl } | { kind: 'video', name, bytes, mime } | null
  async function pack(snap) {
    const Z = zipLib(); if (!Z) throw new Error('JSZip is missing.');
    const zip = new Z(), skipped = [];
    const pf = packFiles(snap.files), man = {
      app: APP, format: FORMAT, v: VERSION, saved: new Date().toISOString(), appVersion: snap.appVersion || '',
      files: pf.files, fx: snap.fx, look: snap.look, time: snap.time || 0, ci: snap.ci || 0, audio: null, ls: [], ports: [], bg: null
    };
    zip.file('curves.bin', new Uint8Array(pf.curves.buffer, pf.curves.byteOffset, pf.curves.byteLength), { compression: 'DEFLATE' });

    // audio files: each keeps its own file, volume and offset. A single file is also written as the older single audio entry
    man.stems = []; man.shift = num(snap.shift) ? snap.shift : 0;
    (snap.stems || []).forEach((a, i) => {
      let bytes = a.bytes, ext = extOf(a.name) || 'wav';
      if (!bytes && a.wav) { bytes = encodeWav(a.wav.channels, a.wav.sampleRate); ext = 'wav'; }
      if (bytes && bytes.length <= MAX_MEDIA) {
        const file = 'media/audio' + (i ? '-' + i : '') + '.' + ext;
        zip.file(file, bytes, { compression: 'STORE' });
        man.stems.push({ name: String(a.name), file, vol: num(a.vol) ? a.vol : 100, on: a.on !== false, off: num(a.off) ? a.off : 0 });
        if (!i && snap.stems.length === 1) man.audio = { name: a.name, file, shift: man.shift };
      } else skipped.push('audio');
    });
    man.markers = (snap.markers || []).filter(m => m && num(m.t)).map(m => ({ t: m.t, name: String(m.name || '').slice(0, 60) }));
    (snap.ls || []).forEach((l, i) => {
      const d = dataUrlToBytes(l.dataUrl), file = 'media/ls-' + i + '.' + (MIME_EXT[d.mime] || 'png');
      zip.file(file, d.bytes, { compression: 'STORE' }); man.ls.push({ track: l.track, key: l.key, file });
    });
    (snap.ports || []).forEach((l, i) => {
      const d = dataUrlToBytes(l.dataUrl), file = 'media/port-' + i + '.' + (MIME_EXT[d.mime] || 'png');
      zip.file(file, d.bytes, { compression: 'STORE' }); man.ports.push({ track: l.track, file });
    });
    const b = snap.bg;
    if (b) {
      if (b.kind === 'image') {
        const d = dataUrlToBytes(b.dataUrl), file = 'media/bg.' + (MIME_EXT[d.mime] || 'jpg');
        zip.file(file, d.bytes, { compression: 'STORE' }); man.bg = { kind: 'image', name: b.name, file };
      } else if (b.bytes && b.bytes.length <= MAX_MEDIA) {
        const file = 'media/bg.' + (MIME_EXT[b.mime] || extOf(b.name) || 'mp4');
        zip.file(file, b.bytes, { compression: 'STORE' }); man.bg = { kind: 'video', name: b.name, file };
      } else skipped.push('background video');
    }
    zip.file('project.json', JSON.stringify(man), { compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const data = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    return { data, skipped };
  }

  async function unpack(bytes, opts) {
    const Z = zipLib(), makeTm = (opts && opts.makeTm) || root.makeTempoMap;
    let zip; try { zip = await Z.loadAsync(bytes); } catch (e) { throw new Error('That is not a UtaViewer project.'); }
    const mf = zip.file('project.json'); if (!mf) throw new Error('That is not a UtaViewer project.');
    let man; try { man = JSON.parse(await mf.async('string')); } catch (e) { throw new Error('Project data is damaged.'); }
    if (!man || man.app !== APP || man.format !== FORMAT) throw new Error('That is not a UtaViewer project.');
    if (!num(man.v) || man.v > VERSION) throw new Error('This project was saved by a newer UtaViewer. Update the app and try again.');

    const cf = zip.file('curves.bin'), cb = cf ? await cf.async('arraybuffer') : new ArrayBuffer(0);
    const curves = new Float32Array(cb, 0, Math.floor(cb.byteLength / 4));
    const out = { files: unpackFiles(man.files, curves, makeTm), fx: man.fx || {}, look: man.look || {}, time: num(man.time) ? man.time : 0, ci: num(man.ci) ? man.ci : 0, audio: null, ls: [], ports: [], bg: null, saved: man.saved, appVersion: man.appVersion || '' };

    const read = async p => { const f = typeof p === 'string' && p.startsWith('media/') ? zip.file(p) : null; return f ? f.async('uint8array') : null; };
    if (man.audio) { const bytes = await read(man.audio.file); if (bytes) out.audio = { name: String(man.audio.name || 'Audio'), bytes, shift: num(man.audio.shift) ? man.audio.shift : 0 }; }
    out.shift = num(man.shift) ? man.shift : null; out.stems = []; out.markers = Array.isArray(man.markers) ? man.markers : [];
    for (const a of Array.isArray(man.stems) ? man.stems : []) {
      const bytes = await read(a.file); if (!bytes) continue;
      out.stems.push({ name: String(a.name || 'Audio'), bytes, vol: num(a.vol) ? Math.min(150, Math.max(0, a.vol)) : 100, on: a.on !== false, off: num(a.off) ? Math.max(0, a.off) : 0 });
    }
    for (const l of man.ls || []) {
      const bytes = await read(l.file); if (!bytes) continue;
      out.ls.push({ track: String(l.track), key: String(l.key), dataUrl: bytesToDataUrl(bytes, EXT_MIME[extOf(l.file)] || 'image/png') });
    }
    for (const l of man.ports || []) {
      const bytes = await read(l.file); if (!bytes) continue;
      out.ports.push({ track: String(l.track), dataUrl: bytesToDataUrl(bytes, EXT_MIME[extOf(l.file)] || 'image/png') });
    }
    if (man.bg) {
      const bytes = await read(man.bg.file);
      if (bytes) out.bg = { kind: man.bg.kind === 'video' ? 'video' : 'image', name: String(man.bg.name || 'Background'), mime: EXT_MIME[extOf(man.bg.file)] || '', bytes, dataUrl: man.bg.kind === 'video' ? null : bytesToDataUrl(bytes, EXT_MIME[extOf(man.bg.file)] || 'image/jpeg') };
    }
    return out;
  }

  root.UVProject = { EXT, VERSION, pack, unpack, encodeWav };
  if (typeof module !== 'undefined') module.exports = root.UVProject;
})(typeof window !== 'undefined' ? window : globalThis);
