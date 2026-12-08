import { Suspense, lazy, useEffect } from 'react';
import { Gamepad2, RotateCcw, Wrench } from 'lucide-react';
import { zhTW } from './i18n/zh-TW.ts';
import { useGameStore } from './store/index.ts';
import { PlayView } from './ui/index.ts';

const EditorView = lazy(() =>
  import('./editor/index.ts').then((m) => ({ default: m.EditorView })),
);

export function App() {
  const { mode, project, setMode, resetGame, initStorage } = useGameStore();

  useEffect(() => {
    void initStorage();
  }, [initStorage]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-title">
          {zhTW.app.title}：{project.meta.title}
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className={`btn ${mode === 'play' ? 'btn-primary' : ''}`}
            onClick={() => setMode('play')}
          >
            <Gamepad2 size={14} /> {zhTW.app.playMode}
          </button>
          <button
            type="button"
            className={`btn ${mode === 'editor' ? 'btn-primary' : ''}`}
            onClick={() => setMode('editor')}
          >
            <Wrench size={14} /> {zhTW.app.editorMode}
          </button>
          <button type="button" className="btn" onClick={resetGame}>
            <RotateCcw size={14} /> 重設冒險
          </button>
        </div>
      </header>

      {mode === 'play' ? (
        <PlayView />
      ) : (
        <Suspense
          fallback={
            <div style={{ padding: 24, color: '#9aa3b2', fontSize: 13 }}>
              載入後台編輯器中...
            </div>
          }
        >
          <EditorView />
        </Suspense>
      )}
    </div>
  );
}

export default App;
