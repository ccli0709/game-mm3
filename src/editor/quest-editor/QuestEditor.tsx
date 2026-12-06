import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ProjectData, QuestDef } from '../../core/index.ts';

interface QuestEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
}

export function QuestEditor({ project, onUpdateProject }: QuestEditorProps) {
  const [selectedId, setSelectedId] = useState(project.quests[0]?.id ?? '');
  const selectedQuest = project.quests.find((q) => q.id === selectedId);

  // 彙整所有事件曾寫入的 Flag，方便創作者對照
  const knownFlags = Array.from(
    new Set(
      project.events.flatMap((e) =>
        e.actions
          .filter((a) => a.type === 'set_flag')
          .map((a) => a.flagKey),
      ),
    ),
  );

  const addQuest = () => {
    const newQuest: QuestDef = {
      id: `quest_${Date.now()}`,
      title: '新任務',
      category: 'side',
      summary: '任務簡介...',
      stages: [
        {
          index: 0,
          description: '完成第一階段目標',
          requiredFlagKey: knownFlags[0] ?? 'new_flag',
          requiredFlagValue: true,
        },
      ],
    };
    onUpdateProject((prev) => ({
      ...prev,
      quests: [...prev.quests, newQuest],
    }));
    setSelectedId(newQuest.id);
  };

  const updateQuest = (updated: QuestDef) => {
    onUpdateProject((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === updated.id ? updated : q)),
    }));
  };

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '240px 1fr 240px',
        gap: 12,
        height: '100%',
      }}
    >
      <div className="sidebar">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 12, color: '#d4af37' }}>任務清單</strong>
          <button type="button" className="btn" onClick={addQuest}>
            <Plus size={12} /> 新增
          </button>
        </div>
        {project.quests.map((q) => (
          <button
            key={q.id}
            type="button"
            className={`btn ${q.id === selectedId ? 'btn-primary' : ''}`}
            style={{ justifyContent: 'flex-start' }}
            onClick={() => setSelectedId(q.id)}
          >
            [{q.category === 'main' ? '主線' : '支線'}] {q.title}
          </button>
        ))}
      </div>

      <div className="sidebar">
        {selectedQuest ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedQuest.title}</h3>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    quests: prev.quests.filter((q) => q.id !== selectedQuest.id),
                  }))
                }
              >
                <Trash2 size={13} /> 刪除
              </button>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                value={selectedQuest.title}
                onChange={(e) =>
                  updateQuest({ ...selectedQuest, title: e.target.value })
                }
                style={{
                  flex: 1,
                  background: '#0d0f14',
                  color: '#e6e2d8',
                  border: '1px solid #2d3548',
                  borderRadius: 4,
                  padding: '6px 8px',
                }}
              />
              <select
                value={selectedQuest.category}
                onChange={(e) =>
                  updateQuest({
                    ...selectedQuest,
                    category: e.target.value as 'main' | 'side',
                  })
                }
                style={{
                  background: '#0d0f14',
                  color: '#e6e2d8',
                  border: '1px solid #2d3548',
                  borderRadius: 4,
                  padding: '6px 8px',
                }}
              >
                <option value="main">主線任務</option>
                <option value="side">支線任務</option>
              </select>
            </div>

            <textarea
              rows={2}
              value={selectedQuest.summary}
              onChange={(e) =>
                updateQuest({ ...selectedQuest, summary: e.target.value })
              }
              style={{
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '6px 8px',
              }}
            />

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12, color: '#d4af37' }}>階段進度（Stages）</strong>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  updateQuest({
                    ...selectedQuest,
                    stages: [
                      ...selectedQuest.stages,
                      {
                        index: selectedQuest.stages.length,
                        description: '新階段目標',
                        requiredFlagKey: knownFlags[0] ?? 'new_flag',
                        requiredFlagValue: true,
                      },
                    ],
                  })
                }
              >
                + 新增階段
              </button>
            </div>

            {selectedQuest.stages.map((stage, idx) => (
              <div key={idx} className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 700 }}>階段 {idx + 1}</div>
                <input
                  type="text"
                  value={stage.description}
                  onChange={(e) => {
                    const next = [...selectedQuest.stages];
                    next[idx] = { ...stage, description: e.target.value };
                    updateQuest({ ...selectedQuest, stages: next });
                  }}
                  style={{
                    background: '#0d0f14',
                    color: '#e6e2d8',
                    border: '1px solid #2d3548',
                    borderRadius: 4,
                    padding: '4px 6px',
                    fontSize: 12,
                  }}
                />
                <input
                  type="text"
                  value={stage.requiredFlagKey}
                  placeholder="完成所需旗標 (flagKey)"
                  onChange={(e) => {
                    const next = [...selectedQuest.stages];
                    next[idx] = { ...stage, requiredFlagKey: e.target.value };
                    updateQuest({ ...selectedQuest, stages: next });
                  }}
                  style={{
                    background: '#0d0f14',
                    color: '#e6e2d8',
                    border: '1px solid #2d3548',
                    borderRadius: 4,
                    padding: '4px 6px',
                    fontSize: 12,
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: '#9aa3b2' }}>請選擇或新增任務。</p>
        )}
      </div>

      {/* 右側：全域旗標總覽 */}
      <div className="sidebar">
        <div className="panel-title">
          <span>全域旗標總覽（Flags）</span>
        </div>
        <p style={{ fontSize: 11, color: '#9aa3b2', margin: 0 }}>
          以下列出事件中已定義的 set_flag 鍵名，可直接複製到任務階段使用：
        </p>
        {knownFlags.length === 0 ? (
          <span style={{ fontSize: 12, color: '#9aa3b2' }}>尚無事件旗標</span>
        ) : (
          knownFlags.map((flag) => (
            <code
              key={flag}
              style={{
                background: '#0d0f14',
                padding: '4px 6px',
                borderRadius: 4,
                fontSize: 11,
                border: '1px solid #2d3548',
              }}
            >
              {flag}
            </code>
          ))
        )}
      </div>
    </div>
  );
}
