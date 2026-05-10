import { useEffect, useState } from 'react';
import { DocumentaryDetail } from './components/DocumentaryDetail';
import { DocumentaryForm } from './components/DocumentaryForm';
import { DocumentaryGrid } from './components/DocumentaryGrid';
import { StatsPanel } from './components/StatsPanel';
import type { Documentary, DocumentaryInput, WatchSession } from './types';

type View = 'home' | 'form' | 'detail';

function App() {
  const [view, setView] = useState<View>('home');
  const [documentaries, setDocumentaries] = useState<Documentary[]>([]);
  const [sessions, setSessions] = useState<WatchSession[]>([]);
  const [selected, setSelected] = useState<Documentary | undefined>();
  const [editing, setEditing] = useState<Documentary | undefined>();
  const [showStats, setShowStats] = useState(false);
  const [error, setError] = useState('');

  async function refreshData() {
    const [nextDocumentaries, nextSessions] = await Promise.all([
      window.documentaryApi.listDocumentaries(),
      window.documentaryApi.listWatchSessions()
    ]);
    setDocumentaries(nextDocumentaries);
    setSessions(nextSessions);
  }

  useEffect(() => {
    void refreshData().catch((err) => setError(err instanceof Error ? err.message : '加载数据失败'));
  }, []);

  async function saveDocumentary(input: DocumentaryInput) {
    const nextDocumentaries = await window.documentaryApi.saveDocumentary(input);
    setDocumentaries(nextDocumentaries);
    setEditing(undefined);
    setSelected(input.id ? nextDocumentaries.find((item) => item.id === input.id) : undefined);
    setView(input.id ? 'detail' : 'home');
  }

  async function deleteDocumentary() {
    if (!selected) return;
    const nextDocumentaries = await window.documentaryApi.deleteDocumentary(selected.id);
    setDocumentaries(nextDocumentaries);
    setSelected(undefined);
    setView('home');
    await refreshData();
  }

  async function openExternalWatch() {
    if (!selected) return;
    await window.documentaryApi.openExternal(selected.watchUrl);
  }

  return (
    <main className="app-shell">
      <header className="hero compact-hero">
        <div>
          <p className="eyebrow">Good Video</p>
          <h1>好纪录片</h1>
        </div>
        <p>精选适合孩子观看的纪录片，点击卡片开始探索。</p>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <div className="content-layout single-column">
        {view === 'home' && (
          <>
            <DocumentaryGrid
              documentaries={documentaries}
              onSelect={(documentary) => { setSelected(documentary); setView('detail'); }}
            />

            <div className="bottom-nav">
              <button className="ghost-button" onClick={() => { setSelected(undefined); setView('home'); }}>片库</button>
              <button className="ghost-button" onClick={() => { setEditing(undefined); setView('form'); }}>添加纪录片</button>
              <button className="ghost-button" onClick={() => setShowStats((current) => !current)}>
                {showStats ? '收起兴趣统计' : '查看兴趣统计'}
              </button>
            </div>

            {showStats && <StatsPanel documentaries={documentaries} sessions={sessions} />}
          </>
        )}

        {view === 'form' && (
          <DocumentaryForm
            documentary={editing}
            onCancel={() => { setEditing(undefined); setView(selected ? 'detail' : 'home'); }}
            onSave={saveDocumentary}
          />
        )}

        {view === 'detail' && selected && (
          <DocumentaryDetail
            documentary={selected}
            sessions={sessions}
            onBack={() => { setSelected(undefined); setView('home'); }}
            onEdit={() => { setEditing(selected); setView('form'); }}
            onDelete={deleteDocumentary}
            onOpenExternal={openExternalWatch}
          />
        )}
      </div>
    </main>
  );
}

export default App;
