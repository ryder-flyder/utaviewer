const { app, BrowserWindow, Menu, shell, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const isMac = process.platform === 'darwin', isLinux = process.platform === 'linux';

// serve from a custom scheme so workers and fetch work like on the website
protocol.registerSchemesAsPrivileged([{ scheme: 'utaviewer', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

// the Chromium sandbox often can't start for unpacked apps on Linux
if (isLinux) app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

// graphics: the GPU draws the page and encodes video wherever the drivers allow it.
// --software (or UTAVIEWER_SOFTWARE=1) turns that off if a graphics driver misbehaves; --low-memory trades some safety for about 60 MB less RAM.
const software = process.argv.includes('--software') || process.env.UTAVIEWER_SOFTWARE === '1';
if (software) app.disableHardwareAcceleration();
else {
  const sw = (k, v) => app.commandLine.appendSwitch(k, v);
  sw('enable-gpu-rasterization');
  const feats = ['CanvasOopRasterization'];
  // Linux blocklists the GPU on many setups that work fine, and can encode video through VA-API
  if (isLinux) { sw('ignore-gpu-blocklist'); sw('ozone-platform-hint', 'auto'); feats.push('VaapiVideoEncoder', 'VaapiVideoDecoder', 'VaapiIgnoreDriverChecks'); }
  sw('enable-features', feats.join(','));
}
if (process.argv.includes('--low-memory')) app.commandLine.appendSwitch('in-process-gpu');
// a covered or minimized window must not slow down a render, and nothing here needs these services
app.commandLine.appendSwitch('disable-features', ['CalculateNativeWinOcclusion', 'MediaRouter', 'OptimizationHints', 'Translate'].join(','));
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('disable-breakpad');

function menu() {
  if (!isMac) { Menu.setApplicationMenu(null); return; }
  // macOS needs a menu for Cmd+Q, copy and paste
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: 'appMenu' }, { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
    { role: 'windowMenu' }
  ]));
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 900, minHeight: 600,
    icon: path.join(__dirname, 'icon.png'), backgroundColor: '#0c0d10', autoHideMenuBar: true, title: 'UtaViewer', show: false,
    webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false, spellcheck: false }
  });
  // show the window once the first page is painted: no white flash, and it feels faster
  win.once('ready-to-show', () => win.show());
  setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) win.show(); }, 3000);
  menu();
  win.loadURL('utaviewer://app/index.html' + (process.env.UTAVIEWER_TEST ? '?test' : ''));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  return win;
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

app.whenReady().then(() => {
  protocol.handle('utaviewer', req => {
    const rel = decodeURIComponent(new URL(req.url).pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.normalize(path.join(__dirname, rel));
    if (!file.startsWith(__dirname + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => app.quit());
