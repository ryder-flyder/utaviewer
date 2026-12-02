(() => {
'use strict';
const VERSION = '1.7.0';
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    const v = props[k];
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) e.append(c);
  return e;
}

// colour helpers
const hex2rgb = x => { x = x.replace('#', ''); if (x.length === 3) x = [...x].map(c => c + c).join(''); const n = parseInt(x, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const mixc = (a, b, t) => { const A = hex2rgb(a), B = hex2rgb(b); return A.map((v, i) => Math.round(v + (B[i] - v) * t)); };
const css = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const lum = x => { const c = hex2rgb(x); return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; };

// themes
// editor styles are based on each program's piano roll
const SHOW = { glow: 14, sparks: true, round: 20, noteH: 78, outline: 0, pitchMode: 'reveal', pitchW: 3 };
const PRESETS = {
  'Default': { g: 'Yours', bg1: '#0a0c1a', bg2: '#151a33', grid: '#9aa6ff', rowW: '#000000', rowWA: 0, rowB: '#9aa6ff', rowBA: 0.06, keyW: '#cfd3ec', keyB: '#171a2e', fg: '#e8ebff', play: '#ffffff', hi: '#ffffff', act: '#ffffff', pitch: '', edge: '', palette: ['#7c8cff', '#ff7aa8', '#5ee0c1', '#ffc65c', '#b58cff', '#6fd0ff'], fx: {} },
  'VOCALOID 4': { g: 'Editors', bg1: '#c9c9c9', bg2: '#c2c2c2', grid: '#555555', rowW: '#d3d3d3', rowWA: 1, rowB: '#b6b6b6', rowBA: 1, keyW: '#f4f4f4', keyB: '#1b1b1b', fg: '#1a1a1a', play: '#1fc4dd', hi: '#f6ffd2', act: '#0b7480', pitch: '#e8641e', edge: '#788f14', palette: ['#b9d63a', '#3fd0d6', '#f0a53a', '#e86a8a', '#8aa0ff', '#7ad06a'], fx: { glow: 0, sparks: false, round: 0, noteH: 86, outline: 1.5, pitchMode: 'always', pitchW: 1.6, dim: 30 } },
  'VOCALOID 6': { g: 'Editors', bg1: '#18181b', bg2: '#141416', grid: '#74748a', rowW: '#202024', rowWA: 1, rowB: '#101012', rowBA: 1, keyW: '#e8e8ec', keyB: '#0d0d0f', fg: '#f2f2f6', play: '#ffffff', hi: '#ffd9e6', act: '#ffb0c9', pitch: '#e0a850', edge: '#ea6b92', palette: ['#c2305e', '#3a8fd6', '#e0a850', '#58b86a', '#a56bd8', '#d65a3a'], fx: { glow: 0, sparks: false, round: 3, noteH: 86, outline: 1.5, pitchMode: 'always', pitchW: 1.6, dim: 35 } },
  'Synthesizer V': { g: 'Editors', bg1: '#2a2b2e', bg2: '#252629', grid: '#8a8c94', rowW: '#2e2f33', rowWA: 1, rowB: '#232427', rowBA: 1, keyW: '#c8c8cc', keyB: '#26272a', fg: '#ececf0', play: '#ececf0', hi: '#e8ffc4', act: '#ffffff', pitch: '#ececf0', edge: '', palette: ['#79b52f', '#d24e4e', '#4aa3d8', '#e0a93a', '#a77be0', '#3fc0a8'], fx: { glow: 0, sparks: false, round: 12, noteH: 88, outline: 0, pitchMode: 'always', pitchW: 1.5, dim: 35 } },
  'CeVIO AI': { g: 'Editors', bg1: '#2b2b2b', bg2: '#262626', grid: '#101010', rowW: '#4e4e4e', rowWA: 1, rowB: '#4e4e4e', rowBA: 1, rows: ['#6f93cf', '#4e4e4e', '#7ba37a', '#4e4e4e', '#b1a85f', '#b88b5d', '#4e4e4e', '#c88583', '#4e4e4e', '#8266a8', '#4e4e4e', '#5b67ab'], rowTintA: 1, keyW: '#ffffff', keyB: '#2a2a2a', fg: '#f4f4f4', play: '#ffffff', hi: '#fffbd0', act: '#ffffff', pitch: '#ff6a2a', edge: '#b3a817', palette: ['#f2e432', '#ff8f4a', '#7fd6ff', '#9ee07a', '#e68fd0', '#c9b6ff'], fx: { glow: 0, sparks: false, round: 0, noteH: 96, outline: 1, pitchMode: 'always', pitchW: 2, dim: 30 } },
  'VoiSona': { g: 'Editors', bg1: '#0d0e13', bg2: '#0b0c10', grid: '#c8c8d4', rowW: '#000000', rowWA: 0, rowB: '#000000', rowBA: 0.35, rows: ['#c98a8a', '#14151b', '#6fa06f', '#14151b', '#5a8fb0', '#9a7ac0', '#14151b', '#b06a8a', '#14151b', '#7a6ac0', '#14151b', '#6a9a9a'], rowTintA: 0.34, keyW: '#fafafa', keyB: '#101114', fg: '#f2f2f6', play: '#f7931e', hi: '#fff0d0', act: '#ffffff', pitch: '#ffe0a8', edge: '', palette: ['#ff9a1f', '#4ad0c0', '#7aa2ff', '#ff7aa8', '#b69cff', '#9be07a'], fx: { glow: 0, sparks: false, round: 6, noteH: 94, outline: 0, pitchMode: 'always', pitchW: 1.8, dim: 35 } },
  'OpenUtau': { g: 'Editors', bg1: '#ffffff', bg2: '#f7f7f9', grid: '#8d8d9a', rowW: '#fbfbfc', rowWA: 1, rowB: '#ececf0', rowBA: 1, keyW: '#ffffff', keyB: '#ff4f8b', fg: '#2a2a33', play: '#6c6c7a', hi: '#d6ecff', act: '#0f5fa8', pitch: '#ff3d7f', edge: '', palette: ['#4da3e8', '#ff6aa0', '#5cc48a', '#f2a93b', '#9b7be0', '#35b9c9'], fx: { glow: 0, sparks: false, round: 6, noteH: 88, outline: 0, pitchMode: 'always', pitchW: 1.6, dim: 25 } },
};
const FMT_STYLE = { USTX: 'OpenUtau', UST: 'OpenUtau', SVP: 'Synthesizer V', VSQ: 'VOCALOID 4', VSQX: 'VOCALOID 4', VPR: 'VOCALOID 6', VPRX: 'VOCALOID 6', CCS: 'CeVIO AI', TSSLN: 'VoiSona', MIDI: 'Default', NEUTRINO: 'Default', MusicXML: 'Default' };
// colour helpers: themes are built in HSL so the light versions stay vivid instead of turning muddy
const toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const hslOf = x => {
  const [r, g, b] = hex2rgb(x).map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, sat = 0;
  if (mx !== mn) { const d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  return [h, sat, l];
};
const hsl2hex = (h, sat, l) => {
  h = ((h % 360) + 360) % 360; sat = clamp(sat, 0, 1); l = clamp(l, 0, 1); const k = sat * Math.min(l, 1 - l), f = n => { const t = (n + h / 30) % 12; return l - k * Math.max(-1, Math.min(t - 3, 9 - t, 1)); };
  return toHex([f(0), f(8), f(4)].map(v => Math.round(v * 255)));
};
// a color made readable on a light page: saturated, mid lightness (yellows need to go a little darker to hold their shape)
const forLight = x => { const [h, sat, l] = hslOf(x); return hsl2hex(h, Math.max(sat, 0.6), clamp(l, 0.4, h > 38 && h < 75 ? 0.5 : h >= 75 && h < 170 ? 0.44 : 0.57)); };
const forLightMix = (x, l, sat) => { const [h, s0] = hslOf(x); return hsl2hex(h, sat == null ? Math.max(s0, 0.6) : sat, l < 0.5 && h > 20 && h < 75 ? l + 0.08 : l); };
// every theme palette has the same roles in the same order: main, partner, accent, light tint, deep shade, white (or dark ink on light themes)
const darkPalette = (c, partner, accent) => [c, partner, accent, toHex(mixc(c, '#ffffff', 0.6)), toHex(mixc(c, '#000000', 0.35)), '#ffffff'];
const lightPalette = (c, partner, accent) => [forLight(c), forLight(partner), forLight(accent), forLightMix(c, 0.76), forLightMix(c, 0.3), '#24242c'];
const lightBase = (c, shadeP) => {
  const [h, sat] = hslOf(c), main = forLight(c);
  return { bg1: hsl2hex(h, 0.5, 0.985), bg2: hsl2hex(h, 0.4, 0.95), grid: hsl2hex(h, 0.1, 0.58), rowW: '#000000', rowWA: 0, rowB: '#000000', rowBA: 0.035, keyW: '#ffffff', keyB: hsl2hex(h, 0.25, 0.22), fg: hsl2hex(h, 0.3, 0.14), play: forLightMix(c, 0.38), hi: forLightMix(c, 0.4), act: forLightMix(c, 0.34), palette: shadeP };
};
const CHARS = [
  // name, main color, background top, background bottom, partner color, accent (a third color that sits well with the other two)
  ['Hatsune Miku', '#39c5bb', '#051a1d', '#0b2f33', '#ff6fae', '#4a9df0'],
  ['Kagamine Rin', '#ff8a1f', '#1a0d04', '#2e1707', '#ffb830', '#ff5a36'],
  ['Kagamine Len', '#ffd93a', '#15130a', '#25210e', '#f2a900', '#cfe03a'],
  ['Megurine Luka', '#ff9ec4', '#1d0d16', '#301424', '#e8b84a', '#7aa8ff'],
  ['MEIKO', '#e0313b', '#1c080b', '#2e0f14', '#ff8a5c', '#ffc04d'],
  ['KAITO', '#3d6ff0', '#070d22', '#0e1a3e', '#6fd2ff', '#8a7cff'],
  ['Megpoid GUMI', '#8be04d', '#0c1a08', '#162b0e', '#ff9a3d', '#3fd0a0'],
  ['Kasane Teto', '#e8334f', '#1b080d', '#2d0f17', '#ffb347', '#ff8aa0'],
  ['Yuzuki Yukari', '#a37cf0', '#120b21', '#1e1238', '#ff8ad0', '#6fb0ff'],
];
for (const [name, c, b1, b2, partner, accent] of CHARS) {
  PRESETS[name] = Object.assign({}, PRESETS.Default, { g: 'Characters', bg1: b1, bg2: b2, grid: c, rowB: c, keyW: toHex(mixc(c, '#ffffff', 0.86)), keyB: b1, fg: toHex(mixc(c, '#ffffff', 0.9)), hi: toHex(mixc(c, '#ffffff', 0.75)), palette: darkPalette(c, partner, accent), fx: { ...SHOW } });
  PRESETS[name].alt = Object.assign({}, PRESETS[name], lightBase(c, lightPalette(c, partner, accent)), { fx: { ...SHOW, glow: 4 } });
}
// plain colour themes: a sleek black or white page with one colour, plus two neighbouring hues for the other tracks
const COLORS = [['Mono', null], ['Red', '#ff4d5e'], ['Orange', '#ff8a3d'], ['Yellow', '#ffd23f'], ['Green', '#4fd88a'], ['Teal', '#2fd4c0'], ['Cyan', '#3fc8ff'], ['Blue', '#5b86ff'], ['Violet', '#9b7bff'], ['Pink', '#ff6fae']];
for (const [cn, c] of COLORS) {
  const mx = (a, b, t) => toHex(mixc(a, b, t)), slim = { ...SHOW, glow: 8, round: 14 };
  let darkP, lightP, a = c || '#e6e6ea', la = c ? forLight(c) : '#2a2a32';
  if (c) { const [h, sat, l] = hslOf(c), p = hsl2hex(h + 32, sat, l), q = hsl2hex(h - 32, sat, l); darkP = darkPalette(c, p, q); lightP = lightPalette(c, p, q); }
  else { darkP = ['#f2f2f5', '#a8a8b2', '#7c7c86', '#d6d6dc', '#4a4a52', '#ffffff']; lightP = ['#24242c', '#5c5c66', '#8c8c96', '#44444c', '#16161c', '#24242c']; }
  PRESETS['Black ' + cn] = Object.assign({}, PRESETS.Default, { g: 'Colors', label: cn, shade: 'Black', bg1: '#08080a', bg2: '#131317', grid: '#8a8a94', rowW: '#000000', rowWA: 0, rowB: '#ffffff', rowBA: 0.045, keyW: '#e8e8ec', keyB: '#0a0a0c', fg: '#f1f1f4', play: mx(a, '#ffffff', 0.35), hi: mx(a, '#ffffff', 0.75), act: mx(a, '#ffffff', 0.55), pitch: '', edge: '', palette: darkP, fx: slim });
  PRESETS['White ' + cn] = Object.assign({}, PRESETS.Default, { g: 'Colors', label: cn, shade: 'White', bg1: '#ffffff', bg2: '#f3f3f6', grid: '#8a8a96', rowW: '#ffffff', rowWA: 1, rowB: '#000000', rowBA: 0.04, keyW: '#ffffff', keyB: '#1b1b22', fg: '#14141a', play: c ? forLightMix(c, 0.38) : '#24242c', hi: c ? forLightMix(c, 0.4) : '#16161c', act: c ? forLightMix(c, 0.34) : '#24242c', pitch: '', edge: '', palette: lightP, fx: { ...slim, glow: 3 } });
}
// names from earlier versions
const OLD_NAMES = { Miku: 'Hatsune Miku', Kagamine: 'Kagamine Rin', Luka: 'Megurine Luka', GUMI: 'Megpoid GUMI', Teto: 'Kasane Teto', Yukari: 'Yuzuki Yukari', Mono: 'Black Mono' };
const presetOf = name => { const b = PRESETS[name] || PRESETS.Default; return look.shade === 'light' && b.alt ? b.alt : b; };
const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// text styles. Only fonts that ship with the operating system are used, so what you see is what the export records.
const FONT = '"Instrument Sans","Noto Sans JP","Hiragino Sans","Yu Gothic UI","Meiryo",sans-serif';
const FONTS = {
  sans: FONT,
  round: '"Hiragino Maru Gothic ProN","Arial Rounded MT Bold","Yu Gothic UI","Noto Sans JP",sans-serif',
  serif: 'Georgia,"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Times New Roman",serif',
  mono: 'ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Courier New",monospace',
  display: 'Impact,Haettenschweiler,"Arial Narrow Bold","Hiragino Kaku Gothic Std","Yu Gothic UI",sans-serif',
  script: '"Segoe Script","Bradley Hand","Snell Roundhand","Comic Sans MS","Hiragino Maru Gothic ProN",cursive'
};
const FONT_OPTS = [['sans', 'Clean sans (default)'], ['round', 'Rounded'], ['serif', 'Serif'], ['mono', 'Monospace'], ['display', 'Heavy condensed'], ['script', 'Handwriting']];
const WEIGHTS = [['400', 'Regular'], ['500', 'Medium'], ['600', 'Semibold'], ['650', 'Bold'], ['700', 'Extra bold'], ['800', 'Heavy']];
const CASES = [['asis', 'As written'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['title', 'Capitalized']];
const caseOf = (t, m) => m === 'upper' ? t.toUpperCase() : m === 'lower' ? t.toLowerCase() : m === 'title' ? t.replace(/(^|[\s\-'])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()) : t;

const TIPS = {
  highlight: 'Brighten the note being sung.',
  flash: 'Flash when a note starts.',
  progress: 'Fill notes as they play.',
  glow: 'Soft light on notes and pitch. 0 is flat.',
  sparks: 'Sparks on each new note.',
  pulse: 'Playhead swells on the beat.',
  pitch: 'Draw the pitch curve over the notes.',
  pitchMode: 'How the curve appears.',
  pitchColor: 'Theme color, track tint, or track color.',
  lineGap: 'Notes closer than this share one line. 0 breaks at every gap.',
  trail: 'How long the trail lasts.',
  head: 'Dot where the line meets the playhead.',
  bend: 'Semitones for a full bend, MIDI only. Applies to files added after.',
  lyricMode: 'Lyric inside or above the note.',
  lyFont: 'System fonts, so they vary by computer.',
  lyColor: 'Auto picks black or white per note.',
  lyOut: 'Edge around letters. Helps on busy backgrounds.',
  lyrPos: 'Corner for the lyric box.',
  lyrKaraoke: 'Words change color as sung.',
  lbUnsung: 'Lower is fainter.',
  lyrBox: 'Panel behind the text.',
  lyrNext: 'Upcoming line in small type.',
  lyrRoll: 'Also use per-note lyric edits on the roll.',
  lbFont: 'System fonts, so they vary by computer.',
  lbSec: 'Romaji or typed line, relative to the main line.',
  lbColor: 'Color before a word is sung.',
  lbLit: 'Color after a word is sung.',
  lbShadow: 'Always on when the panel is off.',
  lbPanelA: '0 hides the panel, 100 is solid.',
  portShow: 'Character image behind the notes.',
  portSize: 'Share of the video height.',
  portReact: 'Brighter while the track sings.',
  bgDim: 'Darken the background.',
  wfStyle: 'Visualizer from your audio.',
  wfGain: 'How strongly it reacts.',
  wfOver: 'Draw on top of the notes.',
  lsOn: 'Show the mouth image for the vowel sung.',
  lsPos: 'Several characters share the width.',
  lsHold: 'Keeps the last vowel so quick notes do not flicker.',
  lsFade: '0 switches instantly.',
  lsPop: 'Swells slightly on each note.',
  utauClean: 'Show only the sung syllable, hiding VCV and CVVC parts, breaths and arrows. UST and USTX only.',
  pvQ: 'Preview sharpness only. Videos use the full size.',
  pvFps: 'Preview only.',
  pvLite: 'No glow in the preview. Video keeps it.',
  noteH: 'Note height within its row.',
  dim: 'Fade after a note is sung.',
  rows: 'Alternate row shading.',
  rowTint: 'Color each pitch class, in styles that have it.',
  window: 'Seconds on screen. Keys: + and -.',
  playPos: 'Playhead position.',
  playOp: 'Playhead line opacity. 0 hides it.',
  pad: 'Extra rows above and below.',
  gridDiv: 'Grid detail.',
  follow: 'Scroll to keep notes in view.',
  followSens: 'Notes to move before following.',
  followRows: 'Rows visible while following.'
};
// hints for fixed parts of the page, by selector
const STATIC_TIPS = [
  ['#btnProj', 'Add project files. Only UST files layer; others replace.'],
  ['#btnSave', 'Save everything as a .utav project. Ctrl+S.'],
  ['#btnAudio', 'Add the song audio.'],
  ['#btnTheme', 'App theme only.'],
  ['#btnTips', 'Hover hints on or off.'],
  ['#btnExport', 'Go to Export.'],
  ['#rzL', 'Drag to resize. Double-click resets.'],
  ['#rzT', 'Drag to resize. Double-click resets.'],
  ['#rzR', 'Drag to resize. Double-click resets.'],
  ['.tabs [data-tab=proj]', 'Files, tracks and common settings. Key: 1'],
  ['.tabs [data-tab=fx]', 'All effects. Key: 2'],
  ['.tabs [data-tab=look]', 'Themes, colors and frame. Key: 3'],
  ['.tabs [data-tab=ls]', 'Mouth images by vowel. Key: 4'],
  ['.tabs [data-tab=exp]', 'Render video. Key: 5'],
  ['#tlBody', 'Click to seek. Drag the audio lane to slide it (Alt: free). Shift-drag loops.'],
  ['#toStart', 'Start. Key: Home'],
  ['#play', 'Play or pause. Key: Space'],
  ['#tlZoom', 'Zoom the timeline.'],
  ['label[for=autoStyle]', 'Use the style of the file\u2019s program.'],
  ['#shade', 'Character themes only.'],
  ['#applyPal', 'Reset track colors to the palette.'],
  ['#resetColors', 'Back to the theme colors.'],
  ['#saveMine', 'Keep this look as My theme.'],
  ['#size', 'Preview and video resolution.'],
  ['#caption', 'Title in the top left.'],
  ['#themeName', 'Name inside the theme file.'],
  ['#themeSave', 'Save a shareable theme file.'],
  ['#themeLoad', 'Add a theme file.'],
  ['#themeRemove', 'Delete this theme.'],
  ['label[for=portShow]', 'Opacity and size are in Effects. Zoom and position are per portrait.'],
  ['#lyrSrc', 'Notes, or text you type.'],
  ['#lyrText', 'One line per phrase. Start with [mm:ss.xx] to time it.'],
  ['#lyr2', 'Romaji or a translation.'],
  ['label[for=lyrShow]', 'Key: L'],
  ['#bgMode', 'Transparent (alpha) or green screen, for editing software.'],
  ['#expFrom', 'Start here.'],
  ['#expTo', 'End here.'],
  ['#mbps', 'Higher is a bigger file.'],
  ['#method', 'Exact draws every frame, so the frame rate is true even on slow computers. Live records the screen and can drop frames.'],
  ['#autoMp4', 'Convert WebM to MP4, or add the length, after recording.'],
  ['#rngAll', 'Clear the range.'],
  ['#resMp4', 'Convert to a MP4 that plays anywhere.'],
  ['#resFix', 'Add the length so players can skip. Quick.'],
  ['#rec', 'Keep this tab open until it finishes.'],
  ['label[for=qCaption]', 'File name in the top left.'],
  ['#qAdd', 'Add projects, and audio with the same names.'],
  ['#qRun', 'Render the list one by one.'],
  ['#qClear', 'Empty the list.']
];
// state
const FXDEF = [
  { sec: 'Playback' },
  { k: 'highlight', t: 'toggle', l: 'Highlight note' },
  { k: 'flash', t: 'toggle', l: 'Flash on start' },
  { k: 'progress', t: 'toggle', l: 'Fill progress' },
  { k: 'glow', t: 'range', l: 'Glow', min: 0, max: 40, step: 1, u: 'px' },
  { k: 'glowColor', t: 'select', l: 'Glow color', opts: [['track', 'Track'], ['hi', 'Highlight'], ['white', 'White']] },
  { k: 'sparks', t: 'toggle', l: 'Playhead sparks' },
  { k: 'pulse', t: 'toggle', l: 'Beat pulse' },
  { sec: 'Pitch curve' },
  { k: 'pitch', t: 'toggle', l: 'Draw pitch' },
  { k: 'pitchMode', t: 'select', l: 'Style', opts: [['reveal', 'Reveal'], ['always', 'Traced'], ['static', 'Full curve'], ['trail', 'Trail']] },
  { k: 'pitchColor', t: 'select', l: 'Curve color', opts: [['theme', 'Theme'], ['tint', 'Tinted'], ['track', 'Track']] },
  { k: 'pitchW', t: 'range', l: 'Line width', min: 1, max: 10, step: 0.5, u: 'px' },
  { k: 'lineGap', t: 'range', l: 'Join gap', min: 0, max: 1.5, step: 0.05, u: 's' },
  { k: 'trail', t: 'range', l: 'Trail length', min: 0.2, max: 4, step: 0.1, u: 's' },
  { k: 'head', t: 'toggle', l: 'Head dot' },
  { k: 'bend', t: 'range', l: 'Bend range', min: 1, max: 24, step: 1, u: 'st', reload: true },
  { sec: 'Note lyrics' },
  { k: 'lyrics', t: 'toggle', l: 'Show lyrics' },
  { k: 'utauClean', t: 'toggle', l: 'Clean UTAU lyrics' },
  { k: 'lyricMode', t: 'select', l: 'Placement', opts: [['auto', 'Auto'], ['inside', 'Inside'], ['above', 'Above']] },
  { k: 'lyricSize', t: 'range', l: 'Lyric size', min: 50, max: 180, step: 5, u: '%' },
  { k: 'lyFont', t: 'select', l: 'Font', opts: FONT_OPTS },
  { k: 'lyWeight', t: 'select', l: 'Weight', opts: [['auto', 'Auto'], ...WEIGHTS] },
  { k: 'lyItalic', t: 'toggle', l: 'Italic' },
  { k: 'lyCase', t: 'select', l: 'Case', opts: CASES },
  { k: 'lySpacing', t: 'range', l: 'Spacing', min: -1, max: 8, step: 0.5, u: ' px' },
  { k: 'lyColor', t: 'select', l: 'Text color', opts: [['auto', 'Auto'], ['theme', 'Theme'], ['custom', 'Custom']] },
  { k: 'lyColorC', t: 'color', l: 'Custom color', when: ['lyColor', 'custom'] },
  { k: 'lyOut', t: 'range', l: 'Outline', min: 0, max: 6, step: 0.5, u: ' px' },
  { k: 'lyShadow', t: 'toggle', l: 'Shadow' },
  { sec: 'Lyric box' },
  { k: 'lyrPos', t: 'select', l: 'Corner', opts: [['br', 'Bottom right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['tr', 'Top right'], ['tl', 'Top left']] },
  { k: 'lyrSize', t: 'range', l: 'Size', min: 50, max: 220, step: 5, u: '%' },
  { k: 'lyrKaraoke', t: 'toggle', l: 'Karaoke' },
  { k: 'lbKStyle', t: 'select', l: 'Karaoke style', opts: [['switch', 'Color change'], ['sweep', 'Sweep'], ['underline', 'Underline'], ['pop', 'Pop']], when: ['lyrKaraoke', true] },
  { k: 'lbUnsung', t: 'range', l: 'Unsung opacity', min: 20, max: 100, step: 1, u: '%', when: ['lyrKaraoke', true] },
  { k: 'lyrBox', t: 'toggle', l: 'Panel' },
  { k: 'lyrNext', t: 'toggle', l: 'Next line' },
  { k: 'lyrRoll', t: 'toggle', l: 'Edits on roll' },
  { k: 'lbFont', t: 'select', l: 'Font', opts: FONT_OPTS },
  { k: 'lbWeight', t: 'select', l: 'Weight', opts: WEIGHTS },
  { k: 'lbItalic', t: 'toggle', l: 'Italic' },
  { k: 'lbCase', t: 'select', l: 'Case', opts: CASES },
  { k: 'lbSpacing', t: 'range', l: 'Spacing', min: -1, max: 8, step: 0.5, u: ' px' },
  { k: 'lbAlign', t: 'select', l: 'Align', opts: [['left', 'Left'], ['center', 'Centered'], ['right', 'Right']] },
  { k: 'lbLine', t: 'range', l: 'Line height', min: 100, max: 200, step: 5, u: '%' },
  { k: 'lbSec', t: 'range', l: 'Second line size', min: 40, max: 100, step: 1, u: '%' },
  { k: 'lbColor', t: 'select', l: 'Text color', opts: [['theme', 'Theme'], ['custom', 'Custom']] },
  { k: 'lbColorC', t: 'color', l: 'Custom color', when: ['lbColor', 'custom'] },
  { k: 'lbLit', t: 'select', l: 'Sung color', opts: [['theme', 'Theme'], ['track', 'Track'], ['custom', 'Custom']] },
  { k: 'lbLitC', t: 'color', l: 'Custom sung', when: ['lbLit', 'custom'] },
  { k: 'lbOut', t: 'range', l: 'Outline', min: 0, max: 6, step: 0.5, u: ' px' },
  { k: 'lbShadow', t: 'toggle', l: 'Shadow' },
  { k: 'lbPanel', t: 'select', l: 'Panel color', opts: [['theme', 'Theme'], ['black', 'Black'], ['white', 'White'], ['custom', 'Custom']] },
  { k: 'lbPanelC', t: 'color', l: 'Custom panel color', when: ['lbPanel', 'custom'] },
  { k: 'lbPanelA', t: 'range', l: 'Panel opacity', min: 0, max: 100, step: 1, u: '%' },
  { k: 'lbRadius', t: 'range', l: 'Rounding', min: 0, max: 40, step: 1, u: ' px' },
  { k: 'lbPad', t: 'range', l: 'Padding', min: 40, max: 220, step: 5, u: '%' },
  { ls: true, k: 'lsOn', t: 'toggle', l: 'Lip sync' },
  { ls: true, k: 'lsSize', t: 'range', l: 'Size', min: 30, max: 150, step: 1, u: '%' },
  { ls: true, k: 'lsPos', t: 'select', l: 'Position', opts: [['l', 'Left'], ['c', 'Center'], ['r', 'Right']] },
  { ls: true, k: 'lsOpacity', t: 'range', l: 'Opacity', min: 10, max: 100, step: 1, u: '%' },
  { ls: true, k: 'lsHold', t: 'range', l: 'Hold mouth', min: 0, max: 300, step: 10, u: ' ms' },
  { ls: true, k: 'lsFade', t: 'range', l: 'Blend', min: 0, max: 150, step: 5, u: ' ms' },
  { ls: true, k: 'lsPop', t: 'range', l: 'Note pop', min: 0, max: 20, step: 1, u: '%' },
  { sec: 'Images' },
  { k: 'portShow', t: 'toggle', l: 'Portraits' },
  { k: 'portOpacity', t: 'range', l: 'Opacity', min: 5, max: 100, step: 1, u: '%' },
  { k: 'portSize', t: 'range', l: 'Size', min: 30, max: 140, step: 1, u: '%' },
  { k: 'portPos', t: 'select', l: 'Position', opts: [['r', 'Right'], ['c', 'Center'], ['l', 'Left']] },
  { k: 'portReact', t: 'toggle', l: 'Brighten on sing' },
  { k: 'bgDim', t: 'range', l: 'Dim', min: 0, max: 95, step: 1, u: '%' },
  { k: 'bgBlur', t: 'range', l: 'Blur', min: 0, max: 24, step: 1, u: 'px' },
  { sec: 'Audio visualizer' },
  { hint: 'Needs audio.' },
  { k: 'wfStyle', t: 'select', l: 'Style', opts: [['off', 'Off'], ['scope', 'Scope'], ['bars', 'Bars'], ['keys', 'Keys']] },
  { k: 'wfColor', show: 'any', t: 'select', l: 'Colors', opts: [['theme', 'Theme'], ['custom', 'Custom']] },
  { k: 'wfColA', show: 'any', t: 'color', l: 'Color 1' },
  { k: 'wfColB', show: 'any', t: 'color', l: 'Color 2' },
  { k: 'wfOpacity', show: 'any', t: 'range', l: 'Opacity', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfGain', show: 'any', t: 'range', l: 'Sensitivity', min: 25, max: 300, step: 5, u: '%' },
  { k: 'wfOver', show: 'any', t: 'toggle', l: 'Draw over notes' },
  { k: 'wfW', show: 'any', t: 'range', l: 'Width', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfH', show: 'scope,bars', t: 'range', l: 'Height', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfPX', show: 'any', t: 'range', l: 'X position', min: 0, max: 100, step: 1, u: '%' },
  { k: 'wfPY', show: 'scope,bars', t: 'range', l: 'Y position', min: 0, max: 100, step: 1, u: '%' },
  { k: 'wfScopeW', show: 'scope', t: 'range', l: 'Line width', min: 1, max: 10, step: 0.5, u: 'px' },
  { k: 'wfScopeY', show: 'scope', t: 'range', l: 'Scope height', min: 10, max: 90, step: 1, u: '%' },
  { k: 'wfBarN', show: 'bars', t: 'range', l: 'Bar count', min: 16, max: 128, step: 8, u: '' },
  { k: 'wfBarH', show: 'bars', t: 'range', l: 'Bar height', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfBarPos', show: 'bars', t: 'select', l: 'Bar position', opts: [['bottom', 'Bottom'], ['top', 'Top'], ['center', 'Mirrored']] },
  { k: 'wfKeyLen', show: 'keys', t: 'range', l: 'Key length', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfKeySide', show: 'keys', t: 'select', l: 'Key side', opts: [['left', 'Keys'], ['right', 'Right edge']] },
  { sec: 'View' },
  { k: 'noteH', t: 'range', l: 'Note height', min: 40, max: 100, step: 1, u: '%' },
  { k: 'round', t: 'range', l: 'Rounding', min: 0, max: 50, step: 1, u: '%' },
  { k: 'outline', t: 'range', l: 'Note outline', min: 0, max: 4, step: 0.5, u: 'px' },
  { k: 'dim', t: 'range', l: 'Dim played', min: 0, max: 90, step: 1, u: '%' },
  { k: 'rows', t: 'toggle', l: 'Row shading' },
  { k: 'rowTint', t: 'toggle', l: 'Row tints' },
  { k: 'window', t: 'range', l: 'Time window', min: 2, max: 24, step: 0.5, u: 's' },
  { k: 'playPos', t: 'range', l: 'Playhead position', min: 5, max: 70, step: 1, u: '%' },
  { k: 'playOp', t: 'range', l: 'Playhead opacity', min: 0, max: 100, step: 5, u: '%' },
  { k: 'pad', t: 'range', l: 'Pitch padding', min: 0, max: 12, step: 1, u: 'st' },
  { k: 'gridDiv', t: 'select', l: 'Grid', opts: [['auto', 'Auto'], ['1', 'Beats'], ['2', '8th notes'], ['4', '16th notes']] },
  { k: 'follow', t: 'toggle', l: 'Follow notes' },
  { k: 'followSens', t: 'range', l: 'Follow sensitivity', min: 1, max: 12, step: 1, u: ' st' },
  { k: 'followRows', t: 'range', l: 'Follow range', min: 12, max: 48, step: 1, u: ' st' },
  { k: 'keys', t: 'toggle', l: 'Piano keys' },
  { k: 'grid', t: 'toggle', l: 'Grid lines' },
  { k: 'pvQ', t: 'select', l: 'Quality', opts: [['auto', 'Auto'], ['1', 'Full'], ['0.75', '75%'], ['0.5', '50%'], ['0.33', '33%']] },
  { k: 'pvFps', t: 'select', l: 'Frame rate', opts: [['max', 'Max'], ['30', '30 fps']] },
  { k: 'pvLite', t: 'toggle', l: 'Light preview' }
];
const FX0 = { playOp: 100, wfStyle: 'off', wfW: 100, wfH: 100, wfPX: 50, wfPY: 50, wfColor: 'theme', wfColA: '#39c5bb', wfColB: '#ff6fae', wfOpacity: 60, wfGain: 100, wfOver: false, wfScopeW: 2.5, wfScopeY: 50, wfBarN: 64, wfBarH: 55, wfBarPos: 'bottom', wfKeyLen: 55, wfKeySide: 'left', highlight: true, flash: true, progress: true, glow: 14, glowColor: 'track', sparks: true, pulse: false, pitch: true, pitchMode: 'reveal', pitchColor: 'theme', pitchW: 3, lineGap: 0.35, trail: 1.4, head: true, bend: 2, lyrics: true, lyricMode: 'auto', lyricSize: 100, noteH: 78, round: 20, outline: 0, dim: 45, rows: true, rowTint: true, window: 6, playPos: 25, pad: 3, gridDiv: 'auto', follow: false, followSens: 3, followRows: 24, keys: true, grid: true, lyrShow: false, lyrSrc: 'notes', lyrPos: 'br', lyrSize: 100, lyrKaraoke: true, lyrBox: true, lyrNext: false, portShow: false, portPos: 'r', portSize: 90, portOpacity: 30, portReact: true, bgDim: 40, bgBlur: 0, lyr2: 'off', lyFont: 'sans', lyWeight: 'auto', lyItalic: false, lyCase: 'asis', lySpacing: 0, lyColor: 'auto', lyColorC: '#ffffff', lyOut: 0, lyShadow: false, lyrRoll: false, lbFont: 'sans', lbWeight: '650', lbItalic: false, lbCase: 'asis', lbSpacing: 0, lbAlign: 'left', lbLine: 130, lbSec: 62, lbColor: 'theme', lbColorC: '#ffffff', lbLit: 'theme', lbLitC: '#ffd54a', lbOut: 0, lbShadow: false, lbPanel: 'theme', lbPanelC: '#000000', lbPanelA: 80, lbRadius: 14, lbPad: 100, lbKStyle: 'switch', lbUnsung: 62, pvQ: 'auto', pvFps: 'max', pvLite: false, utauClean: true, lsOn: false, lsSize: 90, lsPos: 'r', lsOpacity: 100, lsHold: 60, lsFade: 0, lsPop: 0 };
const STYLEKEYS = ['highlight', 'flash', 'progress', 'glow', 'glowColor', 'sparks', 'pulse', 'pitch', 'pitchMode', 'pitchColor', 'pitchW', 'lineGap', 'trail', 'head', 'noteH', 'round', 'outline', 'dim', 'rows', 'rowTint'];
const LOOK0 = { preset: 'Default', auto: true, colors: {}, palette: null, mine: null, caption: '', size: '1920x1080', fps: '60', mbps: '16', autoMp4: true, method: 'exact', lyricText: '', lyricText2: '', lyrTrack: 'auto', bgMode: 'normal', shade: 'dark', tc: {}, pt: {}, themes: {} };
let fx = { ...FX0 }, look = { ...LOOK0 };
try { const s = JSON.parse(localStorage.getItem('utaviewer.v2') || 'null'); if (s) { Object.assign(fx, s.fx || {}); Object.assign(look, s.look || {}); if (look.size === '1280x720' && look.fps === '30' && look.mbps === '8') Object.assign(look, { size: LOOK0.size, fps: LOOK0.fps, mbps: LOOK0.mbps }); } } catch (e) {}
if (look.mine) PRESETS['My theme'] = look.mine; else PRESETS['My theme'] = Object.assign({}, PRESETS.Default, { g: 'Yours', fx: {} });
if (!look.colors) look.colors = {};
if (!look.tc || typeof look.tc !== 'object') look.tc = {};
if (!look.pt || typeof look.pt !== 'object') look.pt = {};
if (!look.ta || typeof look.ta !== 'object') look.ta = {};
if (!look.lo || typeof look.lo !== 'object') look.lo = {};   // per-note lyric edits: 'file|track|ms' -> text
if (!look.themes || typeof look.themes !== 'object') look.themes = {};
// theme files: colors and effects only, safe to share (no portraits, backgrounds or lyrics)
const TH_COLORS = ['bg1', 'bg2', 'grid', 'rowW', 'rowB', 'keyW', 'keyB', 'fg', 'play', 'hi', 'act', 'pitch', 'edge'];
const TH_NUMS = ['rowWA', 'rowBA', 'rowTintA'];
const okHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
function cleanVariant(o) {
  if (!o || typeof o !== 'object') return null;
  const v = {};
  for (const k of TH_COLORS) if (okHex(o[k])) v[k] = o[k].toLowerCase(); else if ((k === 'pitch' || k === 'edge') && o[k] === '') v[k] = '';
  for (const k of TH_NUMS) if (typeof o[k] === 'number' && o[k] >= 0 && o[k] <= 1) v[k] = o[k];
  if (Array.isArray(o.rows) && o.rows.length === 12 && o.rows.every(okHex)) v.rows = o.rows.map(x => x.toLowerCase());
  if (!okHex(v.bg1) || !okHex(v.fg)) return null;
  if (!okHex(v.bg2)) v.bg2 = v.bg1;
  const pal = Array.isArray(o.palette) ? o.palette.filter(okHex).slice(0, 6).map(x => x.toLowerCase()) : [];
  v.palette = pal.length ? pal : PRESETS.Default.palette.slice();
  return v;
}
function cleanTheme(d) {
  const dark = cleanVariant(d.dark), light = cleanVariant(d.light);
  const main = dark || light; if (!main) return null;
  const fxo = {};
  for (const k of STYLEKEYS) if (d.fx && typeof d.fx[k] === typeof FX0[k] && (typeof FX0[k] !== 'number' || isFinite(d.fx[k]))) fxo[k] = d.fx[k];
  const P = Object.assign({}, PRESETS.Default, main, { g: 'Yours', fx: fxo });
  if (dark && light) P.alt = Object.assign({}, PRESETS.Default, light, { g: 'Yours', fx: fxo });
  return P;
}
function variantOut(P) { const o = {}; for (const k of [...TH_COLORS, ...TH_NUMS, 'rows', 'palette']) if (P[k] !== undefined && P[k] !== null) o[k] = P[k]; return o; }
function registerTheme(name, P) {
  const builtin = n => PRESETS[n] && PRESETS[n].g !== 'Yours';
  if (/^(__proto__|constructor|prototype|toString|hasOwnProperty)$/.test(name)) name = 'Theme ' + name;
  let n = name, i = 2; while (builtin(n)) n = name + ' (' + i++ + ')';
  P.g = 'Yours'; if (P.alt) P.alt.g = 'Yours';
  PRESETS[n] = P; look.themes[n] = P; return n;
}
for (const n in look.themes) { const P = cleanTheme({ dark: look.themes[n], light: look.themes[n].alt, fx: look.themes[n].fx }); if (P) PRESETS[n] = P; else delete look.themes[n]; }
if (OLD_NAMES[look.preset]) look.preset = OLD_NAMES[look.preset];
if (!PRESETS[look.preset]) look.preset = 'Default';
const tkey = (f, t) => f.name + '|' + t.name;
// settings are written at most a few times a second while a slider is dragged, and always before the page closes
let saveT = 0;
const saveNow = () => { saveT = 0; try { localStorage.setItem('utaviewer.v2', JSON.stringify({ fx, look })); } catch (e) {} };
const save = () => { if (!saveT) saveT = setTimeout(saveNow, 350); };
addEventListener('pagehide', () => { if (saveT) { clearTimeout(saveT); saveNow(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) { clearTimeout(saveT); saveNow(); } });

const S = { ls: new Map(), files: [], time: 0, duration: 10, playing: false, range: { lo: 57, hi: 79 }, tm: null, ctx: null, master: null, dest: null, buf: null, bufName: '', src: null, shift: 0, c0: 0, t0: 0, prevT: 0, parts: [], nextId: 1, ci: 0, exporting: null, scrub: false, dl: null, last: 0, ports: new Map(), bg: null, lines: [], lines2: [], linesDirty: true, loop: { a: null, b: null, on: false }, queue: [] };
const cv = $('#cv'), ctx = cv.getContext('2d');

// status
function msg(text, kind) { S.wake = performance.now(); const m = $('#msg'); m.textContent = text || ''; m.className = 'status' + (kind ? ' ' + kind : ''); }

// file model
// UST and USTX notes keep both readings of their lyric; this picks the one to show
function applyUtauMode() {
  const on = !!fx.utauClean; let any = false;
  for (const { t } of allTracks()) for (const n of t.notes) {
    const u = n.u; if (!u) continue; any = true;
    if (on) { n.lyric = u.k.t; n.rest = u.k.k === 'rest'; n.conn = u.k.k === 'conn'; }
    else { n.lyric = u.old; n.rest = u.oldRest; n.conn = false; }
  }
  if (any) { S.linesDirty = true; if (S.lines) refreshLines(); tlSig = ''; }
}
function allTracks() { const r = []; for (const f of S.files) for (const t of f.tracks) r.push({ f, t }); return r; }
function recalc() {
  let end = 0, any = false;
  for (const { f, t } of allTracks()) { if (!t.on) continue; const sh = f.offset / 1000; for (const n of t.notes) { end = Math.max(end, n.t1 + sh); any = true; } }
  let d = any ? end + 1.5 : 8;
  if (S.buf) d = Math.max(d, S.buf.duration - S.shift);
  S.duration = Math.max(3, d);
  S.time = clamp(S.time, 0, S.duration);
  if (typeof syncRange === 'function') syncRange();
  const real = S.files[0];
  S.tm = real ? real.tm : null;
  let lo = 127, hi = 0;
  for (const { t } of allTracks()) { if (!t.on) continue; for (const n of t.notes) { lo = Math.min(lo, n.pitch); hi = Math.max(hi, n.pitch); } }
  if (lo > hi) { lo = 60; hi = 72; }
  lo = Math.floor(lo) - fx.pad; hi = Math.ceil(hi) + fx.pad;
  while (hi - lo < 11) { hi++; if (hi - lo < 11) lo--; }
  S.range = { lo, hi };
  $('#tEnd').textContent = fmt(S.duration);
  S.linesDirty = true; refreshLines(); renderVis();
}
const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); };

function addProject(res, name) {
  const pal = S.P.palette;
  const f = { id: S.nextId++, name, fmt: res.fmt, variant: res.variant || '', tm: res.tm, offset: 0, tracks: res.tracks.map(t => ({ name: t.name, notes: t.notes, on: true, color: pal[S.ci++ % pal.length] })) };
  for (const t of f.tracks) { const c = look.tc[tkey(f, t)]; if (c) t.color = c; t.alpha = clamp(+look.ta[tkey(f, t)] || 100, 5, 100); }
  S.files.push(f); applyUtauMode();
}
// extension wins over the browser's guess: Chrome reports .mid as audio/mid
const PROJ_EXT = ['ustx', 'ust', 'mid', 'midi', 'vsq', 'vsqx', 'vpr', 'vprx', 'svp', 'ccs', 'tssln', 'zip', 'ntpj', 'xml', 'musicxml', 'mxl'];
async function addFiles(list) {
  const pj = Array.from(list).filter(f => /\.utav$/i.test(f.name));
  if (pj.length) { await openProject(pj[0]); list = Array.from(list).filter(f => !/\.utav$/i.test(f.name)); if (!list.length) return; }
  const files = Array.from(list), audio = [], proj = [];
  for (const f of files) { const e = f.name.split('.').pop().toLowerCase(); (PROJ_EXT.includes(e) ? proj : (['wav', 'mp3', 'ogg', 'flac', 'm4a', 'aac', 'opus'].includes(e) || f.type.startsWith('audio/') ? audio : proj)).push(f); }
  const errs = []; let added = 0, styled = '', vocalsMsg = '';
  for (const f of proj) {
    try {
      const r = await parseProjectFile(f, fx.bend);
      const first = !S.files.length;
      // only UST files stack, anything else replaces what's loaded
      const keep = r.fmt === 'UST' ? S.files.filter(x => x.fmt === 'UST') : [];
      if (keep.length !== S.files.length) { S.files = keep; if (!keep.length) S.ci = 0; }
      addProject(r, f.name); added++;
      if (r.vocals && !S.buf) { vocalsMsg = await loadVocals(r.vocals); }
      if (first && look.auto && FMT_STYLE[r.fmt] && look.preset !== FMT_STYLE[r.fmt]) { applyPreset(FMT_STYLE[r.fmt], true); styled = FMT_STYLE[r.fmt]; }
    } catch (e) { errs.push(f.name + ': ' + (e && e.message || 'could not be read')); }
  }
  if (audio.length) await loadAudio(audio[0]);
  recalc(); renderProjects();
  if (errs.length) msg(errs.join('  |  '), 'err');
  else if (added) msg(added + (added === 1 ? ' project' : ' projects') + ' loaded.' + (styled ? ' Style set to ' + styled + ' (change it in Look).' : '') + vocalsMsg, 'ok');
}

// import tracks from another file into a loaded project
let impRes = null, impName = '';
$('#btnImp').addEventListener('click', () => { if (!S.files.length) { msg('Load a project first.', 'err'); return; } $('#fileImp').click(); });
$('#fileImp').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    let r;
    if (/\.utav$/i.test(f.name)) { const u = await UVProject.unpack(new Uint8Array(await f.arrayBuffer()), { makeTm: makeTempoMap }); r = { tracks: u.files.flatMap(x => x.tracks) }; }
    else r = await parseProjectFile(f, fx.bend);
    if (!r.tracks.length) { msg(f.name + ' has no tracks.', 'err'); return; }
    impRes = r; impName = f.name;
    const sel = h('select', { id: 'impTo' }, S.files.map(x => h('option', { value: x.id }, x.name)));
    $('#impBody').replaceChildren(
      h('div', { class: 'row stack' }, h('label', { for: 'impTo' }, 'Add to'), sel),
      h('div', { class: 'sec' }, impName),
      ...r.tracks.map((t, i) => h('label', { class: 'chk', for: 'impT' + i }, h('input', { type: 'checkbox', id: 'impT' + i, checked: true, 'data-i': i }), h('span', null, t.name + ' · ' + t.notes.length + ' notes'))));
    $('#impDlg').showModal();
  } catch (err) { msg(f.name + ': ' + (err && err.message || 'could not be read'), 'err'); }
});
$('#impNo').addEventListener('click', () => $('#impDlg').close());
$('#impOk').addEventListener('click', () => {
  const to = S.files.find(x => x.id == $('#impTo').value), pick = [...document.querySelectorAll('#impBody input[data-i]')].filter(c => c.checked).map(c => impRes.tracks[+c.dataset.i]);
  $('#impDlg').close(); if (!to || !pick.length) return;
  const pal = S.P.palette;
  for (const t of pick) {
    let name = t.name, n = 2; while (to.tracks.some(x => x.name === name)) name = t.name + ' (' + n++ + ')';
    const nt = { name, notes: t.notes, on: true, color: pal[S.ci++ % pal.length] };
    const c = look.tc[tkey(to, nt)]; if (c) nt.color = c; nt.alpha = clamp(+look.ta[tkey(to, nt)] || 100, 5, 100);
    to.tracks.push(nt);
  }
  applyUtauMode(); recalc(); renderProjects();
  msg(pick.length + (pick.length === 1 ? ' track' : ' tracks') + ' imported into ' + to.name + '.', 'ok');
});

// audio
async function ensureCtx() {
  if (!S.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; S.ctx = new AC();
    S.master = S.ctx.createGain(); S.master.gain.value = 1;
    S.dest = S.ctx.createMediaStreamDestination();
    S.master.connect(S.ctx.destination); S.master.connect(S.dest);
  }
  if (S.ctx.state !== 'running') { try { await S.ctx.resume(); } catch (e) {} }
}
// a NEUTRINO project that has been rendered carries the sound of every phrase; lay them end to end as the project's audio
async function loadVocals(list) {
  try {
    await ensureCtx(); const sr = S.ctx.sampleRate, parts = [];
    for (const v of list) { try { parts.push({ t0: v.t0, ab: await S.ctx.decodeAudioData(v.data.slice(0)) }); } catch (e) {} }
    if (!parts.length) return '';
    const end = Math.max(...parts.map(p => p.t0 + p.ab.duration)), out = S.ctx.createBuffer(1, Math.ceil(end * sr) + 1, sr), ch = out.getChannelData(0);
    for (const p of parts) {
      const o = Math.round(p.t0 * sr), n = p.ab.numberOfChannels;
      for (let c = 0; c < n; c++) { const d = p.ab.getChannelData(c); for (let i = 0; i < d.length && o + i < ch.length; i++) ch[o + i] += d[i] / n; }
    }
    S.buf = out; S.bufName = 'Rendered vocals'; S.shift = 0; renderAudio();
    return ' The rendered vocals were added as audio.';
  } catch (e) { return ''; }
}
async function loadAudio(file) {
  try {
    await ensureCtx();
    const ab = await file.arrayBuffer(), raw = new Uint8Array(ab.slice(0));
    S.buf = await S.ctx.decodeAudioData(ab); S.bufName = file.name; S.audioRaw = { buf: S.buf, name: file.name, bytes: raw };
    if (S.playing) restartAudio();
    renderAudio(); msg('Audio: ' + file.name, 'ok');
  } catch (e) { msg('Could not read that audio. Try WAV, MP3 or OGG.', 'err'); }
}
function stopSrc() { if (S.src) { try { S.src.stop(); } catch (e) {} S.src.disconnect(); S.src = null; } }
function restartAudio() {
  stopSrc(); if (!S.buf || !S.ctx || !S.playing) return;
  const s = S.ctx.createBufferSource(); s.buffer = S.buf; s.connect(S.master);
  const a = S.time + S.shift;
  if (a >= 0) { if (a < S.buf.duration) s.start(0, a); else return; } else s.start(S.ctx.currentTime - a, 0);
  S.src = s;
}

// transport
async function play() {
  if (S.playing) return;
  await ensureCtx();
  if (S.time >= S.duration - 0.05) S.time = 0;
  S.playing = true; S.c0 = S.ctx.currentTime; S.t0 = S.time; S.prevT = S.time;
  restartAudio(); setPlayIcon(); bgSync();
}
function pause() { if (!S.playing) return; S.playing = false; stopSrc(); setPlayIcon(); bgSync(); }
function seek(t) {
  S.time = clamp(t, 0, S.duration); S.prevT = S.time; S.parts.length = 0;
  if (S.playing) { S.c0 = S.ctx.currentTime; S.t0 = S.time; restartAudio(); }
  bgSync(true);
}
function setPlayIcon() {
  $('#playIcon').innerHTML = S.playing ? '<path d="M3 1.5h3.4v13H3zM9.6 1.5H13v13H9.6z"/>' : '<path d="M3 1.5v13l11-6.5z"/>';
  $('#play').setAttribute('aria-label', S.playing ? 'Pause' : 'Play');
}
$('#play').addEventListener('click', () => S.playing ? pause() : play());
$('#toStart').addEventListener('click', () => seek(0));
$('#btnExport').addEventListener('click', () => { const b = document.querySelector('.tabs button[data-tab="exp"]'); if (b) b.click(); });
window.addEventListener('keydown', e => {
  if (e.target.closest && e.target.closest('input,select,textarea,button,dialog')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (e.code === 'Space') { e.preventDefault(); S.playing ? pause() : play(); }
  else if (e.code === 'Home') seek(0);
  else if (e.code === 'End') seek(S.duration);
  else if (e.code === 'ArrowRight') seek(S.time + (e.shiftKey ? 10 : 2));
  else if (e.code === 'ArrowLeft') seek(S.time - (e.shiftKey ? 10 : 2));
  else if (k === '+' || k === '=') nudgeWindow(-1);
  else if (k === '-' || k === '_') nudgeWindow(1);
  else if (k === 'f' || k === 'F') { if (document.fullscreenElement) document.exitFullscreen(); else if ($('#screen').requestFullscreen) $('#screen').requestFullscreen().catch(() => {}); }
  else if (k === 'l' || k === 'L') { fx.lyrShow = !fx.lyrShow; syncVisInputs(); save(); msg('Lyric box ' + (fx.lyrShow ? 'on.' : 'off.')); }
  else if (k === '[') loopPoint('a');
  else if (k === ']') loopPoint('b');
  else if (k === 'r' || k === 'R') toggleLoop();
  else if (k === 'Escape') clearLoop();
  else if (k === '?' || k === '/') { $('#help').showModal(); }
  else if (/^[1-5]$/.test(k)) { const b = document.querySelectorAll('.tabs button')[+k - 1]; if (b) b.click(); }
});
function nudgeWindow(dir) { fx.window = clamp(Math.round(fx.window * (dir > 0 ? 1.25 : 0.8) * 2) / 2, 2, 24); syncControl('window'); save(); msg('Time window ' + fx.window + ' s'); }
$('#btnHelp').addEventListener('click', () => $('#help').showModal());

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
const fontStr = (p, w, size) => (fx[p + 'Italic'] ? 'italic ' : '') + w + ' ' + size + 'px ' + (FONTS[fx[p + 'Font']] || FONT);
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
  const c = t._ln; if (c && c.src === t.notes && c.gap === gap) return c;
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
  const r = { src: t.notes, gap, x: Float64Array.from(X), y: Float32Array.from(Y), b: Uint8Array.from(B) };
  t._ln = r; return r;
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
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; setSpacing(fx.lySpacing * sc);
    const custom = fx.lyColor === 'custom' ? fx.lyColorC : fx.lyColor === 'theme' ? P.fg : null;
    for (const j of jobs) {
      if (j.x0 + j.w < -20 || j.x0 > W) continue;
      const wgt = fx.lyWeight === 'auto' ? (j.on ? 700 : 600) : fx.lyWeight, word = caseOf(j.text, fx.lyCase); let done = false;
      if (fx.lyricMode !== 'above') {
        ctx.font = fontStr('ly', wgt, fs);
        const avail = j.w - 8 * sc, txt = fx.lyricMode === 'inside' ? fitText(word, avail) : (ctx.measureText(word).width <= avail ? word : '');
        if (txt) { ctx.globalAlpha = (j.past ? 0.75 : 1) * (j.rest ? 0.5 : 1) * j.ta; putText(txt, j.x0 + 5 * sc, j.y + nh / 2 + sc * 0.5, custom || (j.lit ? j.col.txtLit : j.col.txt), fx.lyOut, fx.lyShadow, sc); done = true; }
      }
      if (!done && fx.lyricMode !== 'inside') {
        ctx.font = fontStr('ly', wgt, fsA);
        const txt = fitText(word, Math.max(j.w, 80 * sc));
        if (txt) { ctx.globalAlpha = (j.past ? 0.55 : 1) * (j.rest ? 0.5 : 1) * j.ta; if (j.on && gl > 0) { ctx.shadowColor = j.col.base; ctx.shadowBlur = gl * 0.6; } putText(txt, j.x0 + 2 * sc, j.y - fsA * 0.7, custom || P.fg, fx.lyOut, fx.lyShadow, sc); ctx.shadowBlur = 0; }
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
  if (!S.files.length) { ctx.font = `600 ${22 * sc}px ${FONT}`; ctx.fillStyle = P.fg; ctx.globalAlpha = 0.6; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Drop files here', W / 2, H / 2); ctx.textAlign = 'left'; ctx.globalAlpha = 1; }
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
  tlHead.replaceChildren(h('div', { class: 'ruler' }, 'Time'), ...lanes.map(ln => h('div', { title: ln.name }, h('i', { style: 'background:' + (ln.color || 'var(--mute)') }), h('span', {}, ln.audio ? 'Audio: ' + ln.name : ln.name))));
  if (!lanes.length) tlHead.append(h('div', { style: 'color:var(--mute)' }, 'No tracks'));
}
let sigAt = 0;
function updateTL() {
  const now = performance.now();
  if (tlSig === '' || now - sigAt > 250) {
    sigAt = now;
    const lanes = tlLanes();
    const sig = lanes.map(l => l.name + l.color + l.on + (l.f ? l.f.offset : '')).join('|') + '|' + Math.round(S.shift * 1000) + '|' + S.duration.toFixed(2) + '|' + tlZoom.value + '|' + tlScroll.clientWidth + '|' + (S.buf ? 1 : 0) + '|' + (document.documentElement.dataset.theme || '') + '|' + window.innerWidth;
    if (sig !== tlSig) { tlSig = sig; drawTL(); }
  }
  if (S.loop.a != null) syncLoopUI();
  const x = S.time * tlPps; phead.style.transform = 'translateX(' + x + 'px)';
  if (S.playing && !tlDrag) { const l = tlScroll.scrollLeft, vw = tlScroll.clientWidth - 150; if (x < l || x > l + vw - 40) tlScroll.scrollLeft = Math.max(0, x - 40); }
}
let tlDrag = false;
function tlSeekFrom(e) { const r = tlBody.getBoundingClientRect(); seek((e.clientX - r.left) / tlPps); }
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
  for (const { t } of allTracks()) { const c = t._ln; if (!(c && c.src === t.notes && c.gap === fx.lineGap)) { trackLine(t, fx.lineGap); return; } }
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
  const tx = fmt(S.time); if (tx !== lastTxt) { $('#tNow').textContent = tx; lastTxt = tx; }
  updateTL(); { const ti = S.files.map(f => f.name).join(', ') + bpmText(); if (ti !== lastInfo) { lastInfo = ti; $('#tcInfo').textContent = ti; } }
  if (S.exporting) { const x = S.exporting, k = clamp((S.time - x.from) / Math.max(0.1, x.to - x.from), 0, 1); $('#recBar').style.width = (k * 100).toFixed(1) + '%'; $('#recText').textContent = 'Recording ' + Math.round(k * 100) + '%  (' + fmt(S.time - x.from) + ' of ' + fmt(x.to - x.from) + ')'; }
  requestAnimationFrame(loop);
}

// project list UI
function renderProjects() {
  const box = $('#fileList'); box.replaceChildren();
  if (!S.files.length) { box.append(h('div', { class: 'empty' }, 'No projects loaded. Add files or drop them on the preview.')); return; }
  for (const f of S.files) {
    const el = h('div', { class: 'file', style: 'margin-bottom:10px' },
      h('div', { class: 'fh' }, h('span', { class: 'fn', title: f.name }, f.name), h('span', { class: 'badge' }, f.fmt + (f.variant ? ' · ' + f.variant : '')),
        h('button', { class: 'btn small', type: 'button', 'aria-label': 'Remove ' + f.name, onclick: () => { S.files = S.files.filter(x => x !== f); recalc(); renderProjects(); } }, 'Remove')));
    for (const t of f.tracks) {
      el.append(h('div', { class: 'trk' },
        h('input', { type: 'checkbox', checked: t.on, 'aria-label': 'Show ' + t.name, onchange: e => { t.on = e.target.checked; recalc(); } }),
        h('input', { type: 'color', value: t.color, title: 'Note color for this track', 'aria-label': 'Color for ' + t.name, oninput: e => { t.color = e.target.value; look.tc[tkey(f, t)] = t.color; save(); }, onchange: () => renderProjects() }),
        h('span', { class: 'tn', title: t.name }, t.name), h('span', { class: 'nc' }, t.notes.length + ' notes'),
        look.tc[tkey(f, t)] ? h('button', { class: 'btn small', type: 'button', title: 'Back to the theme color', 'aria-label': 'Reset color for ' + t.name, onclick: () => { delete look.tc[tkey(f, t)]; recolorTracks(); save(); } }, 'Reset') : null,
        h('label', { class: 'top' }, h('span', null, 'Opacity'),
          h('input', { type: 'range', min: 5, max: 100, step: 5, value: t.alpha, 'aria-label': 'Opacity for ' + t.name, oninput: e => { t.alpha = +e.target.value; if (t.alpha >= 100) delete look.ta[tkey(f, t)]; else look.ta[tkey(f, t)] = t.alpha; e.target.nextSibling.textContent = t.alpha + '%'; save(); } }),
          h('span', { class: 'ov' }, t.alpha + '%'))));
    }
    el.append(h('div', { class: 'foff' }, h('label', { for: 'off' + f.id }, 'Time offset'),
      h('input', { id: 'off' + f.id, type: 'number', step: 10, value: f.offset, oninput: e => { f.offset = parseFloat(e.target.value) || 0; recalc(); } }), 'ms'));
    box.append(el);
  }
}
function renderAudio() {
  const b = $('#audioBox'); b.replaceChildren(); if (!S.buf) return;
  b.append(h('div', { class: 'file' },
    h('div', { class: 'fh' }, h('span', { class: 'fn', title: S.bufName }, S.bufName), h('span', { class: 'badge' }, 'AUDIO'),
      h('button', { class: 'btn small', type: 'button', onclick: () => { stopSrc(); S.buf = null; recalc(); renderAudio(); } }, 'Remove')),
    h('div', { class: 'foff' }, h('label', { for: 'ash' }, 'Audio offset'),
      h('input', { id: 'ash', type: 'number', step: 10, value: Math.round(S.shift * 1000), oninput: e => { S.shift = (parseFloat(e.target.value) || 0) / 1000; recalc(); if (S.playing) restartAudio(); } }), 'ms')));
}

// effects + look UI
const ctrlRefs = {}, whenRows = [], wfRows = [];
// a control can appear in more than one place (Effects and the Editor tab), so every key keeps a list of its inputs
function syncControl(k) {
  for (const r of ctrlRefs[k] || []) { if (r.type === 'checkbox') r.checked = !!fx[k]; else { r.value = fx[k]; if (r.nextOutput) r.nextOutput.textContent = fx[k] + (r.u || ''); } }
}
function syncWhen() { for (const w of whenRows) w.el.hidden = fx[w.k] !== w.v; }
function syncWf() { for (const e of wfRows) e.hidden = fx.wfStyle === 'off' || (e.dataset.show !== 'any' && !e.dataset.show.split(',').includes(fx.wfStyle)); }
const FXMAP = {}; for (const d of FXDEF) if (d.k) FXMAP[d.k] = d;
function makeCtl(d, pre) {
  const id = pre + d.k, put = (v) => { fx[d.k] = v; if (d.k === 'utauClean') { applyUtauMode(); } if (d.k.startsWith('pv')) { S.qDirty = true; S.adapt = 1; S.noUp = false; S.upTried = false; } syncControl(d.k); if (d.k === 'wfStyle') syncWf(); syncWhen(); save(); };
  const reg = inp => { (ctrlRefs[d.k] = ctrlRefs[d.k] || []).push(inp); return inp; };
  let el;
  if (d.t === 'color') {
    const inp = reg(h('input', { type: 'color', id, value: fx[d.k], oninput: e => put(e.target.value) }));
    el = h('label', { class: 'cell', for: id, style: 'margin:0' }, h('span', null, d.l), inp);
  } else if (d.t === 'toggle') {
    const inp = reg(h('input', { type: 'checkbox', id, checked: !!fx[d.k], onchange: e => put(e.target.checked) }));
    el = h('label', { class: 'chk', for: id }, inp, h('span', null, d.l));
  } else if (d.t === 'range') {
    const out = h('output', { for: id }, fx[d.k] + d.u);
    const inp = reg(h('input', { type: 'range', id, min: d.min, max: d.max, step: d.step, value: fx[d.k], oninput: e => { put(parseFloat(e.target.value)); if (d.k === 'pad') recalc(); } }));
    if (d.reload) inp.addEventListener('change', () => { if (S.files.some(f => f.fmt === 'MIDI')) msg('Bend range applies to new MIDI files.'); });
    inp.nextOutput = out; inp.u = d.u;
    el = h('div', { class: 'row r' }, h('label', { for: id }, d.l), out, inp);
  } else {
    const sel = reg(h('select', { id, onchange: e => put(e.target.value) }, d.opts.map(o => h('option', { value: o[0] }, o[1]))));
    sel.value = fx[d.k]; el = h('div', { class: 'row' }, h('label', { for: id }, d.l), sel);
    el.style.gridTemplateColumns = 'minmax(0,1fr)';
  }
  const tip = d.tip || TIPS[d.k]; if (tip) el.dataset.tip = tip;
  if (d.show) { el.dataset.show = d.show; wfRows.push(el); }
  if (d.when) whenRows.push({ el, k: d.when[0], v: d.when[1] });
  return el;
}
function buildFx() {
  const pane = $('#fxPane'); let box = pane, first = true;
  for (const d of FXDEF) {
    if (d.ls) continue;
    if (d.sec) {
      const body = h('div', { class: 'acbody' }), det = h('details', { class: 'ac' }, h('summary', null, d.sec), body);
      if (first) { det.open = true; first = false; }
      pane.append(det); box = body; continue;
    }
    if (d.hint) { box.append(h('p', { class: 'hint' }, d.hint)); continue; }
    box.append(makeCtl(d, 'fx-'));
  }
  syncWf(); syncWhen();
  pane.append(h('button', { class: 'btn small', type: 'button', onclick: () => { fx = { ...FX0 }; for (const k in ctrlRefs) syncControl(k); syncVisInputs(); syncWf(); syncWhen(); save(); recalc(); } }, 'Reset effects'));
}
const COLORDEF = [['bg1', 'Background top'], ['bg2', 'Background bottom'], ['rowW', 'Row, white key'], ['rowB', 'Row, black key'], ['grid', 'Grid lines'], ['keyW', 'Key, white'], ['keyB', 'Key, black'], ['play', 'Playhead'], ['pitch', 'Pitch curve'], ['act', 'Active outline'], ['edge', 'Note outline'], ['fg', 'Text']];
const colorRefs = {}, palRefs = [];
function syncColorInputs() {
  for (const [k] of COLORDEF) { const v = S.P[k]; colorRefs[k].value = /^#[0-9a-f]{6}$/i.test(v || '') ? v : (k === 'pitch' ? '#ffffff' : '#808080'); }
  S.P.palette.forEach((c, i) => { if (palRefs[i]) palRefs[i].value = c; });
}
function buildColorUI() {
  const grid = $('#colorGrid'), pal = $('#palette');
  for (const [k, l] of COLORDEF) {
    const id = 'col-' + k, inp = h('input', { type: 'color', id, oninput: e => { look.colors = look.colors || {}; look.colors[k] = e.target.value; updateP(); save(); } });
    colorRefs[k] = inp; grid.append(h('label', { class: 'cell', for: id }, h('span', null, l), inp));
  }
  for (let i = 0; i < 6; i++) {
    const inp = h('input', { type: 'color', 'aria-label': 'Palette color ' + (i + 1), oninput: () => { look.palette = palRefs.map(r => r.value); updateP(); save(); } });
    palRefs.push(inp); pal.append(inp);
  }
}
function recolorTracks(all) { const pal = S.P.palette; let i = 0; if (all) look.tc = {}; for (const { f, t } of allTracks()) { const c = look.tc[tkey(f, t)]; t.color = c || pal[i % pal.length]; i++; } S.ci = i; renderProjects(); if (all) save(); }
function applyPreset(name, auto) {
  if (!PRESETS[name]) return;
  look.preset = name; look.colors = {}; look.palette = null; if (!auto) look.auto = false;
  const p = presetOf(name);
  for (const k of STYLEKEYS) fx[k] = (p.fx && p.fx[k] !== undefined) ? p.fx[k] : FX0[k];
  updateP(); recolorTracks();
  for (const k in ctrlRefs) syncControl(k);
  syncColorInputs(); $('#autoStyle').checked = !!look.auto; save(); buildPresets(); syncShade();
}
function buildPresets() {
  const box = $('#presetGroups'); box.replaceChildren();
  let open = {}; try { open = JSON.parse(localStorage.getItem('utaviewer.pg') || '{}') || {}; } catch (e) {}
  const groups = [['Yours', 'Yours'], ['Editors', 'Editor styles'], ['Characters', 'Characters'], ['Colors', 'Color themes']];
  const btn = name => {
    const P = presetOf(name);
    return h('button', { class: 'preset', type: 'button', 'aria-pressed': String(look.preset === name), onclick: () => applyPreset(name) },
      h('div', { class: 'sw' }, h('i', { style: 'background:' + P.bg1 }), P.palette.slice(0, 4).map(c => h('i', { style: 'background:' + c }))), h('span', null, PRESETS[name].label || name));
  };
  for (const [g, title] of groups) {
    const names = Object.keys(PRESETS).filter(n => PRESETS[n].g === g); if (!names.length) continue;
    const here = names.includes(look.preset), isOpen = g in open ? !!open[g] : (here || g === 'Yours');
    const d = h('details', { class: 'pg' },
      h('summary', null, h('span', { class: 'pgt' }, title), h('span', { class: 'pgn' }, here && !isOpen ? PRESETS[look.preset].label ? PRESETS[look.preset].shade + ' ' + PRESETS[look.preset].label : look.preset : String(names.length))));
    if (isOpen) d.open = true;
    d.addEventListener('toggle', () => { open[g] = d.open; try { localStorage.setItem('utaviewer.pg', JSON.stringify(open)); } catch (e) {} const n = d.querySelector('.pgn'); if (n) n.textContent = here && !d.open ? (PRESETS[look.preset].label ? PRESETS[look.preset].shade + ' ' + PRESETS[look.preset].label : look.preset) : String(names.length); });
    if (g === 'Colors') {
      for (const sh of ['Black', 'White']) {
        d.append(h('div', { class: 'sub' }, sh + ' and a color'));
        d.append(h('div', { class: 'presets' }, names.filter(n => PRESETS[n].shade === sh).map(btn)));
      }
    } else d.append(h('div', { class: 'presets' }, names.map(btn)));
    box.append(d);
  }
  fillQuickThemes();
}
function syncShade() {
  const has = !!(PRESETS[look.preset] && PRESETS[look.preset].alt);
  document.querySelectorAll('#shade button, .qshade').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.v === look.shade)); b.disabled = !has; });
  $('#themeRemove').hidden = !look.themes[look.preset];
  $('#shadeHint').textContent = has ? 'Roll and video only, not the app theme.' : 'Character themes only.';
}
document.querySelectorAll('#shade button').forEach(b => b.addEventListener('click', () => { look.shade = b.dataset.v; applyPreset(look.preset, look.auto); syncShade(); }));
$('#autoStyle').addEventListener('change', e => { look.auto = e.target.checked; save(); });
$('#applyPal').addEventListener('click', () => recolorTracks(true));
$('#resetColors').addEventListener('click', () => applyPreset(look.preset, true));
$('#saveMine').addEventListener('click', () => {
  const o = {}; for (const k of STYLEKEYS) o[k] = fx[k];
  const P = {}; for (const k in S.P) if (!['light', 'pitchRgb', 'edgeRgb', 'actC'].includes(k)) P[k] = S.P[k];
  PRESETS['My theme'] = Object.assign(P, { g: 'Yours', fx: o }); look.mine = PRESETS['My theme'];
  look.preset = 'My theme'; look.colors = {}; look.palette = null; updateP(); save(); buildPresets(); msg('Saved as My theme.', 'ok');
});
// The preview is drawn at the size it is shown (or a chosen scale), never bigger than the video size.
// Recording always switches to the full video size first.
S.adapt = 1;
function previewScale() {
  if (S.fullRes) return 1;
  if (fx.pvQ !== 'auto') return parseFloat(fx.pvQ) || 1;
  const r = cv.getBoundingClientRect(), w = look.size.split('x').map(Number)[0];
  const fit = r.width > 20 ? Math.min(1, r.width * (window.devicePixelRatio || 1) / w) : 1;
  return Math.max(0.25, Math.round(fit * S.adapt * 20) / 20);
}
function applyRes() {
  S.qDirty = false; const [w, hh] = look.size.split('x').map(Number), q = previewScale();
  const nw = Math.max(16, Math.round(w * q / 2) * 2), nh = Math.max(16, Math.round(hh * q / 2) * 2);
  if (cv.width !== nw || cv.height !== nh) { cv.width = nw; cv.height = nh; S.curQ = q; }
}
function setSize() { S.adapt = 1; applyRes(); }
if (window.ResizeObserver) new ResizeObserver(() => { S.qDirty = true; S.wake = performance.now(); }).observe(cv);
$('#size').value = look.size; $('#size').addEventListener('change', e => { look.size = e.target.value; setSize(); save(); });
$('#caption').value = look.caption; $('#caption').addEventListener('input', e => { look.caption = e.target.value; save(); });
$('#fps').value = look.fps; $('#fps').addEventListener('change', e => { look.fps = e.target.value; save(); });
function syncMethod() {
  const ok = exactSupported() && look.bgMode !== 'alpha', exact = look.method !== 'live' && ok;
  $('#method').value = ok ? look.method : 'live'; $('#method').disabled = !ok; $('#rec').textContent = exact ? 'Render video' : 'Record video';
  $('#methodHint').textContent = exact ? 'True frame rate. Can take longer than the song. Works in the background.'
    : (look.bgMode === 'alpha' ? 'Transparent uses live. ' : !exactSupported() ? 'No exact render here (use Chrome, Edge or the app). ' : '') + 'Records in real time. Keep this tab open. Slow computers can drop frames.';
}
$('#method').addEventListener('change', e => { look.method = e.target.value; save(); syncMethod(); });
syncMethod();
$('#mbps').value = look.mbps; $('#mbps').addEventListener('change', e => { look.mbps = e.target.value; save(); });

// tabs
document.querySelectorAll('.tabs button').forEach(b => b.addEventListener('click', () => {
  const rail = b.closest('.rail');
  rail.querySelectorAll('.tabs button').forEach(x => x.setAttribute('aria-selected', x === b));
  rail.querySelectorAll('.pane').forEach(p => { p.hidden = p.dataset.pane !== b.dataset.tab; });
}));

// resizable sidebars
(function () {
  const win = document.querySelector('.win'), KEY = 'utaviewer.rails', DEF = { l: 330, r: 330 }, MIN = 240;
  let w = Object.assign({}, DEF);
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) { w.l = +s.l || DEF.l; w.r = +s.r || DEF.r; } } catch (e) {}
  const maxFor = other => Math.max(MIN, Math.min(640, innerWidth - other - 6 * 2 - 320));
  function apply() {
    w.l = clamp(w.l, MIN, maxFor(w.r)); w.r = clamp(w.r, MIN, maxFor(w.l));
    win.style.setProperty('--wl', w.l + 'px'); win.style.setProperty('--wr', w.r + 'px');
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (e) {} }
  function wire(id, side) {
    const h = document.getElementById(id);
    h.addEventListener('pointerdown', e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('drag'); document.body.classList.add('rzing');
      const x0 = e.clientX, w0 = w[side];
      const mv = ev => { w[side] = w0 + (side === 'l' ? ev.clientX - x0 : x0 - ev.clientX); apply(); };
      const up = () => { h.classList.remove('drag'); document.body.classList.remove('rzing'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); persist(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    h.addEventListener('dblclick', () => { w[side] = DEF[side]; apply(); persist(); });
    h.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      const d = (e.key === 'ArrowRight' ? 1 : -1) * (side === 'l' ? 1 : -1) * (e.shiftKey ? 60 : 20);
      w[side] += d; apply(); persist();
    });
  }
  wire('rzL', 'l'); wire('rzR', 'r'); apply();
  // timeline height
  const tl = document.querySelector('.tl'), hT = document.getElementById('rzT'), TKEY = 'utaviewer.tlh';
  let th = 0; try { th = +localStorage.getItem(TKEY) || 0; } catch (e) {}
  const tlMax = () => Math.max(80, innerHeight - 47 - 24 - 6 - 43 - 150 - 140);
  function applyT() { if (!th) { tl.classList.remove('sized'); return; } th = clamp(th, 50, tlMax()); tl.classList.add('sized'); tl.style.setProperty('--ht', th + 'px'); }
  const curT = () => document.getElementById('tlScroll').getBoundingClientRect().height;
  hT.addEventListener('pointerdown', e => {
    e.preventDefault(); hT.setPointerCapture(e.pointerId); hT.classList.add('drag'); document.body.classList.add('rzing'); document.body.style.cursor = 'row-resize';
    const y0 = e.clientY, h0 = th || curT();
    const mv = ev => { th = h0 + (y0 - ev.clientY); applyT(); };
    const up = () => { hT.classList.remove('drag'); document.body.classList.remove('rzing'); document.body.style.cursor = ''; hT.removeEventListener('pointermove', mv); hT.removeEventListener('pointerup', up); hT.removeEventListener('pointercancel', up); try { localStorage.setItem(TKEY, String(Math.round(th))); } catch (e2) {} };
    hT.addEventListener('pointermove', mv); hT.addEventListener('pointerup', up); hT.addEventListener('pointercancel', up);
  });
  hT.addEventListener('dblclick', () => { th = 0; applyT(); try { localStorage.removeItem(TKEY); } catch (e) {} });
  hT.addEventListener('keydown', e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault(); e.stopPropagation(); th = (th || curT()) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 60 : 20); applyT();
    try { localStorage.setItem(TKEY, String(Math.round(th))); } catch (e2) {}
  });
  applyT(); addEventListener('resize', applyT);
  addEventListener('resize', apply);
})();

// file inputs and drag/drop
$('#btnProj').addEventListener('click', () => $('#fileProj').click());
$('#btnAudio').addEventListener('click', () => $('#fileAudio').click());
$('#fileProj').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
$('#fileAudio').addEventListener('change', e => { addFiles(e.target.files); e.target.value = ''; });
const scr = $('#screen');
['dragenter', 'dragover'].forEach(ev => window.addEventListener(ev, e => { if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) { e.preventDefault(); scr.classList.add('over'); } }));
['dragleave', 'drop'].forEach(ev => window.addEventListener(ev, e => { if (ev === 'drop') { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); } scr.classList.remove('over'); }));

// export
// export range: an empty From means the start, an empty To means the end of the project
function exportRange(whole) {
  const fr = parseFloat($('#expFrom').value), tr = parseFloat($('#expTo').value);
  const from = whole || !isFinite(fr) ? 0 : clamp(fr, 0, S.duration);
  const to = whole || !isFinite(tr) ? S.duration : clamp(tr, 0, S.duration);
  const err = to - from < 0.5 ? (to <= from ? 'The end (' + fmt(to) + ') is before the start (' + fmt(from) + '). Change the To box or press Whole project.' : 'The range has to be at least half a second long.') : '';
  return { from, to, err };
}
function syncRange() {
  const to = $('#expTo'); if (!to) return;
  to.placeholder = S.duration.toFixed(1); to.max = S.duration.toFixed(1); $('#expFrom').max = S.duration.toFixed(1);
  const r = exportRange(false);
  $('#rngInfo').textContent = r.err ? r.err : fmt(r.from) + ' to ' + fmt(r.to) + ' (' + fmt(r.to - r.from) + ')';
  $('#rngInfo').classList.toggle('err', !!r.err);
}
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
// ---- exact render: each frame is drawn at its own moment and encoded with WebCodecs, so the frame rate is what the project says on any computer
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
function finishExport() { const ex = S.exporting; if (ex) ex.ended = true; if (ex) setTimeout(() => { try { ex.rec.stop(); } catch (e) {} }, 400); }
$('#rec').addEventListener('click', () => startExport());
$('#recCancel').addEventListener('click', () => { const ex = S.exporting; if (!ex) return; S.qstop = true; ex.cancel = true; pause(); try { ex.rec && ex.rec.stop(); } catch (e) {} msg('Recording cancelled.'); });
let lastBlob = null, lastExt = 'mp4', lastUrl = null, lastLen = 0;
function showResult(blob, ext, len, fixed) {
  lastBlob = blob; lastExt = ext; lastLen = len || lastLen;
  const base = ((S.files[0] || {}).name || 'utaviewer').replace(/\.[^.]+$/, '');
  $('#result').hidden = false;
  const alpha = look.bgMode === 'alpha';
  $('#resInfo').textContent = (blob.size / 1048576).toFixed(1) + ' MB, ' + ext.toUpperCase() + (ext === 'webm' ? (alpha ? '. Transparent stays WebM.' : '. Convert to MP4 for editors and phones.') : '.') + (fixed ? ' Length stored.' : ' No end time? Press Fix length.');
  $('#resConv').hidden = false; $('#resMp4').hidden = ext !== 'webm' || alpha; $('#resFix').hidden = false;
  const v = $('#resVideo'); v.hidden = true;
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  try { lastUrl = URL.createObjectURL(blob); v.onloadedmetadata = () => { v.hidden = false; }; v.src = lastUrl; } catch (e) {}
  $('#resSave').dataset.name = base + '-utaviewer.' + ext; $('#resSave').hidden = false;
  msg('Video ready.', 'ok');
}

// ---- MP4 conversion with ffmpeg (WebAssembly). Loaded only when asked for; the files live in vendor/ffmpeg, so nothing is downloaded from other sites.
const FF = { urls: null };
const FF_BASE = 'vendor/ffmpeg/';
function loadScript(src) { return new Promise((res, rej) => { const e = document.createElement('script'); e.src = src; e.onload = res; e.onerror = () => { e.remove(); rej(new Error(src + ' could not be loaded')); }; document.head.append(e); }); }
function b64bytes(str) { const bin = atob(str), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return a; }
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

// ---- 1.2: background, portraits, lyric box, look files ----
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
  if (fx.wfStyle === 'bars' || fx.wfStyle === 'keys') {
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
  const dt = S.dt || 0.016, left = keysW, span = W - keysW, n = list.length, hh = H * fx.portSize / 100;
  ctx.save(); ctx.beginPath(); ctx.rect(left, 0, span, H); ctx.clip();
  list.forEach((it, i) => {
    const t = it.t, on = S.act && S.act.some(a => a.t === t), im = it.p.img;
    t._pa = (t._pa || 0) + ((on ? 1 : 0) - (t._pa || 0)) * (1 - Math.exp(-dt * (on ? 14 : 5)));
    const pp = ptOf(t.name), h1 = hh * pp.z / 100, w = h1 * im.naturalWidth / im.naturalHeight, slot = span / n;
    const cx = (n > 1 ? left + slot * (i + 0.5) : fx.portPos === 'l' ? left + w / 2 + span * 0.04 : fx.portPos === 'c' ? left + span / 2 : W - w / 2 - span * 0.04) + pp.x / 100 * span;
    ctx.globalAlpha = clamp(fx.portOpacity / 100 * (fx.portReact ? 0.7 + 0.6 * t._pa : 1), 0, 1);
    ctx.drawImage(im, cx - w / 2, H - h1 + pp.y / 100 * H, w, h1);
  });
  ctx.restore();
}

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
// ---- lip sync: a set of mouth images for each track, picked by the vowel of the note being sung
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
  const cs = t => caseOf(t, fx.lbCase), shadow = fx.lbShadow || !fx.lyrBox;
  ctx.save(); ctx.font = fontStr('lb', fx.lbWeight, fs); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; setSpacing(fx.lbSpacing * sc);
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
  const idle = fx.lbColor === 'custom' ? fx.lbColorC : P.fg, al = fx.lbAlign, off = w => al === 'center' ? (wid - w) / 2 : al === 'right' ? wid - w : 0;
  ctx.font = fontStr('lb', fx.lbWeight, fs);
  const teOf = new Map(L.tokens.map((t, i) => [t, L.tokens[i + 1] ? L.tokens[i + 1].t : (L.t1 || t.t + 0.5)]));
  rows.forEach((r, ri) => {
    let px = off(r.w); const cy = (ri + 0.5) * lh;
    r.items.forEach(it => {
      px += it.gapBefore;
      const kar = fx.lyrKaraoke, on = kar && T >= it.tk.t, te = teOf.get(it.tk), prog = clamp((T - it.tk.t) / Math.max(0.05, te - it.tk.t), 0, 1), live = on && T < te;
      const ks = fx.lbKStyle, ua = fx.lbUnsung / 100;
      if (kar && ks === 'sweep') {
        ctx.globalAlpha = cur.alpha * (on && prog >= 1 ? 0 : ua);
        if (!(on && prog >= 1)) putText(it.txt, px, cy, idle, fx.lbOut, shadow, sc);
        if (on) {
          ctx.save(); ctx.beginPath(); ctx.rect(px - 4 * sc, cy - lh, it.tw * prog + 4 * sc, lh * 2); ctx.clip();
          ctx.globalAlpha = cur.alpha; putText(it.txt, px, cy, sung, fx.lbOut, shadow, sc); ctx.restore();
        }
      } else {
        ctx.globalAlpha = cur.alpha * (kar && !on ? ua : 1);
        if (kar && ks === 'pop' && live) {
          const g = 1 + 0.16 * Math.sin(Math.PI * prog); ctx.save(); ctx.translate(px + it.tw / 2, cy); ctx.scale(g, g); ctx.translate(-(px + it.tw / 2), -cy);
          putText(it.txt, px, cy, sung, fx.lbOut, shadow, sc); ctx.restore();
        } else putText(it.txt, px, cy, on ? sung : idle, fx.lbOut, shadow, sc);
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
      putText(o.t, px, yy + lh2 / 2, on ? sung : idle, fx.lbOut, shadow, sc); px += o.tw + o.sp;
    }
    yy += lh2;
  }
  if (nextTxt) { ctx.font = fontStr('lb', 600, fs * 0.7); ctx.globalAlpha = cur.alpha * 0.5; putText(fitText(nextTxt, wid), off(nW), yy + lh * 0.4, idle, fx.lbOut, shadow, sc); }
  ctx.restore();
}


// ---- Editor tab: the settings that get reached for most, plus per-note lyric editing
function fillQuickThemes() {
  const sel = $('#qTheme'); if (!sel) return; sel.replaceChildren();
  for (const [g, title] of [['Yours', 'Yours'], ['Editors', 'Editor styles'], ['Characters', 'Characters'], ['Colors', 'Color themes']]) {
    const names = Object.keys(PRESETS).filter(n => PRESETS[n].g === g); if (!names.length) continue;
    sel.append(h('optgroup', { label: title }, names.map(n => h('option', { value: n }, PRESETS[n].label ? PRESETS[n].shade + ' ' + PRESETS[n].label : n))));
  }
  sel.value = look.preset;
}
function buildEditor() {
  const q = $('#quick'); if (!q) return;
  const acc = (title, kids, open) => { const d = h('details', { class: 'ac' }, h('summary', null, title), h('div', { class: 'acbody' }, ...kids)); if (open) d.open = true; return d; };
  const ctl = k => makeCtl(FXMAP[k], 'q-');
  const chk = (id, label, get, set) => h('label', { class: 'chk', for: id }, h('input', { type: 'checkbox', id, onchange: e => { set(e.target.checked); syncVisInputs(); save(); } }), h('span', null, label));
  const shade = h('div', { class: 'seg', role: 'group', 'aria-label': 'Viewer light or dark' }, [['dark', 'Dark'], ['light', 'Light']].map(([v, l]) => h('button', { class: 'btn small qshade', type: 'button', 'data-v': v, onclick: () => { look.shade = v; applyPreset(look.preset, look.auto); } }, l)));
  const theme = h('div', { class: 'row stack' }, h('label', { for: 'qTheme' }, 'Theme'), h('select', { id: 'qTheme', onchange: e => applyPreset(e.target.value) }));
  theme.dataset.tip = 'Pick a look for the piano roll and the exported video. The full list with previews is in the Look tab.';
  q.append(
    acc('Quick settings', [theme, shade,
      ctl('pitch'), ctl('pitchMode'), ctl('glow'), ctl('highlight'),
      ctl('lyrics'), ctl('lyricSize'),
      chk('qLyrShow', 'Lyric box', () => fx.lyrShow, v => { fx.lyrShow = v; }),
      chk('qPortShow', 'Portraits', () => fx.portShow, v => { fx.portShow = v; }),
      ctl('wfStyle'), ctl('window'), ctl('noteH'), ctl('follow'), ctl('pvQ'), ctl('pvLite')], true),
    acc('Lyric box text, note by note', [
      h('p', { class: 'hint', id: 'loHint' }),
      ctl('lyrRoll'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn small', type: 'button', id: 'loReset', onclick: () => { look.lo = {}; save(); refreshLines(); } }, 'Undo all edits'),
        h('label', { class: 'chk', for: 'loFollow', style: 'margin:0' }, h('input', { type: 'checkbox', id: 'loFollow' }), h('span', null, 'Follow playback'))),
      h('div', { id: 'loList', class: 'lolist' })], false));
  q.querySelector('#loReset').dataset.tip = 'Put every note back to the lyric written in the project.';
  fillQuickThemes();
}
function renderLoList() {
  const box = $('#loList'), hint = $('#loHint'); if (!box) return;
  box.replaceChildren(); S.loRows = []; S.loIdx = -1;
  if (fx.lyrSrc !== 'notes') { hint.textContent = 'Note-by-note editing works while the lyric box takes its lyrics from the notes (Editor tab).'; return; }
  const src = lyricTrack();
  if (!S.lines.length || !src) { hint.textContent = 'No lyrics found in the loaded notes.'; return; }
  hint.textContent = 'Change what the lyric box shows for each note. Clear a box to hide that note’s syllable. The project and the lyrics on the roll stay as they are unless you turn that on below.';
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

// export shape and range
function syncAspect() { document.querySelectorAll('#aspect button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === look.size))); }
document.querySelectorAll('#aspect button').forEach(b => b.addEventListener('click', () => { look.size = b.dataset.size; $('#size').value = look.size; setSize(); save(); syncAspect(); }));
$('#size').addEventListener('change', syncAspect);
$('#fromHere').addEventListener('click', () => { $('#expFrom').value = S.time.toFixed(1); syncRange(); });
$('#toHere').addEventListener('click', () => { $('#expTo').value = S.time.toFixed(1); syncRange(); });
$('#expFrom').addEventListener('input', syncRange); $('#expTo').addEventListener('input', syncRange);
$('#rngAll').addEventListener('click', () => { $('#expFrom').value = ''; $('#expTo').value = ''; syncRange(); });

// look files
function saveBlobAs(blob, name) {
  if (S.dl) return S.dl.save({ filename: name, data: blob });
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000); return Promise.resolve();
}

// project files (.utav): save and open the whole session, see project.js
const projName = () => ((S.files[0] || {}).name || 'utaviewer').replace(/\.[^.]+$/, '');
async function saveProject() {
  if (!S.files.length) { msg('Load a project first.', 'err'); return; }
  try {
    msg('Saving project...');
    const ls = [], ports = [];
    for (const [track, set] of S.ls) for (const k in set) if (set[k] && set[k].data) ls.push({ track, key: k, dataUrl: set[k].data });
    for (const [track, p] of S.ports) if (p && p.data) ports.push({ track, dataUrl: p.data });
    let audio = null;
    if (S.buf) {
      const raw = S.audioRaw && S.audioRaw.buf === S.buf ? S.audioRaw : null;
      audio = { name: S.bufName, shift: S.shift };
      if (raw) audio.bytes = raw.bytes; else audio.wav = { sampleRate: S.buf.sampleRate, channels: Array.from({ length: Math.min(2, S.buf.numberOfChannels) }, (_, c) => S.buf.getChannelData(c)) };
    }
    let bg = null;
    if (S.bg) bg = S.bg.kind === 'video' ? (S.bg.file ? { kind: 'video', name: S.bg.name, mime: S.bg.file.type, bytes: new Uint8Array(await S.bg.file.arrayBuffer()) } : null) : { kind: 'image', name: S.bg.name, dataUrl: S.bg.data };
    const res = await UVProject.pack({ files: S.files, audio, ls, ports, bg, fx, look, time: S.time, ci: S.ci, appVersion: VERSION });
    await saveBlobAs(new Blob([res.data], { type: 'application/zip' }), projName() + UVProject.EXT);
    msg('Project saved.' + (res.skipped.length ? ' Left out (too large): ' + res.skipped.join(', ') + '.' : ''), res.skipped.length ? 'err' : 'ok');
  } catch (e) { msg('Could not save the project. ' + (e && e.message || ''), 'err'); }
}
async function openProject(file) {
  let r;
  try { r = await UVProject.unpack(new Uint8Array(await file.arrayBuffer()), { makeTm: makeTempoMap }); }
  catch (e) { msg(file.name + ': ' + (e && e.message || 'could not be read'), 'err'); return; }
  pause(); stopSrc();
  // settings: plain values only, anything else falls back to the defaults
  const nfx = { ...FX0 }; for (const k in r.fx) if (k !== '__proto__' && (r.fx[k] === null || typeof r.fx[k] !== 'object')) nfx[k] = r.fx[k];
  for (const k of Object.keys(fx)) delete fx[k]; Object.assign(fx, nfx);
  for (const k of Object.keys(look)) delete look[k]; Object.assign(look, LOOK0, r.look); delete look.__proto__;
  if (!look.colors || typeof look.colors !== 'object') look.colors = {};
  for (const k of ['tc', 'pt', 'ta', 'lo', 'themes']) if (!look[k] || typeof look[k] !== 'object') look[k] = {};
  PRESETS['My theme'] = look.mine || Object.assign({}, PRESETS.Default, { g: 'Yours', fx: {} });
  for (const n in look.themes) { const P = cleanTheme({ dark: look.themes[n], light: look.themes[n].alt, fx: look.themes[n].fx }); if (P) PRESETS[n] = P; else delete look.themes[n]; }
  if (OLD_NAMES[look.preset]) look.preset = OLD_NAMES[look.preset];
  if (!PRESETS[look.preset]) look.preset = 'Default';
  // content
  S.files = r.files.map(f => Object.assign(f, { id: S.nextId++ })); S.ci = r.ci;
  S.ls = new Map(); S.ports = new Map(); S.audioRaw = null; S.buf = null; S.bufName = ''; S.shift = 0;
  const bad = [];
  for (const l of r.ls) { try { const img = await imgFromSrc(l.dataUrl), set = S.ls.get(l.track) || {}; set[l.key] = { data: l.dataUrl, img }; S.ls.set(l.track, set); } catch (e) { bad.push('image'); } }
  for (const p of r.ports) { try { S.ports.set(p.track, { data: p.dataUrl, img: await imgFromSrc(p.dataUrl) }); } catch (e) { bad.push('portrait'); } }
  if (r.audio) {
    try { await ensureCtx(); S.buf = await S.ctx.decodeAudioData(r.audio.bytes.slice().buffer); S.bufName = r.audio.name; S.shift = r.audio.shift; S.audioRaw = { buf: S.buf, name: r.audio.name, bytes: r.audio.bytes }; }
    catch (e) { bad.push('audio'); }
  }
  clearBg();
  if (r.bg) {
    try {
      if (r.bg.kind === 'video') await setBg(new File([r.bg.bytes], r.bg.name, { type: r.bg.mime || 'video/mp4' }));
      else S.bg = { kind: 'image', el: await imgFromSrc(r.bg.dataUrl), data: r.bg.dataUrl, name: r.bg.name };
    } catch (e) { bad.push('background'); }
  }
  // interface
  S.time = clamp(r.time, 0, 1e6); S.prevT = S.time; S.parts.length = 0; S.loop = { a: null, b: null, on: false };
  applyUtauMode(); updateP(); setSize();
  for (const k in ctrlRefs) syncControl(k);
  syncWf(); syncWhen(); syncVisInputs(); syncColorInputs(); buildPresets(); syncShade(); syncAspect(); syncBgMode();
  $('#size').value = look.size; $('#caption').value = look.caption; $('#fps').value = look.fps; $('#mbps').value = look.mbps; $('#autoMp4').checked = !!look.autoMp4; $('#autoStyle').checked = !!look.auto;
  S.linesDirty = true; recalc(); renderProjects(); renderAudio(); renderLs(); renderVis(); save();
  msg('Opened ' + file.name + '.' + (bad.length ? ' Could not restore: ' + [...new Set(bad)].join(', ') + '.' : ''), bad.length ? 'err' : 'ok');
}
$('#btnSave').addEventListener('click', saveProject);
// the desktop app passes in files it was opened with
if (window.uvDesktop) window.uvDesktop.onOpenFiles(list => addFiles(list.map(x => new File([x.bytes], x.name))));
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyS') { e.preventDefault(); saveProject(); } });
$('#themeName').value = look.preset === 'Default' || look.preset === 'My theme' ? '' : look.preset;
$('#themeSave').addEventListener('click', async () => {
  const cur = PRESETS[look.preset] || PRESETS.Default;
  const name = ($('#themeName').value.trim() || (look.preset === 'Default' ? 'My theme' : look.preset)).slice(0, 40);
  const mine = Object.assign({}, S.P); if (look.palette) mine.palette = look.palette.slice();
  const cv_ = variantOut(mine), other = cur.alt ? (look.shade === 'light' ? variantOut(cur) : variantOut(cur.alt)) : null;
  const o = {}; for (const k of STYLEKEYS) o[k] = fx[k];
  const doc = { utaviewer: 'theme', version: VERSION, name };
  if (other) { doc[look.shade === 'light' ? 'light' : 'dark'] = cv_; doc[look.shade === 'light' ? 'dark' : 'light'] = other; } else doc[S.P.light ? 'light' : 'dark'] = cv_;
  doc.fx = o;
  try { await saveBlobAs(new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), name.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.utatheme.json'); msg('Theme saved.', 'ok'); }
  catch (e) { if (!(e && e.code === 'declined')) msg('Could not save the theme.', 'err'); }
});
$('#themeLoad').addEventListener('click', () => $('#fileTheme').click());
$('#fileTheme').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    if (f.size > 200000) throw new Error('big');
    const d = JSON.parse(await f.text()); if (!d || d.utaviewer !== 'theme') throw new Error('not a theme');
    const P = cleanTheme(d); if (!P) throw new Error('empty');
    const name = registerTheme(String(d.name || f.name.replace(/\.utatheme\.json$|\.json$/i, '') || 'Imported theme').slice(0, 40), P);
    if (d.dark && !d.light) look.shade = 'dark'; else if (d.light && !d.dark) look.shade = 'light';
    applyPreset(name); msg('Theme "' + name + '" added.', 'ok'); $('#themeName').value = name;
  } catch (er) { msg('Not a theme file.', 'err'); }
});
$('#themeRemove').addEventListener('click', () => { const n = look.preset; if (!look.themes[n]) return; delete look.themes[n]; delete PRESETS[n]; applyPreset('Default'); msg('Theme removed.', 'ok'); });

// light / dark: follows the system until you pick one
const THEMES = ['auto', 'light', 'dark'];
let theme = 'auto'; try { theme = localStorage.getItem('utaviewer.theme') || 'auto'; } catch (e) {}
if (!THEMES.includes(theme)) theme = 'auto';
function applyTheme() {
  if (theme === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme;
  $('#btnTheme').textContent = 'Theme: ' + theme[0].toUpperCase() + theme.slice(1);
  try { localStorage.setItem('utaviewer.theme', theme); } catch (e) {}
}
$('#btnTheme').addEventListener('click', () => { theme = THEMES[(THEMES.indexOf(theme) + 1) % 3]; applyTheme(); });
applyTheme();

// ---- 1.3: loop region, background modes, second lyric line, render queue ----
// loop
function syncLoopUI() {
  const l = S.loop, ok = l.a != null && l.b != null && l.b > l.a;
  $('#loopBtn').setAttribute('aria-pressed', String(ok && l.on));
  const band = $('#loopBand'); band.hidden = !ok;
  if (ok) { band.style.left = l.a * tlPps + 'px'; band.style.width = (l.b - l.a) * tlPps + 'px'; band.style.opacity = l.on ? 0.22 : 0.08; }
}
function setLoop(a, b) { S.loop.a = a; S.loop.b = b; S.loop.on = b > a + 0.2; if (!S.loop.on) { S.loop.a = S.loop.b = null; } syncLoopUI(); }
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
  $('#bgHint').textContent = look.bgMode === 'alpha' ? 'WebM with alpha. Turn off Piano keys for notes only.'
    : look.bgMode === 'green' ? 'Pure green (#00ff00) to key out.' : '';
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
      pause(); S.files = []; S.ci = 0; S.buf = null; S.bufName = ''; S.shift = 0; S.time = 0;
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

// init
$('#ver').textContent = 'v' + VERSION;
// ---- hover tips: small notes that appear next to a control, and can be switched off
let tipsOn = true; try { tipsOn = localStorage.getItem('utaviewer.tips') !== 'off'; } catch (e) {}
const tipEl = h('div', { id: 'tip', role: 'tooltip', hidden: true }); document.body.append(tipEl);
let tipTimer = 0, tipFor = null;
function hideTip() { clearTimeout(tipTimer); tipFor = null; tipEl.hidden = true; }
function showTip(el) {
  const text = el.dataset.tip; if (!text || !tipsOn) return;
  tipEl.textContent = text; tipEl.hidden = false;
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight, rail = el.closest('.rail');
  let x, y;
  if (rail) { const rr2 = rail.getBoundingClientRect(); x = rail.id === 'railR' ? rr2.left - tw - 10 : rr2.right + 10; y = r.top + r.height / 2 - th / 2; }
  else { x = r.left + r.width / 2 - tw / 2; y = r.bottom + 8; if (y + th > innerHeight - 6) y = r.top - th - 8; }
  tipEl.style.left = Math.round(clamp(x, 6, innerWidth - tw - 6)) + 'px'; tipEl.style.top = Math.round(clamp(y, 6, innerHeight - th - 6)) + 'px';
}
function tipTarget(e) {
  const el = e.target.closest ? e.target.closest('[data-tip],[title]') : null; if (!el) return null;
  if (el.hasAttribute('title')) { if (!el.dataset.tip) el.dataset.tip = el.getAttribute('title'); el.removeAttribute('title'); }
  return el;
}
document.addEventListener('mouseover', e => { const el = tipTarget(e); if (el === tipFor) return; hideTip(); if (!el || !tipsOn) return; tipFor = el; tipTimer = setTimeout(() => showTip(el), 450); });
document.addEventListener('mouseout', e => { if (tipFor && !(e.relatedTarget && tipFor.contains(e.relatedTarget))) hideTip(); });
document.addEventListener('focusin', e => { const el = tipTarget(e); if (el && tipsOn && e.target.matches(':focus-visible')) { hideTip(); tipFor = el; showTip(el); } });
document.addEventListener('focusout', hideTip); document.addEventListener('pointerdown', hideTip); document.addEventListener('scroll', hideTip, true); document.addEventListener('keydown', hideTip);
function syncTipsBtn() { const b = $('#btnTips'); b.textContent = 'Tips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn)); }
$('#btnTips').addEventListener('click', () => { tipsOn = !tipsOn; try { localStorage.setItem('utaviewer.tips', tipsOn ? 'on' : 'off'); } catch (e) {} hideTip(); syncTipsBtn(); msg(tipsOn ? 'Hover tips on.' : 'Hover tips off.'); });
for (const [sel, text] of STATIC_TIPS) document.querySelectorAll(sel).forEach(el => { el.dataset.tip = text; el.removeAttribute('title'); });
syncTipsBtn();
updateP(); setSize(); buildFx(); buildLsCtl(); buildEditor(); buildColorUI(); buildPresets(); syncShade(); recalc(); renderProjects(); setPlayIcon(); syncColorInputs(); syncVisInputs(); syncAspect(); syncBgMode(); renderQueue(); $('#autoStyle').checked = !!look.auto;
msg('Drop project files to begin. Only UST files layer.');
try { const p = window.claude && window.claude.use ? window.claude.use('downloads') : null; if (p) p.then(d => { S.dl = d; }).catch(() => {}); } catch (e) {}
requestAnimationFrame(loop);
// test hook, only with ?test in the address
if (/[?&]test\b/.test(location.search)) window.__uv = { S, fx, look, vowelOf, PRESETS, allTracks, trackLine, applyPreset, buildPresets, seek, draw, parseTracks: null };
})();
