import { useGameStore } from '../store/index.ts';

export function EditorPlaceholder() {
  const { project, setMode } = useGameStore();

  return (
    <div style={{ padding: 24, maxWidth: 720, margin: '40px auto' }}>
      <div className="panel-box" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0, color: '#d4af37' }}>
          後台編輯器（將於 Phase 2 實作）
        </h2>
        <p style={{ fontSize: 14, color: '#9aa3b2', lineHeight: 1.6 }}>
          目前載入專案：<strong>{project.meta.title}</strong>（共{' '}
          {project.maps.length} 張地圖、{project.events.length} 個 TCA 事件、
          {project.quests.length} 個任務）。
        </p>
        <p style={{ fontSize: 13, color: '#9aa3b2', marginTop: 8 }}>
          Phase 2 將在此處提供：地圖與四向牆面筆刷、TCA 事件積木編輯器、資料庫 CRUD、Content Linter 與 JSON 匯出/匯入。
        </p>
        <div style={{ marginTop: 16 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setMode('play')}
          >
            返回遊玩模式
          </button>
        </div>
      </div>
    </div>
  );
}
