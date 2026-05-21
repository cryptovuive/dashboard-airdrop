const { app, BrowserWindow, ipcMain, dialog, shell, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const dataPath = path.join(app.getPath('userData'), 'projects.json');
const logsDir = path.join(app.getPath('userData'), 'logs');

// Ensure logs directory exists
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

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

function getLogPath(projectId) {
  return path.join(logsDir, `${projectId}.log`);
}

function appendLog(projectId, text) {
  try { fs.appendFileSync(getLogPath(projectId), text); } catch {}
}

function clearLog(projectId) {
  try { fs.writeFileSync(getLogPath(projectId), ''); } catch {}
}

let mainWindow;
let runningProcesses = {};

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

ipcMain.handle('open-folder', (_, folderPath) => {
  if (folderPath && fs.existsSync(folderPath)) shell.openPath(folderPath);
});

ipcMain.handle('select-folder', async () => {
  const { filePaths, canceled } = await dialog.showOpenDialog(mainWindow, {
    title: 'Chọn thư mục tool',
    properties: ['openDirectory'],
  });
  if (canceled || !filePaths.length) return null;
  return filePaths[0];
});

ipcMain.handle('scan-scripts', (_, folderPath) => {
  if (!folderPath || !fs.existsSync(folderPath)) return [];
  try {
    const files = fs.readdirSync(folderPath);
    const scripts = [];
    // Priority: start.bat > start.sh > *.py > *.js > *.ts
    const startBat = files.find(f => f.toLowerCase() === 'start.bat');
    const startSh = files.find(f => f.toLowerCase() === 'start.sh');
    if (startBat) scripts.push({ name: startBat, type: 'bat', priority: 0 });
    if (startSh) scripts.push({ name: startSh, type: 'sh', priority: 1 });
    files.filter(f => f.endsWith('.py')).forEach(f => scripts.push({ name: f, type: 'py', priority: 2 }));
    files.filter(f => f.endsWith('.js')).forEach(f => scripts.push({ name: f, type: 'js', priority: 3 }));
    files.filter(f => f.endsWith('.ts')).forEach(f => scripts.push({ name: f, type: 'ts', priority: 4 }));
    files.filter(f => f.endsWith('.sh') && f.toLowerCase() !== 'start.sh').forEach(f => scripts.push({ name: f, type: 'sh', priority: 5 }));
    files.filter(f => f.endsWith('.bat') && f.toLowerCase() !== 'start.bat').forEach(f => scripts.push({ name: f, type: 'bat', priority: 6 }));
    scripts.sort((a, b) => a.priority - b.priority);
    return scripts;
  } catch { return []; }
});

ipcMain.handle('run-script', (_, { projectId, folderPath, scriptName, scriptType }) => {
  if (!folderPath || !fs.existsSync(folderPath)) {
    return { success: false, error: 'Thư mục không tồn tại' };
  }

  // Kill existing process for this project
  if (runningProcesses[projectId]) {
    try { runningProcesses[projectId].kill(); } catch {}
    delete runningProcesses[projectId];
  }

  let cmd, args;
  const fullPath = path.join(folderPath, scriptName);

  switch (scriptType) {
    case 'bat':
      cmd = 'cmd';
      args = ['/c', fullPath];
      break;
    case 'sh':
      cmd = 'bash';
      args = [fullPath];
      break;
    case 'py':
      cmd = 'python';
      args = [fullPath];
      break;
    case 'js':
      cmd = 'node';
      args = [fullPath];
      break;
    case 'ts':
      cmd = 'npx';
      args = ['ts-node', fullPath];
      break;
    default:
      return { success: false, error: 'Loại file không hỗ trợ' };
  }

  try {
    const proc = spawn(cmd, args, {
      cwd: folderPath,
      shell: true,
      env: { ...process.env },
    });

    runningProcesses[projectId] = proc;

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      appendLog(projectId, text);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('script-output', { projectId, type: 'stdout', data: text });
      }
    });

    proc.stderr.on('data', (data) => {
      const text = data.toString();
      appendLog(projectId, `[STDERR] ${text}`);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('script-output', { projectId, type: 'stderr', data: text });
      }
    });

    proc.on('close', (code) => {
      delete runningProcesses[projectId];
      const msg = `\n[${new Date().toLocaleTimeString()}] Process exited with code ${code}\n`;
      appendLog(projectId, msg);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('script-output', { projectId, type: 'exit', data: msg });
      }
    });

    proc.on('error', (err) => {
      delete runningProcesses[projectId];
      const msg = `[ERROR] ${err.message}\n`;
      appendLog(projectId, msg);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('script-output', { projectId, type: 'error', data: msg });
      }
    });

    return { success: true, pid: proc.pid };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

ipcMain.handle('stop-script', (_, projectId) => {
  if (runningProcesses[projectId]) {
    try {
      runningProcesses[projectId].kill();
      delete runningProcesses[projectId];
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
  return { success: false, error: 'Không có process đang chạy' };
});

ipcMain.handle('is-running', (_, projectId) => {
  return !!runningProcesses[projectId];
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

ipcMain.handle('get-log', (_, projectId) => {
  try {
    const logPath = getLogPath(projectId);
    if (fs.existsSync(logPath)) return fs.readFileSync(logPath, 'utf-8');
  } catch {}
  return '';
});

ipcMain.handle('clear-log', (_, projectId) => {
  clearLog(projectId);
  return true;
});

ipcMain.handle('open-log-file', (_, projectId) => {
  const logPath = getLogPath(projectId);
  if (fs.existsSync(logPath)) shell.openPath(logPath);
});

ipcMain.handle('get-log-path', (_, projectId) => getLogPath(projectId));

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
