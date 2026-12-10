import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import type { ProjectData } from '../../core/index.ts';
import { createStarterProject } from '../../data/index.ts';
import { exportProjectAsJson } from '../../storage/index.ts';
import { lintProject, type LintIssue } from './contentLinter.ts';

interface LinterAndExportTabProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  onRestoreDefault: () => void;
}

export function LinterAndExportTab({
  project,
  onUpdateProject,
  onRestoreDefault,
}: LinterAndExportTabProps) {
  const [issues, setIssues] = useState<LintIssue[] | null>(null);

  const runCheck = () => {
    setIssues(lintProject(project));
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 12, height: '100%' }}>
      <div className="sidebar">
        <div className="panel-title">
          <span>專案設定</span>
        </div>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
          <span style={{ color: '#9aa3b2' }}>專案標題</span>
          <input
            type="text"
            value={project.meta.title}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                meta: { ...prev.meta, title: e.target.value },
              }))
            }
            style={{
              background: '#0d0f14',
              color: '#e6e2d8',
              border: '1px solid #2d3548',
              borderRadius: 4,
              padding: '6px 8px',
            }}
          />
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <input
            type="checkbox"
            checked={project.meta.rules.requireFoodOnRest}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                meta: {
                  ...prev.meta,
                  rules: {
                    ...prev.meta.rules,
                    requireFoodOnRest: e.target.checked,
                  },
                },
              }))
            }
          />
          紮營休息時消耗食物
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <input
            type="checkbox"
            checked={project.meta.rules.enableDurability}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                meta: {
                  ...prev.meta,
                  rules: {
                    ...prev.meta.rules,
                    enableDurability: e.target.checked,
                  },
                },
              }))
            }
          />
          啟用裝備耐久度損壞與鐵匠修裝
        </label>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
          <input
            type="checkbox"
            checked={Boolean(project.meta.rules.showComponentTags)}
            onChange={(e) =>
              onUpdateProject((prev) => ({
                ...prev,
                meta: {
                  ...prev.meta,
                  rules: {
                    ...prev.meta.rules,
                    showComponentTags: e.target.checked,
                  },
                },
              }))
            }
          />
          顯示畫面元件識別標籤（@檔名，方便指定修改位置）
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => exportProjectAsJson(project)}
          >
            <Download size={14} /> 匯出專案 (.mm3proj.json)
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const starter = createStarterProject();
              onUpdateProject((prev) => ({
                ...prev,
                database: starter.database,
              }));
            }}
            title="將烏鴉魔法公會、導師學院與新道具同步進目前專案，保留你的地圖與事件"
          >
            <RefreshCw size={14} /> 同步預設資料庫（保留地圖與事件）
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={onRestoreDefault}
          >
            <RotateCcw size={14} /> 還原為原廠示範專案
          </button>
        </div>
      </div>

      <div className="sidebar">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ color: '#d4af37', fontSize: 14 }}>
            內容靜態檢查器（Content Linter）
          </strong>
          <button type="button" className="btn btn-primary" onClick={runCheck}>
            <ShieldCheck size={14} /> 執行內容檢查
          </button>
        </div>

        {issues === null ? (
          <p style={{ fontSize: 13, color: '#9aa3b2' }}>
            點擊「執行內容檢查」，自動偵測斷鏈傳送門、無效道具/怪物 ID、未定義任務旗標與地圖連通性死路。
          </p>
        ) : issues.length === 0 ? (
          <div className="panel-box" style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#4ade80' }}>
            <CheckCircle2 size={18} />
            <span>檢查通過！未發現任何結構錯誤或斷鏈問題。</span>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {issues.map((issue, idx) => (
              <div
                key={idx}
                className="panel-box"
                style={{
                  borderColor: issue.severity === 'error' ? '#ef4444' : '#f59e0b',
                  display: 'flex',
                  gap: 8,
                  alignItems: 'flex-start',
                  fontSize: 13,
                }}
              >
                <AlertTriangle
                  size={16}
                  color={issue.severity === 'error' ? '#ef4444' : '#f59e0b'}
                  style={{ flexShrink: 0, marginTop: 2 }}
                />
                <div>
                  <strong style={{ color: issue.severity === 'error' ? '#fca5a5' : '#fcd34d' }}>
                    [{issue.category}]
                  </strong>{' '}
                  {issue.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
