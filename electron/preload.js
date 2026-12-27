const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('viaductDesktop', { version: ipcRenderer.sendSync('app-version'), checkForUpdates: () => ipcRenderer.invoke('check-updates') });
