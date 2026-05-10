# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- `npm run dev` — start Vite dev server + Electron concurrently
- `npm run build` — TypeScript compile + Vite production build (output: `dist/` for renderer, `dist-electron/` for main process)
- `npm start` — launch built Electron app
- `npm run crawl` — run the documentary crawler script (Playwright + system Chrome) to search Bilibili for children's documentaries and save to `data/documentaries.json`

## Data

**`data/documentaries.json`**: Main data store. Schema: `{ documentaries: Documentary[], watchSessions: WatchSession[] }`.

## Crawler Script

**`scripts/crawler.ts`**: Browser automation (Playwright + system Chrome) that searches Bilibili for children's documentaries (ages 7-15).

### Run
```
npm run crawl
```

### How it works
1. Opens system Chrome (headed mode, visible browser window)
2. Searches Bilibili with 12 keywords (儿童纪录片, 少儿科普, 自然纪录片, etc.)
3. Scores each result — positive signals (纪录, 科普, 探索) vs anti-signals (游戏, 动画, 卡通)
4. Deduplicates against existing data by URL and title
5. Appends new entries to `data/documentaries.json`
6. Idempotent — safe to run repeatedly

### Scheduled execution (Windows)
```
schtasks /create /sc weekly /d sun /tn "GoodVideoCrawl" /tr "powershell -Command \"cd C:\path\to\project && npm run crawl\"" /st 09:00
```

### Filters applied
- **Rejected**: 游戏, 玩具, 动画(soft), cartoon, 儿歌, 恐怖, 暴力, 色情, 毒品
- **Scored up**: 纪录, 纪录片, 科普, 央视, BBC, 国家地理, 全N集
- **Age range**: all entries tagged as 7-15岁


## Architecture

**Renderer** (`src/`): Vite + React + TypeScript.
- `App.tsx` — root component, manages three views: `home` (grid + stats), `form` (add/edit), `detail` (player + watch tracking)
- Views communicate via IPC through `window.documentaryApi`, exposed via preload context bridge
- No client-side data fetching cache — every view mount calls `listDocumentaries()` / `listWatchSessions()` directly
- `DocumentaryGrid.tsx` — client-side search (keyword + category), infinite scroll (IntersectionObserver, page size 9)
- `DocumentaryDetail.tsx` — YouTube embed via URL parsing, "finish watch" tracking, external browser fallback
- `StatsPanel.tsx` — in-memory aggregation by category

**Main process** (`electron/`): Electron + TypeScript.
- `main.ts` — IPC handlers, JSON file store (`data/documentaries.json`), `BrowserWindow` creation
- `preload.cjs` / `preload.ts` — context bridge for `contextIsolation: true`
- Store is read/written synchronously on each IPC call (no in-memory cache)
- On first run (no data file), seeds 3 sample documentaries

**Data persistence**: JSON file at `<appPath>/data/documentaries.json`. Schema: `{ documentaries: Documentary[], watchSessions: WatchSession[] }`. No migration system — schema changes require manual data migration.

**No test or lint infrastructure exists.**
