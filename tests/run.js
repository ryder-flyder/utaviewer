// Smoke test. Run from the repository root: node tests/run.js
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
});
function ust() {
  let s = '[#SETTING]\nTempo=120\nTracks=1\nProjectName=sample\nFlags=\n';
  [['あ', 480], ['い', 480], ['う', 960], ['R', 480], ['え', 480], ['お', 960]].forEach(([l, n], i) => { s += `[#${String(i).padStart(4, '0')}]\nLength=${n}\nLyric=${l}\nNoteNum=${60 + (i % 4) * 2}\n`; });
  return Buffer.from(s + '[#TRACKEND]\n', 'utf8');
}
function ustx() {
  const notes = [['la', 0, 480, 64], ['li', 480, 480, 67], ['lu', 960, 960, 62]].map(([l, p, d, t]) => `      - {position: ${p}, duration: ${d}, tone: ${t}, lyric: ${l}}`).join('\n');
  return Buffer.from(`name: sample\ntempos:\n- {position: 0, bpm: 120}\ntrack_name: Track1\nvoice_parts:\n- name: Part\n  position: 0\n  notes:\n${notes}\n`.replace('track_name: Track1\nvoice_parts', 'tracks:\n- {track_name: Track1}\nvoice_parts'), 'utf8');
}

// small generated inputs: a three-track MIDI file and two sine-wave WAV files
function midi() {
  const vlq = n => { const b = [n & 127]; n >>= 7; while (n) { b.push((n & 127) | 128); n >>= 7; } return b.reverse(); };
  const trk = (name, notes, tempo) => {
    let d = []; if (tempo) d.push(0, 0xff, 0x51, 3, 7, 0xa1, 0x20);
    d.push(0, 0xff, 3, name.length, ...Buffer.from(name)); let t = 0;
    for (const [p, st, l] of notes) { d.push(...vlq(st - t), 0x90, p, 90, ...vlq(l), 0x80, p, 0); t = st + l; }
    d.push(0, 0xff, 0x2f, 0);
    return Buffer.concat([Buffer.from('MTrk'), Buffer.from([d.length >>> 24, d.length >>> 16 & 255, d.length >>> 8 & 255, d.length & 255]), Buffer.from(d)]);
  };
  const tr = [trk('Conductor', [], true), trk('Alpha', [[60, 0, 480], [64, 480, 480]]), trk('Beta', [[55, 0, 960]]), trk('Gamma', [[72, 240, 240]])];
  return Buffer.concat([Buffer.from('MThd'), Buffer.from([0, 0, 0, 6, 0, 1, 0, tr.length, 1, 0xe0]), ...tr]);
}
function wav(freq, amp) {
  const n = 44100 * 2, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(amp * 32767 * Math.sin(2 * Math.PI * freq * i / 44100)), 44 + i * 2);
  return b;
}
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const base = `http://localhost:${srv.address().port}/index.html?test`;
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(base); await p.waitForTimeout(500);
  ok(errs.length === 0, 'page loads without errors');
  await p.evaluate(() => __uv.setMode('advanced'));

  await p.setInputFiles('#fileProj', { name: 'sample.ust', mimeType: 'text/plain', buffer: ust() }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => __uv.S.files.length) === 1, '.ust sample loads');
  await p.setInputFiles('#fileProj', { name: 'sample.ustx', mimeType: 'text/plain', buffer: ustx() }); await p.waitForTimeout(600);
  ok(await p.evaluate(() => __uv.S.files.length) >= 1, '.ustx sample loads');

  await p.click('#btnExport'); await p.waitForTimeout(200);
  const before = await p.evaluate(() => JSON.stringify([__uv.look.size, __uv.look.fps]));
  await p.selectOption('#expPreset', 'tt'); await p.waitForTimeout(600);
  const after = await p.evaluate(() => JSON.stringify([__uv.look.size, __uv.look.fps]));
  ok(before !== after, 'preset changes size and frame rate'); await p.keyboard.press('Escape');
  await p.click('#btnUndo'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => JSON.stringify([__uv.look.size, __uv.look.fps])) === before, 'undo restores the settings');
  await p.click('#btnRedo'); await p.waitForTimeout(400);
  ok(await p.evaluate(() => JSON.stringify([__uv.look.size, __uv.look.fps])) === after, 'redo applies them again');


  // 2.0: tracks, markers, audio mixing, project round trip
  await p.setInputFiles('#fileProj', { name: 'multi.mid', mimeType: 'audio/midi', buffer: midi() }); await p.waitForTimeout(700);
  const names = () => p.evaluate(() => __uv.S.files[0].tracks.map(t => t.name).join(','));
  ok(await names() === 'Alpha,Beta,Gamma', 'MIDI tracks load');
  await p.evaluate(() => { const f = __uv.S.files[0]; __uv.look.tc[f.name + '|Alpha'] = '#123456'; __uv.look.lyrTrack = '0:0'; __uv.renameTrack(f, f.tracks[0], 'Lead'); });
  ok(await p.evaluate(() => { const f = __uv.S.files[0]; return __uv.look.tc[f.name + '|Lead'] === '#123456' && !(f.name + '|Alpha' in __uv.look.tc); }), 'rename moves the track color');
  await p.evaluate(() => __uv.moveTrack(__uv.S.files[0], 0, 2));
  ok(await names() === 'Beta,Gamma,Lead' && await p.evaluate(() => __uv.look.lyrTrack) === '0:2', 'reorder keeps the lyric track');
  await p.evaluate(() => { __uv.histCheck(); __uv.addMarker(1, 'A'); __uv.histCheck(); });
  ok(await p.evaluate(() => __uv.S.markers.length) === 1, 'marker added');
  await p.click('#btnUndo'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => __uv.S.markers.length) === 0, 'undo removes the marker');
  await p.click('#btnRedo'); await p.waitForTimeout(300);
  await p.setInputFiles('#fileProj', { name: 'a.wav', mimeType: 'audio/wav', buffer: wav(440, 0.5) }); await p.waitForTimeout(900);
  await p.setInputFiles('#fileProj', { name: 'b.wav', mimeType: 'audio/wav', buffer: wav(660, 0.25) }); await p.waitForTimeout(900);
  const peak = () => p.evaluate(() => { const d = __uv.S.buf.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i += 7) m = Math.max(m, Math.abs(d[i])); return m; });
  const both = await peak();
  ok(await p.evaluate(() => __uv.S.stems.length) === 2 && both > 0.6, 'two audio files are mixed');
  await p.evaluate(() => { __uv.S.stems[1].vol = 0; __uv.rebuildMix(); }); await p.waitForTimeout(200);
  ok(Math.abs(await peak() - 0.5) < 0.02, 'a stem at volume 0 is silent in the mix');
  await p.evaluate(() => { __uv.S.stems[1].vol = 100; __uv.rebuildMix(); }); await p.waitForTimeout(200);
  const snap0 = await p.evaluate(() => JSON.stringify([__uv.S.stems.map(s => [s.vol, s.on, s.off]), __uv.S.files[0].tracks.map(t => t.name), __uv.S.markers]));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#btnSave')]);
  const saved = path.join(out, 'roundtrip.utav'); await dl.saveAs(saved);
  const p2 = await b.newPage({ viewport: { width: 1440, height: 900 } }); p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(base); await p2.waitForTimeout(500); await p2.evaluate(() => __uv.setMode('advanced'));
  await p2.setInputFiles('#fileProj', saved); await p2.waitForTimeout(1500);
  const snap1 = await p2.evaluate(() => JSON.stringify([__uv.S.stems.map(s => [s.vol, s.on, s.off]), __uv.S.files[0].tracks.map(t => t.name), __uv.S.markers]));
  ok(snap0 === snap1, 'project file keeps audio files, track names and markers');
  await p2.close(); fs.unlinkSync(saved);

  // preview zoom: wheel zooms, Z cycles, 0 fits, panning stays inside the frame
  const sb = await (await p.$('#screen')).boundingBox();
  await p.mouse.move(sb.x + sb.width / 2 + 80, sb.y + sb.height / 2); await p.mouse.wheel(0, -500);
  ok(await p.evaluate(() => vz.z) > 1.5, 'mouse wheel zooms the preview');
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('0'); ok(await p.evaluate(() => vz.z === 1 && document.querySelector('#cv').style.transform === ''), '0 fits the preview');
  await p.keyboard.press('z'); await p.keyboard.press('z'); ok(await p.evaluate(() => vz.z) === 4, 'Z steps through 200% and 400%');
  await p.mouse.move(sb.x + 50, sb.y + 50); await p.mouse.down(); await p.mouse.move(sb.x + 3000, sb.y + 3000, { steps: 4 }); await p.mouse.up();
  ok(await p.evaluate(() => { const r = document.querySelector('#cv').getBoundingClientRect(), s = document.querySelector('#screen').getBoundingClientRect(); return r.left <= s.right - 20 && r.right >= s.left + 20 && r.top <= s.bottom - 20 && r.bottom >= s.top + 20; }), 'panning keeps the picture in view');
  await p.click('#vzRead'); ok(await p.evaluate(() => vz.z) === 1, 'Fit button resets the zoom');

  // Simple and Advanced workspaces
  {
    const p3 = await b.newPage({ viewport: { width: 1440, height: 900 } }); p3.on('pageerror', e => errs.push(e.message));
    await p3.goto(base); await p3.waitForTimeout(500);
    const vis = sel => p3.evaluate(s => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
    ok(await p3.evaluate(() => document.body.classList.contains('simple')), 'first start is Simple');
    ok(await vis('.start') && !(await vis('#railL')) && !(await vis('.tl')) && !(await vis('#size')), 'Simple: drop area shown, side panels, timeline and size hidden');
    fs.writeFileSync(path.join(out, 'mode.ustx'), ustx()); await p3.setInputFiles('#fileProj', path.join(out, 'mode.ustx')); await p3.waitForTimeout(1500);
    ok(!(await vis('.start')) && await vis('#cv') && !(await vis('#railR')), 'Simple: preview only after a project loads');
    await p3.click('#btnExport'); await p3.waitForTimeout(200);
    ok(await vis('#expPreset') && await vis('#rec') && !(await vis('#size')), 'Simple: export dialog shows the preset and Render only');
    await p3.keyboard.press('Escape');
    ok(!(await vis('#btnSave')), 'Simple: Save hidden');
    await p3.click('#modeSeg [data-m=advanced]'); await p3.waitForTimeout(300);
    await p3.click('#btnExport'); await p3.waitForTimeout(200); ok(await vis('#size'), 'Advanced: export size shown'); await p3.keyboard.press('Escape');
    ok(await vis('#railL') && await vis('.tl') && await vis('#fxPane') && await vis('#btnSave'), 'Advanced: every panel shown');
    await p3.click('#tgL'); ok(!(await vis('#railL')) && await vis('#railR'), 'panel button hides the media panel');
    await p3.click('#tgT'); ok(!(await vis('.tl')), 'panel button hides the timeline');
    await p3.click('#tgR'); ok(!(await vis('#railR')) && await vis('#cv'), 'panel button hides the inspector');
    await p3.reload(); await p3.waitForTimeout(800);
    ok(await p3.evaluate(() => !document.body.classList.contains('simple') && document.body.classList.contains('nol') && document.body.classList.contains('nor')), 'mode and panels persist after reload');
    await p3.close();
  }

  const langs = fs.readdirSync(path.join(root, 'lang')).filter(f => f.endsWith('.json') && f !== 'en.json');
  const en = JSON.parse(fs.readFileSync(path.join(root, 'lang/en.json'), 'utf8'));
  for (const f of langs) {
    const code = f.replace('.json', ''), d = JSON.parse(fs.readFileSync(path.join(root, 'lang', f), 'utf8'));
    const missing = Object.keys(en).filter(k => !(k in d));
    const ph = Object.keys(en).filter(k => (k.match(/\{\w+\}/g) || []).sort().join() !== ((d[k] || '').match(/\{\w+\}/g) || []).sort().join());
    ok(!missing.length && !ph.length, `${code}: ${Object.keys(d).length} strings, ${missing.length} missing, ${ph.length} placeholder mismatches`);
    await p.evaluate(c => UVI18n.set(c), code); await p.waitForTimeout(300);
    ok(await p.evaluate(() => document.documentElement.lang) === code, `${code}: loads and sets the page language`);
  }
  await p.evaluate(() => UVI18n.set('en'));

  await p.evaluate(() => { const S = __uv.S; S.time = 0; });
  for (const t of [0.5, 1.5, 3]) {
    await p.evaluate(t => { __uv.seek(t); __uv.draw(); }, t); await p.waitForTimeout(150);
    await p.locator('#cv, canvas').first().screenshot({ path: path.join(out, `frame-${t}.png`) }).catch(() => {});
  }
  ok(fs.readdirSync(out).filter(f => f.endsWith('.png')).length >= 1, 'frames saved to tests/out');
  ok(errs.length === 0, 'no errors during the run' + (errs.length ? ': ' + errs[0] : ''));
  await b.close(); srv.close();
  process.exit(fails ? 1 : 0);
})();
