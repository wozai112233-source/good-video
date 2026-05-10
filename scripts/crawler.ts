import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, '..', 'data', 'documentaries.json');

interface Documentary {
  id: string; title: string; coverUrl: string; watchUrl: string;
  sourcePlatform: string; category: string; ageRange: string;
  description: string; createdAt: string; updatedAt: string;
}
interface StoreData { documentaries: Documentary[]; watchSessions: []; }

const CATEGORY_MAP: Record<string, string> = {
  '自然': '自然', '动物': '自然', '海洋': '自然', '恐龙': '自然', '地球': '自然', '生态': '自然',
  '科学': '科学', '宇宙': '科学', '天文': '科学', '物理': '科学', '化学': '科学', '生物': '科学', '人体': '科学',
  '地理': '地理', '地质': '地理',
  '历史': '历史', '文物': '历史', '考古': '历史',
  '科普': '综合', '百科': '综合',
};

function generateId(): string {
  return Array.from({ length: 8 }, () => 'abcdef0123456789'[Math.floor(Math.random() * 16)]).join('');
}

function inferCategory(title: string, keyword: string): string {
  for (const [key, cat] of Object.entries(CATEGORY_MAP)) {
    if (title.includes(key) || keyword.includes(key)) return cat;
  }
  return '综合';
}

function scoreTitle(title: string): boolean {
  if (title.length < 5) return false;

  // Instant reject
  const rejectWords = ['游戏', '吃鸡', '直播', 'Minecraft', '玩具', '手工', '儿歌', '童谣',
    '恐怖', '血腥', '暴力', '色情', '成人', '18禁', '自杀', '犯罪', '毒品', '吸毒',
    '性', '裸', '奥特曼', '铠甲勇士', '小猪佩奇', 'Peppa', 'PeaPea',
    'nursery', 'rhyme',
    'cartoon', 'cartoons',
  ];
  for (const w of rejectWords) {
    if (title.toLowerCase().includes(w.toLowerCase())) return false;
  }

  // Must have documentary/educational signal
  const signals = ['纪录', '纪实', '科普', '百科', '探索', '探秘',
    'BBC', '国家地理', 'National Geographic', 'Nat Geo', 'PBS', 'Discovery', 'TED',
    '央视', 'CCTV', '之旅', '之谜', '之秘',
    'documentary', 'wildlife', 'nature', 'science', 'history', 'space', 'planet',
    '儿童', '少儿', '启蒙', '全\\d+集',
    '地球', '宇宙', '自然', '动物', '海洋', '恐龙', '太空', '星球',
    '人体', '生命', '进化', '生态', '科学', '历史', '地理'];

  return signals.some((s) => {
    if (s.startsWith('全') && s.endsWith('集')) return true; // pattern like 全1100集
    return title.includes(s);
  }) || title.length > 15; // long descriptive titles often OK
}

async function readExistingData(): Promise<StoreData> {
  try {
    const content = await readFile(DATA_FILE, 'utf-8');
    return JSON.parse(content);
  } catch {
    return { documentaries: [], watchSessions: [] };
  }
}

async function writeData(data: StoreData) {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  await writeFile(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
}

// ─── Bilibili search ───

async function searchBilibili(browser: any, keyword: string, maxPages: number) {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const results: Array<{ title: string; watchUrl: string; coverUrl: string }> = [];

  try {
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'zh-CN,zh;q=0.9' });
    const url = `https://search.bilibili.com/all?keyword=${encodeURIComponent(keyword)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    for (let p = 0; p < maxPages; p++) {
      const items = await page.evaluate(() => {
        const cards: Array<{ title: string; watchUrl: string; cover: string }> = [];
        const seen = new Set<string>();

        document.querySelectorAll('.bili-video-card__info--tit').forEach((h3) => {
          const a = h3.closest('a') as HTMLAnchorElement;
          if (!a) return;
          const href = a.href.split('?')[0];
          if (seen.has(href)) return;
          seen.add(href);

          const titleText = h3.textContent?.trim() || '';

          // Walk up to the outermost card wrapper
          let card = h3;
          for (let i = 0; i < 15 && card; i++) {
            if (card.classList.contains('bili-video-card__wrap')) break;
            card = card.parentElement!;
          }
          // Find cover image — look for img or source[srcset]
          const img = card?.querySelector('.bili-video-card__cover img, .bili-video-card__pic img, img[src*="hdslb.com"]');
          let coverUrl = img?.getAttribute('src') || img?.getAttribute('data-src') || '';
          // Bilibili often stores the real URL in srcset
          if (!coverUrl) {
            const source = card?.querySelector('.bili-video-card__cover source, picture source');
            const srcset = source?.getAttribute('srcset') || '';
            coverUrl = srcset.split(',')[0]?.split(' ')[0] || '';
          }

          const cleanCover = (coverUrl.startsWith('//') ? `https:${coverUrl}` : coverUrl).split('@')[0];

          if (titleText && href) {
            cards.push({ title: titleText, watchUrl: href, coverUrl: cleanCover });
          }
        });

        return cards;
      });

      for (const item of items) {
        if (item.title && item.watchUrl) results.push(item);
      }

      const hasNext = await page.evaluate(() => {
        const btn = document.querySelector('.pagination .page-item.next:not(.disabled), .vui_pagenation .next:not(.disabled)') as HTMLElement;
        if (btn) { btn.click(); return true; }
        return false;
      });
      if (!hasNext) break;
      await page.waitForTimeout(3000);
    }
  } catch (err) {
    console.error(`  [B站] 出错:`, err instanceof Error ? err.message : err);
  } finally {
    await page.close();
  }
  return results;
}

// ─── YouTube search ───

const YOUTUBE_KEYWORDS = [
  'documentary for kids',
  'kids science documentary',
  'nature documentary children',
  'animals documentary kids',
  'space documentary for kids',
  'history documentary kids',
  'ocean documentary kids',
  'BBC documentary kids',
  'National Geographic kids',
  'educational documentary',
];

async function searchYouTube(browser: any, keyword: string) {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const results: Array<{ title: string; watchUrl: string; coverUrl: string }> = [];

  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(keyword)}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(4000);

    const items = await page.evaluate(() => {
      const cards: Array<{ title: string; url: string; cover: string }> = [];
      const seen = new Set<string>();

      document.querySelectorAll('ytd-video-renderer, ytd-grid-video-renderer').forEach((card) => {
        const titleEl = card.querySelector('#video-title, a#video-title');
        const href = (titleEl as HTMLAnchorElement)?.href?.split('&')[0] || '';
        if (!href || seen.has(href)) return;
        seen.add(href);

        const title = (titleEl as HTMLElement)?.textContent?.trim() || '';
        const img = card.querySelector('ytd-thumbnail img, #thumbnail img, img[src*="ytimg.com"]');
        let coverUrl = img?.getAttribute('src') || '';
        // YouTube uses data-thumb for the real URL sometimes
        if (!coverUrl || coverUrl.includes('data:image')) {
          coverUrl = img?.getAttribute('data-thumb') || img?.getAttribute('src') || '';
        }

        if (title && href) {
          cards.push({ title, watchUrl: href.startsWith('http') ? href : `https://youtube.com${href}`, coverUrl });
        }
      });

      return cards;
    });

    for (const item of items) {
      if (item.title && item.url) results.push(item);
    }
  } catch (err) {
    console.error(`  [YouTube] 出错:`, err instanceof Error ? err.message : err);
  } finally {
    await page.close();
  }
  return results;
}

// ─── Main ───

async function main() {
  console.log('='.repeat(56));
  console.log('  纪录片自动检索脚本');
  console.log('  目标: 7-15 岁 | 来源: B站 + YouTube');
  console.log('='.repeat(56));
  console.log('');

  const store = await readExistingData();
  const existingUrls = new Set(store.documentaries.map((d) => d.watchUrl));
  const existingTitles = new Set(store.documentaries.map((d) => d.title));
  console.log(`当前数据库: ${store.documentaries.length} 部纪录片\n`);

  console.log('启动浏览器...');
  const browser = await chromium.launch({ channel: 'chrome', headless: false });
  console.log('');

  let totalNew = 0;
  let skipDup = 0, skipScore = 0;

  // ── Bilibili search ──
  const BILI_KEYWORDS = [
    '儿童纪录片', '少儿科普', '自然纪录片', '动物纪录片',
    '科学纪录片', '历史纪录片', '地理纪录片',
    '宇宙纪录片', '海洋纪录片',
    'BBC纪录片', '国家地理', '科普中国',
  ];

  for (const keyword of BILI_KEYWORDS) {
    console.log(`[B站] "${keyword}"`);
    const videos = await searchBilibili(browser, keyword, 2);

    for (const v of videos) {
      if (existingUrls.has(v.watchUrl)) { skipDup++; continue; }
      if (Array.from(existingTitles).some((t) => v.title.includes(t) || t.includes(v.title))) { skipDup++; continue; }
      if (!scoreTitle(v.title)) { skipScore++; continue; }

      const now = new Date().toISOString();
      store.documentaries.push({
        id: generateId(), title: v.title,
        coverUrl: (v.coverUrl || '').startsWith('http') ? v.coverUrl : '',
        watchUrl: v.watchUrl, sourcePlatform: 'B站',
        category: inferCategory(v.title, keyword),
        ageRange: '7-15岁', description: v.title,
        createdAt: now, updatedAt: now,
      });
      existingUrls.add(v.watchUrl);
      existingTitles.add(v.title);
      totalNew++;
    }
    console.log(`  累计新增: ${totalNew} 部`);
    await new Promise((r) => setTimeout(r, 1500));
  }

  // ── YouTube search ──
  for (const keyword of YOUTUBE_KEYWORDS) {
    console.log(`[YouTube] "${keyword}"`);
    const videos = await searchYouTube(browser, keyword);

    for (const v of videos) {
      if (existingUrls.has(v.watchUrl)) { skipDup++; continue; }
      if (Array.from(existingTitles).some((t) => v.title.includes(t) || t.includes(v.title))) { skipDup++; continue; }
      if (!scoreTitle(v.title)) { skipScore++; continue; }

      // Determine platform
      const lower = v.title.toLowerCase();
      let platform = 'YouTube';
      if (lower.includes('bbc')) platform = 'YouTube / BBC';
      else if (lower.includes('nat geo') || lower.includes('national geographic')) platform = 'YouTube / Nat Geo';
      else if (lower.includes('pbs')) platform = 'YouTube / PBS';
      else if (lower.includes('ted')) platform = 'YouTube / TED-Ed';
      else if (lower.includes('discovery')) platform = 'YouTube / Discovery';

      const now = new Date().toISOString();
      store.documentaries.push({
        id: generateId(), title: v.title,
        coverUrl: (v.coverUrl || '').startsWith('http') ? v.coverUrl : '',
        watchUrl: v.watchUrl, sourcePlatform: platform,
        category: inferCategory(v.title, keyword),
        ageRange: '7-15岁', description: v.title,
        createdAt: now, updatedAt: now,
      });
      existingUrls.add(v.watchUrl);
      existingTitles.add(v.title);
      totalNew++;
    }
    console.log(`  累计新增: ${totalNew} 部`);
    await new Promise((r) => setTimeout(r, 2000));
  }

  await browser.close();

  store.documentaries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  await writeData(store);

  console.log('\n' + '='.repeat(56));
  console.log('  完成!');
  console.log(`  新增入库: ${totalNew} 部`);
  console.log(`  跳过(重复): ${skipDup} | 跳过(低质): ${skipScore}`);
  console.log(`  总计: ${store.documentaries.length} 部纪录片`);
  console.log('='.repeat(56));
}

main().catch((err) => {
  console.error('脚本执行失败:', err);
  process.exit(1);
});
