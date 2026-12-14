import { useRef, useState } from 'react';
import { BookOpen, Database, Download, Map as MapIcon, Save, ShieldCheck, Upload } from 'lucide-react';
import { zhTW } from '../../i18n/zh-TW.ts';
import {
  exportProjectAsJson,
  importProjectFromFile,
  saveProjectToStarterFile,
} from '../../storage/index.ts';
import { useGameStore } from '../../store/index.ts';
import { DatabaseEditor } from '../db-editor/DatabaseEditor.tsx';
import { LinterAndExportTab } from '../linter/LinterAndExportTab.tsx';
import { MapEventEditor } from '../map-editor/MapEventEditor.tsx';
import { QuestEditor } from '../quest-editor/QuestEditor.tsx';

type EditorTab = 'map' | 'db' | 'quest' | 'linter';

export function EditorView() {
  const {
    project,
    lastSavedAt,
    updateProject,
    loadProject,
    restoreDefaultProject,
    playtestFromTile,
  } = useGameStore();

  const [tab, setTab] = useState<EditorTab>('map');
  const [mapJumpTarget, setMapJumpTarget] = useState<{
    mapId: string;
    x: number;
    y: number;
    seq: number;
  } | null>(null);
  const [questReturnTarget, setQuestReturnTarget] = useState<{
    questId: string;
    stageIdx: number;
    questTitle: string;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [devSaveStatus, setDevSaveStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveToStarter = async () => {
    const res = await saveProjectToStarterFile(project);
    setDevSaveStatus(
      res.ok ? '已寫入 src/data/starterProject.json！' : `寫入失敗：${res.error}`,
    );
    setTimeout(() => setDevSaveStatus(null), 4000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await importProjectFromFile(file);
    if (res.ok) {
      setImportError(null);
      loadProject(res.data);
    } else {
      setImportError(res.error);
    }
    e.target.value = '';
  };

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: 10,
        minHeight: 0,
      }}
    >
      {/* 編輯器分頁與匯入/匯出列 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#171b24',
          padding: '8px 12px',
          borderRadius: 8,
          border: '1px solid #2d3548',
        }}
      >
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`btn ${tab === 'map' ? 'btn-primary' : ''}`}
            onClick={() => setTab('map')}
          >
            <MapIcon size={14} /> {zhTW.editor.tabs.mapAndEvents}
          </button>
          <button
            type="button"
            className={`btn ${tab === 'db' ? 'btn-primary' : ''}`}
            onClick={() => setTab('db')}
          >
            <Database size={14} /> {zhTW.editor.tabs.database}
          </button>
          <button
            type="button"
            className={`btn ${tab === 'quest' ? 'btn-primary' : ''}`}
            onClick={() => setTab('quest')}
          >
            <BookOpen size={14} /> {zhTW.editor.tabs.quests}
          </button>
          <button
            type="button"
            className={`btn ${tab === 'linter' ? 'btn-primary' : ''}`}
            onClick={() => setTab('linter')}
          >
            <ShieldCheck size={14} /> {zhTW.editor.tabs.linterAndExport}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {devSaveStatus && (
            <span style={{ fontSize: 11, color: '#38bdf8' }}>
              {devSaveStatus}
            </span>
          )}
          {lastSavedAt && (
            <span style={{ fontSize: 11, color: '#4ade80' }}>
              {zhTW.app.autoSaved}
            </span>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />
          {import.meta.env.DEV && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveToStarter}
              title="直接寫入 src/data/starterProject.json"
            >
              <Save size={14} /> 寫入預設設定檔 (Dev)
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} /> {zhTW.app.importJson}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => exportProjectAsJson(project)}
          >
            <Download size={14} /> {zhTW.app.exportJson}
          </button>
        </div>
      </div>

      {importError && (
        <div
          className="panel-box"
          style={{ borderColor: '#ef4444', color: '#fca5a5', fontSize: 13 }}
        >
          {importError}
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0 }}>
        {tab === 'map' && (
          <MapEventEditor
            key={mapJumpTarget?.seq ?? 0}
            project={project}
            onUpdateProject={updateProject}
            onPlaytest={playtestFromTile}
            initialTarget={mapJumpTarget}
            returnQuestLabel={questReturnTarget?.questTitle}
            onReturnToQuest={
              questReturnTarget ? () => setTab('quest') : undefined
            }
          />
        )}
        {tab === 'db' && (
          <DatabaseEditor project={project} onUpdateProject={updateProject} />
        )}
        {tab === 'quest' && (
          <QuestEditor
            project={project}
            onUpdateProject={updateProject}
            initialQuestId={questReturnTarget?.questId}
            initialStageIdx={questReturnTarget?.stageIdx}
            onJumpToMap={(mapId, x, y, questId, stageIdx, questTitle) => {
              setQuestReturnTarget({ questId, stageIdx, questTitle });
              setMapJumpTarget({ mapId, x, y, seq: Date.now() });
              setTab('map');
            }}
          />
        )}
        {tab === 'linter' && (
          <LinterAndExportTab
            project={project}
            onUpdateProject={updateProject}
            onRestoreDefault={restoreDefaultProject}
          />
        )}
      </div>
    </div>
  );
}
