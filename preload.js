const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (projects) => ipcRenderer.invoke('save-data', projects),
  exportData: (projects) => ipcRenderer.invoke('export-data', projects),
  importData: () => ipcRenderer.invoke('import-data'),
  openLink: (url) => ipcRenderer.invoke('open-link', url),
  openFolder: (path) => ipcRenderer.invoke('open-folder', path),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  scanScripts: (folderPath) => ipcRenderer.invoke('scan-scripts', folderPath),
  runScript: (opts) => ipcRenderer.invoke('run-script', opts),
  stopScript: (projectId) => ipcRenderer.invoke('stop-script', projectId),
  isRunning: (projectId) => ipcRenderer.invoke('is-running', projectId),
  notify: (title, body) => ipcRenderer.invoke('notify', title, body),
  onScriptOutput: (callback) => ipcRenderer.on('script-output', (_, data) => callback(data)),
});
