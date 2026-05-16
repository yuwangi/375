const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  readColumns: (filePath) => ipcRenderer.invoke('read-columns', filePath),
  processData: (args) => ipcRenderer.invoke('process-data', args),
  openPath: (path) => ipcRenderer.invoke('open-path', path),
  onUpdateProgress: (callback) => {
    // ipcRenderer.on takes (event, ...args)
    const listener = (event, ...args) => callback(event, ...args);
    ipcRenderer.on('update-progress', listener);
    return () => {
      ipcRenderer.removeListener('update-progress', listener);
    };
  },
  exportData: (args) => ipcRenderer.invoke('export-data', args),
  checkUpdate: () => ipcRenderer.invoke('check-update'),
  logFrontend: (args) => ipcRenderer.invoke('log-frontend', args),
  getFilePath: (file) => webUtils.getPathForFile(file),
});
