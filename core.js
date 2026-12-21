// Core: helpers, themes, the settings table (what each control edits), app state and saved settings.
'use strict';

const VERSION = '2.0.0';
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

// text styles. Montserrat ships with the app; the others are fonts that come with the operating system.
const FONT = '"Montserrat","Noto Sans JP","Hiragino Sans","Yu Gothic UI","Meiryo","Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Microsoft YaHei UI","PingFang SC","Noto Sans SC",sans-serif';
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
  glow: 'Glow around notes and the pitch line. 0 is off.',
  sparks: 'Sparks at the playhead on each note.',
  pulse: 'Playhead swells on the beat.',
  pitch: 'Draw the pitch curve over the notes.',
  pitchMode: 'How the curve appears.',
  pitchColor: 'Theme color, track tint, or track color.',
  lineGap: 'Notes closer than this share one line. 0 breaks at every gap.',
  pitchSmooth: 'Rounds off sharp corners in the pitch line. 0 shows the file as it is.',
  trail: 'How long the trail lasts.',
  head: 'Dot where the line meets the playhead.',
  bend: 'Semitones for a full bend, MIDI only. Applies to files added after.',
  lyricMode: 'Lyric inside or above the note.',
  stFont: 'System fonts, so they vary by computer.',
  stColor: 'Auto picks black or white per note. The lyric box uses the theme color.',
  stOut: 'Edge around letters. Helps on busy backgrounds.',
  stShadow: 'Always on in the lyric box when its panel is off.',
  lyOwn: 'Use a style of its own for note lyrics.',
  lbOwn: 'Use a style of its own for the lyric box.',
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
  portArr: 'How portraits are placed when several tracks have one.',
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
  ['#btnProj', 'Open a project or an audio file. Only UST files layer; others replace.'],
  ['#btnSave', 'Save everything as a .utav project. Ctrl+S.'],
  ['#btnTheme', 'App theme only.'],
  ['#btnTips', 'Hover hints on or off.'],
  ['#btnExport', 'Size, range and render. Key: 4'],
  ['#rzL', 'Drag to resize. Double-click resets.'],
  ['#rzT', 'Drag to resize. Double-click resets.'],
  ['#rzR', 'Drag to resize. Double-click resets.'],
  ['.tabs [data-tab=proj]', 'Files, tracks, images and lyrics. Key: 1'],
  ['.tabs [data-tab=fx]', 'Everything drawn on the piano roll. Key: 2'],
  ['.tabs [data-tab=look]', 'Themes, colors and caption. Key: 3'],
  ['#tlBody', 'Click to seek. Drag the audio lane to slide it (Alt: free). Shift-drag loops.'],
  ['#toStart', 'Start. Key: Home'],
  ['#play', 'Play or pause. Key: Space'],
  ['#tlZoom', 'Zoom the timeline.'],
  ['label[for=autoStyle]', 'Use the style of the file\u2019s program.'],
  ['#shade', 'Character themes only.'],
  ['#applyPal', 'Reset track colors to the palette.'],
  ['#resetColors', 'Back to the theme colors.'],
  ['#saveMine', 'Keep this look as My theme.'],
  ['#size', 'Preview and video size.'],
  ['#sizeW', 'Any size from 64 to 4096. Even numbers only.'],
  ['#sizeSwap', 'Turn it sideways or upright.'],
  ['#expPreset', 'Sets size, frame rate, quality and background in one go.'],
  ['#btnUndo', 'Undo a change to settings or tracks. Key: Ctrl+Z'],
  ['#btnRedo', 'Redo. Key: Ctrl+Shift+Z'],
  ['#lyrLrc', 'Timed lyrics for players. Follows the Range in Export.'],
  ['#lyrSrt', 'Subtitles for video editors. Follows the Range in Export.'],
  ['#caption', 'Title in the top left.'],
  ['#themeName', 'Name inside the theme file.'],
  ['#themeSave', 'Save a shareable theme file.'],
  ['#themeLoad', 'Add a theme file.'],
  ['#themeRemove', 'Delete this theme.'],
  ['label[for=portShow]', 'Opacity and size are in Visuals. Zoom and position are per portrait.'],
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
  { k: 'pitchSmooth', t: 'range', l: 'Smoothing', min: 0, max: 80, step: 5, u: ' ms' },
  { k: 'trail', t: 'range', l: 'Trail length', min: 0.2, max: 4, step: 0.1, u: 's' },
  { k: 'head', t: 'toggle', l: 'Head dot' },
  { k: 'bend', t: 'range', l: 'Bend range', min: 1, max: 24, step: 1, u: 'st', reload: true },
  { sec: 'Lyric style' },
  { k: 'stFont', t: 'select', l: 'Font', opts: FONT_OPTS },
  { k: 'stWeight', t: 'select', l: 'Weight', opts: [['auto', 'Auto'], ...WEIGHTS] },
  { k: 'stItalic', t: 'toggle', l: 'Italic' },
  { k: 'stCase', t: 'select', l: 'Case', opts: CASES },
  { k: 'stSpacing', t: 'range', l: 'Spacing', min: -1, max: 8, step: 0.5, u: ' px' },
  { k: 'stColor', t: 'select', l: 'Text color', opts: [['auto', 'Auto'], ['theme', 'Theme'], ['custom', 'Custom']] },
  { k: 'stColorC', t: 'color', l: 'Custom color', when: ['stColor', 'custom'] },
  { k: 'stOut', t: 'range', l: 'Outline', min: 0, max: 6, step: 0.5, u: ' px' },
  { k: 'stShadow', t: 'toggle', l: 'Shadow' },
  { sec: 'Note lyrics' },
  { k: 'lyrics', t: 'toggle', l: 'Show lyrics' },
  { k: 'utauClean', t: 'toggle', l: 'Clean UTAU lyrics' },
  { k: 'lyricMode', t: 'select', l: 'Placement', opts: [['auto', 'Auto'], ['inside', 'Inside'], ['above', 'Above']] },
  { k: 'lyricSize', t: 'range', l: 'Lyric size', min: 50, max: 180, step: 5, u: '%' },
  { k: 'lyOwn', t: 'toggle', l: 'Own style' },
  { k: 'lyFont', t: 'select', l: 'Font', opts: FONT_OPTS, when: ['lyOwn', true] },
  { k: 'lyWeight', t: 'select', l: 'Weight', opts: [['auto', 'Auto'], ...WEIGHTS], when: ['lyOwn', true] },
  { k: 'lyItalic', t: 'toggle', l: 'Italic', when: ['lyOwn', true] },
  { k: 'lyCase', t: 'select', l: 'Case', opts: CASES, when: ['lyOwn', true] },
  { k: 'lySpacing', t: 'range', l: 'Spacing', min: -1, max: 8, step: 0.5, u: ' px', when: ['lyOwn', true] },
  { k: 'lyColor', t: 'select', l: 'Text color', opts: [['auto', 'Auto'], ['theme', 'Theme'], ['custom', 'Custom']], when: ['lyOwn', true] },
  { k: 'lyColorC', t: 'color', l: 'Custom color', when: [['lyOwn', true], ['lyColor', 'custom']] },
  { k: 'lyOut', t: 'range', l: 'Outline', min: 0, max: 6, step: 0.5, u: ' px', when: ['lyOwn', true] },
  { k: 'lyShadow', t: 'toggle', l: 'Shadow', when: ['lyOwn', true] },
  { sec: 'Lyric box' },
  { k: 'lyrPos', t: 'select', l: 'Corner', opts: [['br', 'Bottom right'], ['bl', 'Bottom left'], ['bc', 'Bottom center'], ['tr', 'Top right'], ['tl', 'Top left']] },
  { k: 'lyrSize', t: 'range', l: 'Size', min: 50, max: 220, step: 5, u: '%' },
  { k: 'lyrKaraoke', t: 'toggle', l: 'Karaoke' },
  { k: 'lbKStyle', t: 'select', l: 'Karaoke style', opts: [['switch', 'Color change'], ['sweep', 'Sweep'], ['underline', 'Underline'], ['pop', 'Pop']], when: ['lyrKaraoke', true] },
  { k: 'lbUnsung', t: 'range', l: 'Unsung opacity', min: 20, max: 100, step: 1, u: '%', when: ['lyrKaraoke', true] },
  { k: 'lyrBox', t: 'toggle', l: 'Panel' },
  { k: 'lyrNext', t: 'toggle', l: 'Next line' },
  { k: 'lyrRoll', t: 'toggle', l: 'Edits on roll' },
  { k: 'lbOwn', t: 'toggle', l: 'Own style' },
  { k: 'lbFont', t: 'select', l: 'Font', opts: FONT_OPTS, when: ['lbOwn', true] },
  { k: 'lbWeight', t: 'select', l: 'Weight', opts: WEIGHTS, when: ['lbOwn', true] },
  { k: 'lbItalic', t: 'toggle', l: 'Italic', when: ['lbOwn', true] },
  { k: 'lbCase', t: 'select', l: 'Case', opts: CASES, when: ['lbOwn', true] },
  { k: 'lbSpacing', t: 'range', l: 'Spacing', min: -1, max: 8, step: 0.5, u: ' px', when: ['lbOwn', true] },
  { k: 'lbColor', t: 'select', l: 'Text color', opts: [['theme', 'Theme'], ['custom', 'Custom']], when: ['lbOwn', true] },
  { k: 'lbColorC', t: 'color', l: 'Custom color', when: [['lbOwn', true], ['lbColor', 'custom']] },
  { k: 'lbOut', t: 'range', l: 'Outline', min: 0, max: 6, step: 0.5, u: ' px', when: ['lbOwn', true] },
  { k: 'lbShadow', t: 'toggle', l: 'Shadow', when: ['lbOwn', true] },
  { k: 'lbAlign', t: 'select', l: 'Align', opts: [['left', 'Left'], ['center', 'Centered'], ['right', 'Right']] },
  { k: 'lbLine', t: 'range', l: 'Line height', min: 100, max: 200, step: 5, u: '%' },
  { k: 'lbSec', t: 'range', l: 'Second line size', min: 40, max: 100, step: 1, u: '%' },
  { k: 'lbLit', t: 'select', l: 'Sung color', opts: [['theme', 'Theme'], ['track', 'Track'], ['custom', 'Custom']] },
  { k: 'lbLitC', t: 'color', l: 'Custom sung', when: ['lbLit', 'custom'] },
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
  { k: 'portOpacity', t: 'range', l: 'Opacity', min: 5, max: 100, step: 1, u: '%' },
  { k: 'portSize', t: 'range', l: 'Size', min: 30, max: 140, step: 1, u: '%' },
  { k: 'portPos', t: 'select', l: 'Position', opts: [['r', 'Right'], ['c', 'Center'], ['l', 'Left']] },
  { k: 'portReact', t: 'toggle', l: 'Brighten on sing' },
  { k: 'portArr', t: 'select', l: 'Several portraits', opts: [['row', 'Row'], ['overlap', 'Overlapping'], ['sides', 'Left and right'], ['active', 'Singer larger']] },
  { k: 'bgDim', t: 'range', l: 'Dim', min: 0, max: 95, step: 1, u: '%' },
  { k: 'bgBlur', t: 'range', l: 'Blur', min: 0, max: 24, step: 1, u: 'px' },
  { sec: 'Audio visualizer' },
  { hint: 'Needs audio.' },
  { k: 'wfStyle', t: 'select', l: 'Style', opts: [['off', 'Off'], ['scope', 'Scope'], ['bars', 'Bars'], ['keys', 'Keys'], ['area', 'Area'], ['ring', 'Ring']] },
  { k: 'wfColor', show: 'any', t: 'select', l: 'Colors', opts: [['theme', 'Theme'], ['custom', 'Custom']] },
  { k: 'wfColA', show: 'any', t: 'color', l: 'Color 1' },
  { k: 'wfColB', show: 'any', t: 'color', l: 'Color 2' },
  { k: 'wfOpacity', show: 'any', t: 'range', l: 'Opacity', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfGain', show: 'any', t: 'range', l: 'Sensitivity', min: 25, max: 300, step: 5, u: '%' },
  { k: 'wfOver', show: 'any', t: 'toggle', l: 'Draw over notes' },
  { k: 'wfW', show: 'any', t: 'range', l: 'Width', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfH', show: 'scope,bars,area,ring', t: 'range', l: 'Height', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfPX', show: 'any', t: 'range', l: 'X position', min: 0, max: 100, step: 1, u: '%' },
  { k: 'wfPY', show: 'scope,bars,area,ring', t: 'range', l: 'Y position', min: 0, max: 100, step: 1, u: '%' },
  { k: 'wfScopeW', show: 'scope', t: 'range', l: 'Line width', min: 1, max: 10, step: 0.5, u: 'px' },
  { k: 'wfScopeY', show: 'scope', t: 'range', l: 'Scope height', min: 10, max: 90, step: 1, u: '%' },
  { k: 'wfBarN', show: 'bars,area,ring', t: 'range', l: 'Bar count', min: 16, max: 128, step: 8, u: '' },
  { k: 'wfBarH', show: 'bars,area,ring', t: 'range', l: 'Bar height', min: 10, max: 100, step: 1, u: '%' },
  { k: 'wfBarPos', show: 'bars,area', t: 'select', l: 'Bar position', opts: [['bottom', 'Bottom'], ['top', 'Top'], ['center', 'Mirrored']] },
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
  { sec: 'Preview speed' },
  { k: 'pvQ', t: 'select', l: 'Quality', opts: [['auto', 'Auto'], ['1', 'Full'], ['0.75', '75%'], ['0.5', '50%'], ['0.33', '33%']] },
  { k: 'pvFps', t: 'select', l: 'Frame rate', opts: [['max', 'Max'], ['30', '30 fps']] },
  { k: 'pvLite', t: 'toggle', l: 'Light preview' }
];
const FX0 = { stFont: 'sans', stWeight: 'auto', stItalic: false, stCase: 'asis', stSpacing: 0, stColor: 'auto', stColorC: '#ffffff', stOut: 0, stShadow: false, lyOwn: false, lbOwn: false, pitchSmooth: 0, playOp: 100, wfStyle: 'off', wfW: 100, wfH: 100, wfPX: 50, wfPY: 50, wfColor: 'theme', wfColA: '#39c5bb', wfColB: '#ff6fae', wfOpacity: 60, wfGain: 100, wfOver: false, wfScopeW: 2.5, wfScopeY: 50, wfBarN: 64, wfBarH: 55, wfBarPos: 'bottom', wfKeyLen: 55, wfKeySide: 'left', highlight: true, flash: true, progress: true, glow: 14, glowColor: 'track', sparks: true, pulse: false, pitch: true, pitchMode: 'reveal', pitchColor: 'theme', pitchW: 3, lineGap: 0.35, trail: 1.4, head: true, bend: 2, lyrics: true, lyricMode: 'auto', lyricSize: 100, noteH: 78, round: 20, outline: 0, dim: 45, rows: true, rowTint: true, window: 6, playPos: 25, pad: 3, gridDiv: 'auto', follow: false, followSens: 3, followRows: 24, keys: true, grid: true, lyrShow: false, lyrSrc: 'notes', lyrPos: 'br', lyrSize: 100, lyrKaraoke: true, lyrBox: true, lyrNext: false, portShow: false, portPos: 'r', portSize: 90, portOpacity: 30, portReact: true, portArr: 'row', bgDim: 40, bgBlur: 0, lyr2: 'off', lyFont: 'sans', lyWeight: 'auto', lyItalic: false, lyCase: 'asis', lySpacing: 0, lyColor: 'auto', lyColorC: '#ffffff', lyOut: 0, lyShadow: false, lyrRoll: false, lbFont: 'sans', lbWeight: '650', lbItalic: false, lbCase: 'asis', lbSpacing: 0, lbAlign: 'left', lbLine: 130, lbSec: 62, lbColor: 'theme', lbColorC: '#ffffff', lbLit: 'theme', lbLitC: '#ffd54a', lbOut: 0, lbShadow: false, lbPanel: 'theme', lbPanelC: '#000000', lbPanelA: 80, lbRadius: 14, lbPad: 100, lbKStyle: 'switch', lbUnsung: 62, pvQ: 'auto', pvFps: 'max', pvLite: false, utauClean: true, lsOn: false, lsSize: 90, lsPos: 'r', lsOpacity: 100, lsHold: 60, lsFade: 0, lsPop: 0 };
const STYLEKEYS = ['highlight', 'flash', 'progress', 'glow', 'glowColor', 'sparks', 'pulse', 'pitch', 'pitchMode', 'pitchColor', 'pitchW', 'lineGap', 'trail', 'head', 'noteH', 'round', 'outline', 'dim', 'rows', 'rowTint'];
const LOOK0 = { perTrack: false, snap: false, preset: 'Default', auto: true, colors: {}, palette: null, mine: null, caption: '', size: '1920x1080', fps: '60', mbps: '16', autoMp4: true, method: 'exact', lyricText: '', lyricText2: '', lyrTrack: 'auto', bgMode: 'normal', shade: 'dark', tc: {}, pt: {}, alphaCodec: 'qtrle', themes: {} };
// older saves kept note lyrics and the lyric box styles apart: the box becomes the shared style and note lyrics keep their own only if they differed
function migrateFx(o) {
  if (!o || 'stFont' in o || !('lbFont' in o || 'lyFont' in o)) return o;
  const g = k => (k in o ? o[k] : FX0[k]);
  for (const k of ['Font', 'Italic', 'Case', 'Spacing', 'ColorC', 'Out', 'Shadow']) o['st' + k] = g('lb' + k);
  o.stWeight = g('lbWeight') === '650' ? 'auto' : g('lbWeight');
  o.stColor = g('lbColor') === 'custom' ? 'custom' : g('lyColor') === 'theme' ? 'theme' : 'auto';
  o.lyOwn = ['Font', 'Italic', 'Case', 'Spacing', 'ColorC', 'Out', 'Shadow', 'Weight', 'Color'].some(k => String(g('ly' + k)) !== String(o['st' + k]));
  o.lbOwn = false; return o;
}
let fx = { ...FX0 }, look = { ...LOOK0 };
try { const s = JSON.parse(localStorage.getItem('utaviewer.v2') || 'null'); if (s) { Object.assign(fx, migrateFx(s.fx || {})); Object.assign(look, s.look || {}); if (look.size === '1280x720' && look.fps === '30' && look.mbps === '8') Object.assign(look, { size: LOOK0.size, fps: LOOK0.fps, mbps: LOOK0.mbps }); } } catch (e) {}
if (look.mine) PRESETS['My theme'] = look.mine; else PRESETS['My theme'] = Object.assign({}, PRESETS.Default, { g: 'Yours', fx: {} });
if (!look.colors) look.colors = {};
if (!look.tc || typeof look.tc !== 'object') look.tc = {};
if (!look.pt || typeof look.pt !== 'object') look.pt = {};
if (!look.ta || typeof look.ta !== 'object') look.ta = {};
if (!look.lo || typeof look.lo !== 'object') look.lo = {};   // per-note lyric edits: 'file|track|ms' -> text
if (!look.themes || typeof look.themes !== 'object') look.themes = {};
if (!look.styles || typeof look.styles !== 'object' || Array.isArray(look.styles)) look.styles = {};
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
const save = () => { if (!saveT) saveT = setTimeout(saveNow, 350); if (typeof histSoon === 'function') histSoon(); };
addEventListener('pagehide', () => { if (saveT) { clearTimeout(saveT); saveNow(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) { clearTimeout(saveT); saveNow(); } });

const S = { ls: new Map(), files: [], time: 0, duration: 10, playing: false, range: { lo: 57, hi: 79 }, tm: null, ctx: null, master: null, dest: null, buf: null, bufName: '', src: null, shift: 0, c0: 0, t0: 0, prevT: 0, parts: [], nextId: 1, ci: 0, exporting: null, scrub: false, dl: null, last: 0, ports: new Map(), bg: null, lines: [], lines2: [], linesDirty: true, loop: { a: null, b: null, on: false }, queue: [], stems: [], markers: [] };
const cv = $('#cv'), ctx = cv.getContext('2d');

// status
function msg(text, kind) { S.wake = performance.now(); const m = $('#msg'); m.textContent = text || ''; m.className = 'status' + (kind ? ' ' + kind : ''); }
