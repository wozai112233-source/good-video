import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Documentary } from '../types';

interface Props {
  documentaries: Documentary[];
  onSelect: (documentary: Documentary) => void;
}

const pageSize = 9;

export function DocumentaryGrid({ documentaries, onSelect }: Props) {
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('全部');
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(() => ['全部', ...Array.from(new Set(documentaries.map((item) => item.category))).filter(Boolean)], [documentaries]);
  const filtered = documentaries.filter((item) => {
    const matchesKeyword = [item.title, item.description, item.sourcePlatform, item.category].join(' ').toLowerCase().includes(keyword.toLowerCase());
    const matchesCategory = category === '全部' || item.category === category;
    return matchesKeyword && matchesCategory;
  });

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  const loadMore = useCallback(() => {
    setVisibleCount((current) => Math.min(current + pageSize, filtered.length));
  }, [filtered.length]);

  // Reset visible count when filters change
  useEffect(() => {
    setVisibleCount(pageSize);
  }, [keyword, category]);

  // IntersectionObserver for infinite scroll
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadMore]);

  return (
    <section className="panel">
      <div className="section-title-row grid-heading">
        <div>
          <p className="eyebrow">精选片库</p>
          <h2>今天想看哪一部？</h2>
        </div>
        <span>{filtered.length} 部候选</span>
      </div>

      <div className="toolbar">
        <input value={keyword} onChange={(event) => { setKeyword(event.target.value); }} placeholder="搜索名称、平台、分类" />
        <select value={category} onChange={(event) => { setCategory(event.target.value); }}>
          {categories.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>

      <div className="grid">
        {visibleItems.map((item) => (
          <button className="card" key={item.id} onClick={() => onSelect(item)}>
            <div className="card-img-wrap">
              <img src={item.coverUrl} alt={item.title} />
              <span className="tag">{item.category}</span>
            </div>
            <div className="card-body">
              <h3>{item.title}</h3>
              <p>{item.sourcePlatform}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Sentinel for infinite scroll */}
      {hasMore && <div ref={sentinelRef} className="scroll-sentinel" />}

      {filtered.length === 0 && <div className="empty-state">还没有匹配的纪录片，可以先添加一部。</div>}
    </section>
  );
}
