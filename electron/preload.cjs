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
});
