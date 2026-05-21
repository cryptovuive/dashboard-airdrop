const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (projects) => ipcRenderer.invoke('save-data', projects),
  exportData: (projects) => ipcRenderer.invoke('export-data', projects),
  importData: () => ipcRenderer.invoke('import-data'),
  openLink: (url) => ipcRenderer.invoke('open-link', url),
  notify: (title, body) => ipcRenderer.invoke('notify', title, body),
});
