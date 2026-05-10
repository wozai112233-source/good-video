import { contextBridge, ipcRenderer } from 'electron';

interface DocumentaryInput {
  id?: string;
  title: string;
  coverUrl: string;
  watchUrl: string;
  sourcePlatform: string;
  category: string;
  ageRange: string;
  description: string;
}

contextBridge.exposeInMainWorld('documentaryApi', {
  listDocumentaries: () => ipcRenderer.invoke('documentaries:list'),
  saveDocumentary: (documentary: DocumentaryInput) => ipcRenderer.invoke('documentaries:save', documentary),
  deleteDocumentary: (id: string) => ipcRenderer.invoke('documentaries:delete', id),
  finishWatch: (documentaryId: string, startedAt: string) => ipcRenderer.invoke('watch:finish', documentaryId, startedAt),
  listWatchSessions: () => ipcRenderer.invoke('watch:sessions'),
  openExternal: (url: string) => ipcRenderer.invoke('external:open', url)
});
