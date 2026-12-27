const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Safe, persistent local data folder inside Windows Documents\RajasDosaHouseBilling
function getDataDir() {
  const dir = path.join(app.getPath('documents'), 'RajasDosaHouseBilling');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function getDbFilePath() {
  return path.join(getDataDir(), 'billing-data.json');
}

function getExportsDir() {
  const dir = path.join(getDataDir(), 'ExcelReports');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

let mainWindow = null;

function createWindow() {
  const iconCandidates = [
    path.join(__dirname, '..', 'dist', 'icon.ico'),
    path.join(__dirname, '..', 'public', 'icon.ico'),
  ];
  const appIcon = iconCandidates.find((p) => fs.existsSync(p));

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    title: "Raja's Dosa House — Billing & POS",
    icon: appIcon,
    backgroundColor: '#2A0D0D',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC: Local Laptop Database read/write (atomic write via .tmp rename to avoid corruption)
ipcMain.handle('db:load', () => {
  try {
    const file = getDbFilePath();
    if (!fs.existsSync(file)) return null;
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (err) {
    console.error('Failed to read billing DB:', err);
    return null;
  }
});

ipcMain.handle('db:save', (_event, payload) => {
  try {
    const file = getDbFilePath();
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
    fs.renameSync(tmp, file);
    return { ok: true, path: file };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('db:get-paths', () => {
  return {
    dataDir: getDataDir(),
    dbFile: getDbFilePath(),
    exportsDir: getExportsDir(),
  };
});

ipcMain.handle('shell:open-exports', async () => {
  const dir = getExportsDir();
  await shell.openPath(dir);
  return dir;
});

// IPC: Save Excel (.xlsx) report directly into Documents\RajasDosaHouseBilling\ExcelReports
ipcMain.handle('excel:save', (_event, { filename, base64 }) => {
  try {
    const safeName = String(filename || 'report.xlsx').replace(/[^a-zA-Z0-9._-]/g, '_');
    const outPath = path.join(getExportsDir(), safeName);
    fs.writeFileSync(outPath, Buffer.from(base64, 'base64'));
    return { ok: true, path: outPath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// IPC: List installed Windows printers (USB / Thermal / Network / PDF)
ipcMain.handle('printer:list', async () => {
  if (!mainWindow) return [];
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((p) => ({
      name: p.name,
      displayName: p.displayName || p.name,
      isDefault: Boolean(p.isDefault),
      status: p.status,
    }));
  } catch (err) {
    console.error('Failed to list printers:', err);
    return [];
  }
});

// IPC: Silent Thermal Receipt Printing (58mm / 80mm ESC/POS via Windows Printer Driver)
ipcMain.handle('printer:print-html', async (_event, { html, deviceName, paperWidthMm = 80, silent = true }) => {
  return new Promise((resolve) => {
    const printWin = new BrowserWindow({
      show: false,
      width: paperWidthMm === 58 ? 280 : 380,
      height: 800,
      webPreferences: {
        sandbox: true,
      },
    });

    printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    printWin.webContents.once('did-finish-load', () => {
      const widthMicrons = paperWidthMm === 58 ? 58000 : 80000;
      const options = {
        silent: Boolean(silent),
        printBackground: true,
        margins: { marginType: 'none' },
        pageSize: { width: widthMicrons, height: 297000 },
      };
      if (deviceName) options.deviceName = deviceName;

      printWin.webContents.print(options, (success, failureReason) => {
        printWin.close();
        if (success) resolve({ ok: true });
        else resolve({ ok: false, error: failureReason || 'Print cancelled or printer unavailable.' });
      });
    });

    printWin.webContents.once('did-fail-load', (_e, _code, desc) => {
      printWin.close();
      resolve({ ok: false, error: desc || 'Failed to render receipt.' });
    });
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
