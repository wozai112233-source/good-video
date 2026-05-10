const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('documentaryApi', {
  listDocumentaries: () => ipcRenderer.invoke('documentaries:list'),
  saveDocumentary: (documentary) => ipcRenderer.invoke('documentaries:save', documentary),
  deleteDocumentary: (id) => ipcRenderer.invoke('documentaries:delete', id),
  finishWatch: (documentaryId, startedAt) => ipcRenderer.invoke('watch:finish', documentaryId, startedAt),
  listWatchSessions: () => ipcRenderer.invoke('watch:sessions'),
  openExternal: (url) => ipcRenderer.invoke('external:open', url)
});
