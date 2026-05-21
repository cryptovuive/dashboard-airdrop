const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');

const dataPath = path.join(app.getPath('userData'), 'projects.json');

function loadData() {
  try {
    if (fs.existsSync(dataPath)) return JSON.parse(fs.readFileSync(dataPath, 'utf-8'));
  } catch (e) { console.error('Load error:', e); }
  return null;
}

function saveData(projects) {
  try { fs.writeFileSync(dataPath, JSON.stringify(projects, null, 2), 'utf-8'); return true; }
  catch (e) { console.error('Save error:', e); return false; }
}

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1000,
    minHeight: 600,
    title: '🚀 Airdrop Manager',
    backgroundColor: '#0a0e17',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: path.join(__dirname, 'assets', 'icon.png'),
  });

  mainWindow.loadFile('renderer/index.html');

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// IPC
ipcMain.handle('load-data', () => loadData());
ipcMain.handle('save-data', (_, projects) => saveData(projects));

ipcMain.handle('open-link', (_, url) => {
  if (url && url.startsWith('http')) shell.openExternal(url);
});

ipcMain.handle('export-data', async (_, projects) => {
  const { filePath, canceled } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export Projects',
    defaultPath: `airdrop-projects-${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'JSON', extensions: ['json'] }],
  });
  if (canceled || !filePath) return false;
  fs.writeFileSync(filePath, JSON.stringify(projects, null, 2), 'utf-8');
  return true;
});

ipcMain.handle('import-data', async () => {
  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: 'Import Projects',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  });
  if (canceled || !filePaths.length) return null;
  try { return JSON.parse(fs.readFileSync(filePaths[0], 'utf-8')); }
  catch { return null; }
});

ipcMain.handle('notify', (_, title, body) => {
  try { new Notification({ title, body }).show(); } catch {}
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
