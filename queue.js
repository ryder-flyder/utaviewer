// Loop region, video background modes, second lyric line and the render queue.
'use strict';

// loop region, background modes, second lyric line, render queue
// loop
function syncLoopUI() {
  const l = S.loop, ok = l.a != null && l.b != null && l.b > l.a;
  $('#loopBtn').setAttribute('aria-pressed', String(ok && l.on));
  const band = $('#loopBand'); band.hidden = !ok;
  if (ok) { band.style.left = l.a * tlPps + 'px'; band.style.width = (l.b - l.a) * tlPps + 'px'; band.style.opacity = l.on ? 0.22 : 0.08; }
}
function loopPoint(which) {
  const t = S.time, l = S.loop;
  if (which === 'a') { l.a = t; if (l.b == null || l.b <= t + 0.2) l.b = Math.min(S.duration, t + 4); }
  else { l.b = t; if (l.a == null || l.a >= t - 0.2) l.a = Math.max(0, t - 4); }
  l.on = true; syncLoopUI(); msg('Loop ' + fmt(l.a) + ' to ' + fmt(l.b) + '.');
}
function toggleLoop() {
  const l = S.loop;
  if (l.a == null) { msg('Shift-drag the timeline, or press [ and ].'); return; }
  l.on = !l.on; syncLoopUI();
}
function clearLoop() { S.loop.a = S.loop.b = null; S.loop.on = false; syncLoopUI(); }
$('#loopBtn').addEventListener('click', toggleLoop);
let loopDrag = null;
tlBody.addEventListener('pointerdown', e => {
  if (!e.shiftKey) return;
  const r = tlBody.getBoundingClientRect(); loopDrag = (e.clientX - r.left) / tlPps; e.stopImmediatePropagation(); tlBody.setPointerCapture(e.pointerId);
}, true);
tlBody.addEventListener('pointermove', e => {
  if (loopDrag == null) return;
  const r = tlBody.getBoundingClientRect(), t = clamp((e.clientX - r.left) / tlPps, 0, S.duration);
  S.loop.a = Math.min(loopDrag, t); S.loop.b = Math.max(loopDrag, t); S.loop.on = false; syncLoopUI();
}, true);
tlBody.addEventListener('pointerup', () => { if (loopDrag == null) return; loopDrag = null; if (S.loop.b - S.loop.a > 0.2) { S.loop.on = true; syncLoopUI(); } else clearLoop(); }, true);

// video background: normal, transparent or green screen
function syncBgMode() {
  syncMethod();
  $('#bgMode').value = look.bgMode; cv.classList.toggle('alpha', look.bgMode === 'alpha');
}
$('#bgMode').addEventListener('change', e => { look.bgMode = e.target.value; save(); syncBgMode(); });

// second lyric line
$('#lyr2').addEventListener('change', e => { fx.lyr2 = e.target.value; $('#lyrText2').hidden = fx.lyr2 !== 'typed'; save(); });
$('#lyrText2').addEventListener('input', e => { look.lyricText2 = e.target.value; save(); refreshLines(); });

// render queue: several songs, one after another, each saved as it finishes
const AUDIO_EXT = ['wav', 'mp3', 'ogg', 'flac', 'm4a', 'aac', 'opus'];
const baseName = n => n.replace(/\.[^.]+$/, '');
function addToQueue(list) {
  let added = 0;
  for (const f of Array.from(list)) {
    const ext = f.name.split('.').pop().toLowerCase(), base = baseName(f.name), isAudio = !PROJ_EXT.includes(ext) && (AUDIO_EXT.includes(ext) || f.type.startsWith('audio/'));
    let it = S.queue.find(q => q.base === base);
    if (!it) { it = { base, proj: null, audio: null, state: '' }; S.queue.push(it); }
    if (isAudio) it.audio = f; else { it.proj = f; added++; }
  }
  const orphans = S.queue.filter(q => !q.proj); S.queue = S.queue.filter(q => q.proj);
  renderQueue();
  if (orphans.length) msg('Skipped audio with no project: ' + orphans.map(o => o.audio.name).join(', '), 'err');
}
function renderQueue() {
  const box = $('#queueList'); box.replaceChildren();
  if (!S.queue.length) box.append(h('div', { class: 'empty' }, 'Nothing queued.'));
  for (const q of S.queue) {
    box.append(h('div', { class: 'qrow' }, h('span', { class: 'tn', title: q.proj.name }, q.proj.name), h('span', { class: 'st' }, q.audio ? '+ audio' : 'no audio'),
      h('span', { class: 'st ' + (q.state === 'done' ? 'ok' : q.state === 'error' ? 'err' : '') }, q.state === 'done' ? 'saved' : q.state === 'error' ? 'failed' : q.state === 'working' ? 'rendering' : ''),
      h('button', { class: 'btn small', type: 'button', disabled: !!S.qrun, onclick: () => { S.queue = S.queue.filter(x => x !== q); renderQueue(); } }, 'Remove')));
  }
  $('#qRun').disabled = !!S.qrun || !S.queue.length; $('#qAdd').disabled = !!S.qrun; $('#qClear').disabled = !!S.qrun;
}
async function runQueue() {
  if (S.exporting || S.qrun || !S.queue.length) return;
  S.qrun = true; S.qstop = false; S.queue.forEach(q => { q.state = ''; });
  const auto0 = look.auto, cap0 = look.caption; look.auto = false;
  let ok = 0;
  for (let i = 0; i < S.queue.length && !S.qstop; i++) {
    const q = S.queue[i]; q.state = 'working'; renderQueue();
    $('#qState').textContent = 'Rendering ' + (i + 1) + ' of ' + S.queue.length + ': ' + q.proj.name;
    try {
      pause(); S.files = []; S.ci = 0; clearAudio(); S.shift = 0; S.time = 0; S.markers = [];
      const pr = await parseProjectFile(q.proj, fx.bend); addProject(pr, q.proj.name);
      if (q.audio) await loadAudio(q.audio); else if (pr.vocals) await loadVocals(pr.vocals);
      look.caption = $('#qCaption').checked ? q.base : cap0;
      recalc(); renderProjects(); renderAudio();
      const res = await startExport({ whole: true });
      if (!res) { q.state = ''; break; }
      await saveBlobAs(res.blob, q.base + '-utaviewer.' + res.ext); q.state = 'done'; ok++;
    } catch (e) { q.state = 'error'; if (e && e.code === 'declined') { S.qstop = true; } }
  }
  look.auto = auto0; look.caption = cap0; S.qrun = false;
  $('#qState').textContent = S.qstop ? 'Stopped at ' + ok + ' of ' + S.queue.length + '.' : 'Done: ' + ok + ' of ' + S.queue.length + ' saved.';
  renderQueue(); msg('Queue finished.', ok === S.queue.length ? 'ok' : 'err');
}
$('#qAdd').addEventListener('click', () => $('#fileQueue').click());
$('#fileQueue').addEventListener('change', e => { addToQueue(e.target.files); e.target.value = ''; });
$('#qRun').addEventListener('click', runQueue);
$('#qClear').addEventListener('click', () => { S.queue = []; $('#qState').textContent = ''; renderQueue(); });
