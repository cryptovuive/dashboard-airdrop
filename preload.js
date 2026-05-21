const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  loadData: () => ipcRenderer.invoke('load-data'),
  saveData: (projects) => ipcRenderer.invoke('save-data', projects),
  exportData: (projects) => ipcRenderer.invoke('export-data', projects),
  importData: () => ipcRenderer.invoke('import-data'),
});
