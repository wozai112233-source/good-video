import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

interface Documentary {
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

interface WatchSession {
  id: string;
  documentaryId: string;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
}

interface StoreData {
  documentaries: Documentary[];
  watchSessions: WatchSession[];
}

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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

const sampleDocumentaries: Documentary[] = [
  {
    id: 'sample-1',
    title: '地球脉动',
    coverUrl: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
    watchUrl: 'https://www.bilibili.com',
    sourcePlatform: 'B站 / BBC',
    category: '自然',
    ageRange: '8-15岁',
    description: '用震撼影像观察地球上的生命与自然环境。',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'sample-2',
    title: '宇宙时空之旅',
    coverUrl: 'https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?auto=format&fit=crop&w=900&q=80',
    watchUrl: 'https://www.bilibili.com',
    sourcePlatform: '国家地理',
    category: '科学',
    ageRange: '10-16岁',
    description: '从星系、行星到生命起源，激发孩子对宇宙的好奇心。',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'sample-3',
    title: '如果国宝会说话',
    coverUrl: 'https://images.unsplash.com/photo-1564399580075-5dfe19c205f3?auto=format&fit=crop&w=900&q=80',
    watchUrl: 'https://tv.cctv.com',
    sourcePlatform: '央视',
    category: '历史',
    ageRange: '7-15岁',
    description: '通过文物故事了解中国历史与文化。',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

function getStorePath() {
  return path.join(app.getAppPath(), 'data', 'documentaries.json');
}

async function readStore(): Promise<StoreData> {
  const storePath = getStorePath();

  try {
    const content = await readFile(storePath, 'utf-8');
    return JSON.parse(content) as StoreData;
  } catch {
    const initialData = { documentaries: sampleDocumentaries, watchSessions: [] };
    await writeStore(initialData);
    return initialData;
  }
}

async function writeStore(data: StoreData) {
  const storePath = getStorePath();
  await mkdir(path.dirname(storePath), { recursive: true });
  await writeFile(storePath, JSON.stringify(data, null, 2), 'utf-8');
}

async function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 960,
    minHeight: 680,
    title: '好纪录片',
    backgroundColor: '#f8fafc',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  // Bilibili CDN hotlink protection — add Referer header
  window.webContents.session.webRequest.onBeforeSendHeaders(
    { urls: ['https://*.hdslb.com/*'] },
    (details, callback) => {
      details.requestHeaders['Referer'] = 'https://www.bilibili.com/';
      callback({ requestHeaders: details.requestHeaders });
    }
  );

  if (isDev) {
    await window.loadURL(process.env.VITE_DEV_SERVER_URL!);
  } else {
    await window.loadFile(path.join(__dirname, '../../dist/index.html'));
  }
}

ipcMain.handle('documentaries:list', async () => {
  const store = await readStore();
  return store.documentaries;
});

ipcMain.handle('documentaries:save', async (_event, input: DocumentaryInput) => {
  const store = await readStore();
  const now = new Date().toISOString();

  if (input.id) {
    store.documentaries = store.documentaries.map((item) =>
      item.id === input.id ? { ...item, ...input, updatedAt: now } : item
    );
  } else {
    store.documentaries.unshift({
      ...input,
      id: crypto.randomUUID(),
      createdAt: now,
      updatedAt: now
    });
  }

  await writeStore(store);
  return store.documentaries;
});

ipcMain.handle('documentaries:delete', async (_event, id: string) => {
  const store = await readStore();
  store.documentaries = store.documentaries.filter((item) => item.id !== id);
  store.watchSessions = store.watchSessions.filter((session) => session.documentaryId !== id);
  await writeStore(store);
  return store.documentaries;
});

ipcMain.handle('watch:finish', async (_event, documentaryId: string, startedAt: string) => {
  const store = await readStore();
  const endedAt = new Date().toISOString();
  const durationSeconds = Math.max(1, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000));

  store.watchSessions.push({
    id: crypto.randomUUID(),
    documentaryId,
    startedAt,
    endedAt,
    durationSeconds
  });

  await writeStore(store);
  return store.watchSessions;
});

ipcMain.handle('watch:sessions', async () => {
  const store = await readStore();
  return store.watchSessions;
});

ipcMain.handle('external:open', async (_event, url: string) => {
  const parsedUrl = new URL(url);
  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    throw new Error('仅支持打开 http 或 https 地址');
  }

  await shell.openExternal(parsedUrl.toString());
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void createWindow();
  }
});
