// Packages the web files with Electron for this system. UV_PLATFORM and UV_ARCH override the target.
const fs = require('fs');
const path = require('path');
const { packager } = require('@electron/packager');

const root = path.join(__dirname, '..');
const app = path.join(__dirname, 'app');
fs.rmSync(app, { recursive: true, force: true });
fs.mkdirSync(app, { recursive: true });
for (const f of ['index.html', 'style.css', 'parsers.js', 'lyrics.js', 'project.js', 'i18n.js', 'core.js', 'files.js', 'draw.js', 'export.js', 'panels.js', 'visuals.js', 'lipsync.js', 'editor.js', 'session.js', 'queue.js', 'tips.js', 'history.js', 'exportui.js', 'a11y.js', 'tracks.js', 'timeline.js', 'viewzoom.js', 'exportdlg.js', 'mode.js', 'main.js', 'favicon.svg', 'LICENSE']) fs.copyFileSync(path.join(root, f), path.join(app, f));
fs.cpSync(path.join(root, 'vendor'), path.join(app, 'vendor'), { recursive: true });
fs.cpSync(path.join(root, 'lang'), path.join(app, 'lang'), { recursive: true });
fs.mkdirSync(path.join(app, 'docs'), { recursive: true });
fs.copyFileSync(path.join(root, 'docs', 'UtaViewer-Manual.pdf'), path.join(app, 'docs', 'UtaViewer-Manual.pdf'));
fs.copyFileSync(path.join(__dirname, 'main.js'), path.join(app, 'main.js'));
fs.copyFileSync(path.join(__dirname, 'preload.js'), path.join(app, 'preload.js'));
fs.copyFileSync(path.join(__dirname, 'icons', 'icon.png'), path.join(app, 'icon.png'));
fs.writeFileSync(path.join(app, 'package.json'), JSON.stringify({
  name: 'utaviewer', productName: 'UtaViewer', version: require('./package.json').version,
  description: 'Vocal synth project viewer and video exporter.',
  main: 'main.js', license: 'MIT'
}, null, 2));

const platform = process.env.UV_PLATFORM || process.platform, arch = process.env.UV_ARCH || process.arch;
const opts = {
  dir: app, name: 'UtaViewer', platform, arch, out: path.join(__dirname, 'dist'), overwrite: true, asar: { unpackDir: 'docs' },
  icon: path.join(__dirname, 'icons', platform === 'win32' ? 'icon.ico' : platform === 'darwin' ? 'icon.icns' : 'icon.png'),
  prune: true, derefSymlinks: true,
  extendInfo: { CFBundleDocumentTypes: [{ CFBundleTypeName: 'UtaViewer project', CFBundleTypeRole: 'Editor', LSHandlerRank: 'Owner', CFBundleTypeExtensions: ['utav'] }] },
  appBundleId: 'io.github.ryderflyder.utaviewer', appCategoryType: 'public.app-category.video'
};
// Apple Silicon won't run unsigned apps, so use an ad-hoc signature
if (platform === 'darwin') opts.osxSign = { identity: '-', identityValidation: false, optionsForFile: () => ({ hardenedRuntime: false }) };

// English only: the other language packs are tens of MB the app never uses
function slim(dir) {
  const hits = [];
  (function walk(d, depth) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 5 && !/node_modules|app\.asar/.test(e.name)) walk(f, depth + 1); if (e.name === 'locales') hits.push(f); }
    }
  })(dir, 0);
  for (const l of hits) for (const f of fs.readdirSync(l)) if (f.endsWith('.pak') && f !== 'en-US.pak') fs.rmSync(path.join(l, f), { force: true });
}
packager(opts).then(p => { for (const d of p) { try { slim(d); } catch (e) {} } console.log('Built:', p.join(', ')); }).catch(e => { console.error(e); process.exit(1); });
