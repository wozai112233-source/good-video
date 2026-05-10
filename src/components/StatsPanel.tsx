import type { Documentary, WatchSession, CategoryStat } from '../types';

interface Props {
  documentaries: Documentary[];
  sessions: WatchSession[];
}

function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds} 秒`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟`;
  return `${Math.floor(minutes / 60)} 小时 ${minutes % 60} 分钟`;
}

export function StatsPanel({ documentaries, sessions }: Props) {
  const documentaryById = new Map(documentaries.map((item) => [item.id, item]));
  const stats = sessions.reduce<Record<string, CategoryStat>>((result, session) => {
    const documentary = documentaryById.get(session.documentaryId);
    const category = documentary?.category ?? '未分类';
    result[category] ??= { category, watchCount: 0, totalDurationSeconds: 0 };
    result[category].watchCount += 1;
    result[category].totalDurationSeconds += session.durationSeconds;
    return result;
  }, {});
  const rows = Object.values(stats).sort((a, b) => b.totalDurationSeconds - a.totalDurationSeconds);
  const totalDuration = sessions.reduce((sum, session) => sum + session.durationSeconds, 0);

  return (
    <section className="panel stats-panel">
      <div>
        <p className="eyebrow">兴趣统计</p>
        <h2>孩子更喜欢哪些主题？</h2>
      </div>
      <div className="summary-cards">
        <div><strong>{documentaries.length}</strong><span>片库数量</span></div>
        <div><strong>{sessions.length}</strong><span>观看记录</span></div>
        <div><strong>{formatDuration(totalDuration)}</strong><span>累计观看</span></div>
      </div>
      <div className="stats-list">
        {rows.map((row) => (
          <div className="stat-row" key={row.category}>
            <div>
              <strong>{row.category}</strong>
              <span>{row.watchCount} 次观看 · {formatDuration(row.totalDurationSeconds)}</span>
            </div>
            <div className="bar"><span style={{ width: `${Math.max(8, (row.totalDurationSeconds / Math.max(1, totalDuration)) * 100)}%` }} /></div>
          </div>
        ))}
      </div>
      {rows.length === 0 && <div className="empty-state">还没有观看记录，开始观看后这里会显示兴趣分布。</div>}
    </section>
  );
}
