const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rdhDesktop', {
  isElectron: true,
  loadDb: () => ipcRenderer.invoke('db:load'),
  saveDb: (payload) => ipcRenderer.invoke('db:save', payload),
  getPaths: () => ipcRenderer.invoke('db:get-paths'),
  openExportsFolder: () => ipcRenderer.invoke('shell:open-exports'),
  saveExcel: (filename, base64) => ipcRenderer.invoke('excel:save', { filename, base64 }),
  listPrinters: () => ipcRenderer.invoke('printer:list'),
  printReceiptHtml: (opts) => ipcRenderer.invoke('printer:print-html', opts),
  authLogin: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
  authLogout: () => ipcRenderer.invoke('auth:logout'),
  getWalletStatus: () => ipcRenderer.invoke('wallet:status'),
  redeemWalletBalance: (opts) => ipcRenderer.invoke('wallet:redeem', opts),
  creditWalletCashback: (opts) => ipcRenderer.invoke('wallet:credit', opts),
});
