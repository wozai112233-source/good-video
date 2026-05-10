import type { Documentary, WatchSession } from '../types';

interface Props {
  documentary: Documentary;
  sessions: WatchSession[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onOpenExternal: () => Promise<void>;
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  return minutes > 0 ? `${minutes} 分 ${restSeconds} 秒` : `${restSeconds} 秒`;
}

function getYouTubeEmbedUrl(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace('www.', '');
    const videoId = host === 'youtu.be' ? parsed.pathname.slice(1) : parsed.searchParams.get('v');
    return videoId ? `https://www.youtube.com/embed/${videoId}` : '';
  } catch {
    return '';
  }
}

export function DocumentaryDetail({ documentary, sessions, onBack, onEdit, onDelete, onOpenExternal }: Props) {
  const relatedSessions = sessions.filter((session) => session.documentaryId === documentary.id);
  const totalDuration = relatedSessions.reduce((sum, session) => sum + session.durationSeconds, 0);
  const embedUrl = getYouTubeEmbedUrl(documentary.watchUrl);

  return (
    <section className="panel detail-panel">
      <button className="text-button" onClick={onBack}>← 返回首页</button>
      <div className="detail-layout">
        <div className="player-frame">
          {embedUrl ? (
            <iframe
              className="embedded-player"
              src={embedUrl}
              title={documentary.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
            />
          ) : (
            <div className="player-placeholder">
              <img src={documentary.coverUrl} alt={documentary.title} />
              <p>该平台暂不支持内嵌播放，请使用浏览器打开。</p>
            </div>
          )}
        </div>
        <div className="detail-content">
          <span className="tag">{documentary.category}</span>
          <h2>{documentary.title}</h2>
          <p className="muted">{documentary.sourcePlatform} · {documentary.ageRange}</p>
          <p>{documentary.description}</p>
          <div className="metric-row">
            <div><strong>{relatedSessions.length}</strong><span>观看次数</span></div>
            <div><strong>{formatDuration(totalDuration)}</strong><span>累计时长</span></div>
          </div>
          <div className="actions">
            <button className="primary-button" onClick={onOpenExternal}>浏览器播放</button>
            <button className="ghost-button" onClick={onEdit}>编辑</button>
            <button className="danger-button" onClick={onDelete}>删除</button>
          </div>
        </div>
      </div>
    </section>
  );
}
