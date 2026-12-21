// Start-up: builds the interface once every module has loaded.
'use strict';

$('#ver').textContent = 'v' + VERSION;
updateP(); setSize(); buildFx(); buildLsCtl(); buildEditor(); buildColorUI(); buildPresets(); syncShade(); recalc(); renderProjects(); setPlayIcon(); syncColorInputs(); syncVisInputs(); syncBgMode(); renderQueue(); $('#autoStyle').checked = !!look.auto;
try { const p = window.claude && window.claude.use ? window.claude.use('downloads') : null; if (p) p.then(d => { S.dl = d; }).catch(() => {}); } catch (e) {}
requestAnimationFrame(loop);
initA11y();

if (document.fonts) document.fonts.load('600 16px Montserrat').then(() => { S.wake = performance.now(); S.qDirty = true; }).catch(() => {});
if (/[?&]test\b/.test(location.search)) window.__uv = { TIPS, STATIC_TIPS, S, get fx() { return fx; }, get look() { return look; }, moveTrack, setMode, setPanel, renameTrack, addMarker, snapState, restoreState, histCheck, rebuildMix, cleanMarkers, applyFx, snapBeat, ACTIONS, ffEngine, vowelOf, PRESETS, allTracks, trackLine, applyPreset, buildPresets, seek, draw, parseTracks: null };
