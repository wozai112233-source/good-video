export interface Documentary {
  id: string;
  title: string;
  coverUrl: string;
  watchUrl: string;
  sourcePlatform: string;
  category: string;
  ageRange: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export type DocumentaryInput = Omit<Documentary, 'id' | 'createdAt' | 'updatedAt'> & {
  id?: string;
};

export interface WatchSession {
  id: string;
  documentaryId: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
}

export interface CategoryStat {
  category: string;
  watchCount: number;
  totalDurationSeconds: number;
}

export interface DocumentaryApi {
  listDocumentaries: () => Promise<Documentary[]>;
  saveDocumentary: (documentary: DocumentaryInput) => Promise<Documentary[]>;
  deleteDocumentary: (id: string) => Promise<Documentary[]>;
  finishWatch: (documentaryId: string, startedAt: string) => Promise<WatchSession[]>;
  listWatchSessions: () => Promise<WatchSession[]>;
  openExternal: (url: string) => Promise<void>;
}

declare global {
  interface Window {
    documentaryApi: DocumentaryApi;
  }
}
