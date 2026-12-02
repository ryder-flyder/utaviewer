// lets the desktop app hand files it was opened with (double click, Open with, command line) to the page
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('uvDesktop', {
  onOpenFiles: cb => { ipcRenderer.on('open-files', (e, list) => cb(list)); ipcRenderer.send('renderer-ready'); }
});
