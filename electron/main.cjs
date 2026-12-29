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
let activeStaffSession = null;

function parseEnvFile(filePath) {
  const vars = {};
  try {
    if (!fs.existsSync(filePath)) return vars;
    const raw = fs.readFileSync(filePath, 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      vars[key] = val;
    }
  } catch (err) {
    console.error('Failed to read server env file:', err);
  }
  return vars;
}

function getWalletServerConfig() {
  const envFilePath = path.join(getDataDir(), 'wallet-server.env');
  const fileVars = parseEnvFile(envFilePath);

  const envUrl = (process.env.SUPABASE_URL || '').trim();
  const envKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (envUrl && envKey) {
    return { configured: true, mode: 'server-env', supabaseUrl: envUrl, serviceRoleKey: envKey, envFilePath };
  }

  // Fallback to local server-only file inside Documents\RajasDosaHouseBilling\wallet-server.env
  const fileUrl = (fileVars.SUPABASE_URL || '').trim();
  const fileKey = (fileVars.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (fileUrl && fileKey) {
    return { configured: true, mode: 'server-file', supabaseUrl: fileUrl, serviceRoleKey: fileKey, envFilePath };
  }

  return { configured: false, mode: 'none', supabaseUrl: '', serviceRoleKey: '', envFilePath };
}

function loadUsersFromDisk() {
  const defaults = [
    { id: 'u-admin', username: 'admin', displayName: 'Owner (Admin)', password: 'admin123', role: 'admin', active: true },
    { id: 'u-cashier', username: 'cashier', displayName: 'Counter Cashier', password: '1234', role: 'cashier', active: true },
  ];
  try {
    const file = getDbFilePath();
    if (!fs.existsSync(file)) return defaults;
    const raw = JSON.parse(fs.readFileSync(file, 'utf-8'));
    return Array.isArray(raw.users) && raw.users.length ? raw.users : defaults;
  } catch {
    return defaults;
  }
}

async function callSupabaseServiceRpc(rpcName, params) {
  const cfg = getWalletServerConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error: `Wallet server key is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables or in ${cfg.envFilePath}.`,
    };
  }
  const baseUrl = cfg.supabaseUrl.replace(/\/+$/, '');
  const endpoint = `${baseUrl}/rest/v1/rpc/${rpcName}`;
  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
      },
      body: JSON.stringify(params),
    });
    const text = await resp.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!resp.ok) {
      const msg = (json && (json.message || json.error || json.hint)) || text || `HTTP ${resp.status}`;
      return { ok: false, error: String(msg) };
    }
    return json && typeof json === 'object' ? json : { ok: true, data: json };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error calling Supabase RPC.' };
  }
}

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

// IPC: Authenticated staff session (required before calling service_role wallet RPCs)
ipcMain.handle('auth:login', (_event, { username, password }) => {
  const uname = String(username || '').trim().toLowerCase();
  const pwd = String(password || '');
  const users = loadUsersFromDisk();
  const match = users.find(
    (u) => u && u.active && String(u.username || '').toLowerCase() === uname && u.password === pwd,
  );
  if (!match) {
    return { ok: false, error: 'Invalid credentials or account disabled.' };
  }
  activeStaffSession = {
    id: match.id,
    username: match.username,
    displayName: match.displayName,
    role: match.role,
  };
  return { ok: true, session: activeStaffSession };
});

ipcMain.handle('auth:logout', () => {
  activeStaffSession = null;
  return { ok: true };
});

// IPC: Read-only wallet backend status (NEVER returns service_role key to renderer)
ipcMain.handle('wallet:status', () => {
  const cfg = getWalletServerConfig();
  return {
    ok: true,
    configured: cfg.configured,
    mode: cfg.mode,
    envFilePath: cfg.envFilePath,
    authenticated: Boolean(activeStaffSession),
  };
});

// IPC: Server-side Wallet Redemption (service_role ONLY, requires authenticated staff session)
ipcMain.handle('wallet:redeem', async (_event, { mobile, amount, note }) => {
  if (!activeStaffSession) {
    return { ok: false, error: 'Unauthorized: please sign in as cashier or admin.' };
  }
  const cleanMobile = String(mobile || '').replace(/\D+/g, '').slice(-10);
  const numAmount = Math.round((Number(amount) + Number.EPSILON) * 100) / 100;
  if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
    return { ok: false, error: 'Valid 10-digit member mobile number is required for wallet redemption.' };
  }
  if (!Number.isFinite(numAmount) || numAmount <= 0) {
    return { ok: false, error: 'Redemption amount must be greater than 0.' };
  }
  const staffNote = String(note || `Redeemed by ${activeStaffSession.username}`).trim();
  return callSupabaseServiceRpc('redeem_wallet_balance', {
    p_mobile: cleanMobile,
    p_amount: numAmount,
    p_note: staffNote,
  });
});

// IPC: Server-side Wallet Cashback Credit (service_role ONLY, requires authenticated staff session)
ipcMain.handle('wallet:credit', async (_event, { mobile, billAmount, note }) => {
  if (!activeStaffSession) {
    return { ok: false, error: 'Unauthorized: please sign in as cashier or admin.' };
  }
  const cleanMobile = String(mobile || '').replace(/\D+/g, '').slice(-10);
  const numBill = Math.round((Number(billAmount) + Number.EPSILON) * 100) / 100;
  if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
    return { ok: false, error: 'Valid 10-digit member mobile number is required to credit cashback.' };
  }
  if (!Number.isFinite(numBill) || numBill < 0) {
    return { ok: false, error: 'Bill amount cannot be negative.' };
  }
  const staffNote = String(note || `Billed by ${activeStaffSession.username}`).trim();
  return callSupabaseServiceRpc('credit_wallet_cashback', {
    p_mobile: cleanMobile,
    p_bill_amount: numBill,
    p_note: staffNote,
  });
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
