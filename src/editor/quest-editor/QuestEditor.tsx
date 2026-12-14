import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  GitBranch,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { EventData, ProjectData, QuestDef, QuestStage } from '../../core/index.ts';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';
import { QuestMapEventModal } from './QuestMapEventModal.tsx';

interface QuestEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  initialQuestId?: string;
  initialStageIdx?: number;
  onJumpToMap?: (
    mapId: string,
    x: number,
    y: number,
    questId: string,
    stageIdx: number,
    questTitle: string,
  ) => void;
}

type FlagRefItem = {
  event: EventData;
  mapName: string;
};

type FlagUsage = {
  key: string;
  writers: FlagRefItem[];
  readers: FlagRefItem[];
  stageRefs: Array<{ questTitle: string; stageIndex: number }>;
};

const inputStyle: React.CSSProperties = {
  background: '#0d0f14',
  color: '#e6e2d8',
  border: '1px solid #2d3548',
  borderRadius: 4,
  padding: '4px 6px',
  fontSize: 12,
};

function getValueType(val: QuestStage['requiredFlagValue']): 'boolean' | 'number' | 'string' {
  if (typeof val === 'boolean') return 'boolean';
  if (typeof val === 'number') return 'number';
  return 'string';
}

export function QuestEditor({
  project,
  onUpdateProject,
  initialQuestId,
  initialStageIdx,
  onJumpToMap,
}: QuestEditorProps) {
  const [selectedId, setSelectedId] = useState(
    initialQuestId && project.quests.some((q) => q.id === initialQuestId)
      ? initialQuestId
      : project.quests[0]?.id ?? '',
  );
  const [activeStageIdx, setActiveStageIdx] = useState(initialStageIdx ?? 0);
  const [selectedFlagKey, setSelectedFlagKey] = useState<string>('');
  const [mapModalTarget, setMapModalTarget] = useState<
    | { kind: 'giver'; mapId: string }
    | { kind: 'stage'; stageIdx: number; mapId: string }
    | null
  >(null);

  const mapNameById = useMemo(
    () => new Map(project.maps.map((m) => [m.id, m.name])),
    [project.maps],
  );

  // 彙整 Flag × 地圖 × 事件 × 任務階段 關聯表
  const flagUsageMap = useMemo(() => {
    const map = new Map<string, FlagUsage>();
    const ensure = (key: string): FlagUsage => {
      let item = map.get(key);
      if (!item) {
        item = { key, writers: [], readers: [], stageRefs: [] };
        map.set(key, item);
      }
      return item;
    };

    for (const evt of project.events) {
      const mName = mapNameById.get(evt.mapId) ?? evt.mapId;
      for (const act of evt.actions) {
        if (act.type === 'set_flag' && act.flagKey) {
          ensure(act.flagKey).writers.push({ event: evt, mapName: mName });
        }
      }
      for (const cond of evt.conditions) {
        if (cond.type === 'flag_equals' && cond.flagKey) {
          ensure(cond.flagKey).readers.push({ event: evt, mapName: mName });
        }
      }
    }

    for (const q of project.quests) {
      q.stages.forEach((st, idx) => {
        if (st.requiredFlagKey) {
          ensure(st.requiredFlagKey).stageRefs.push({
            questTitle: q.title,
            stageIndex: idx + 1,
          });
        }
      });
    }

    return map;
  }, [project.events, project.quests, mapNameById]);

  const flagUsageList = useMemo(
    () => Array.from(flagUsageMap.values()).sort((a, b) => a.key.localeCompare(b.key)),
    [flagUsageMap],
  );

  const knownWriterFlags = useMemo(
    () => flagUsageList.filter((f) => f.writers.length > 0).map((f) => f.key),
    [flagUsageList],
  );

  const selectedQuest = project.quests.find((q) => q.id === selectedId);
  const safeStageIdx = selectedQuest
    ? Math.min(activeStageIdx, Math.max(0, selectedQuest.stages.length - 1))
    : 0;

  const isQuestHealthy = (q: QuestDef): boolean =>
    q.stages.every((st) => (flagUsageMap.get(st.requiredFlagKey)?.writers.length ?? 0) > 0);

  const addQuest = (parent?: QuestDef) => {
    const newQuest: QuestDef = {
      id: `quest_${Date.now()}`,
      title: parent ? `${parent.title} — 子任務` : '新任務',
      category: parent ? parent.category : 'side',
      summary: '任務簡介...',
      parentQuestId: parent?.id,
      prerequisiteQuestIds: parent ? [parent.id] : [],
      stages: [
        {
          index: 0,
          description: '完成第一階段目標',
          requiredFlagKey: knownWriterFlags[0] ?? 'new_flag',
          requiredFlagValue: true,
        },
      ],
    };
    onUpdateProject((prev) => ({
      ...prev,
      quests: [...prev.quests, newQuest],
    }));
    setSelectedId(newQuest.id);
    setActiveStageIdx(0);
  };

  const updateQuest = (updated: QuestDef) => {
    onUpdateProject((prev) => ({
      ...prev,
      quests: prev.quests.map((q) => (q.id === updated.id ? updated : q)),
    }));
  };

  const deleteQuest = (questId: string) => {
    onUpdateProject((prev) => ({
      ...prev,
      quests: prev.quests
        .filter((q) => q.id !== questId)
        .map((q) => ({
          ...q,
          parentQuestId: q.parentQuestId === questId ? undefined : q.parentQuestId,
          prerequisiteQuestIds: (q.prerequisiteQuestIds ?? []).filter(
            (id) => id !== questId,
          ),
        })),
    }));
    if (selectedId === questId) {
      const next = project.quests.find((q) => q.id !== questId);
      setSelectedId(next?.id ?? '');
      setActiveStageIdx(0);
    }
  };

  const updateStage = (idx: number, patch: Partial<QuestStage>) => {
    if (!selectedQuest) return;
    const next = selectedQuest.stages.map((st, i) =>
      i === idx ? { ...st, ...patch, index: i } : { ...st, index: i },
    );
    updateQuest({ ...selectedQuest, stages: next });
  };

  const moveStage = (idx: number, delta: -1 | 1) => {
    if (!selectedQuest) return;
    const target = idx + delta;
    if (target < 0 || target >= selectedQuest.stages.length) return;
    const next = [...selectedQuest.stages];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateQuest({
      ...selectedQuest,
      stages: next.map((st, i) => ({ ...st, index: i })),
    });
    setActiveStageIdx(target);
  };

  const deleteStage = (idx: number) => {
    if (!selectedQuest || selectedQuest.stages.length <= 1) return;
    const next = selectedQuest.stages
      .filter((_, i) => i !== idx)
      .map((st, i) => ({ ...st, index: i }));
    updateQuest({ ...selectedQuest, stages: next });
    setActiveStageIdx(Math.max(0, idx - 1));
  };

  const applyFlagToActiveStage = (flagKey: string) => {
    if (!selectedQuest) return;
    updateStage(safeStageIdx, { requiredFlagKey: flagKey });
  };

  const togglePrerequisite = (prereqId: string) => {
    if (!selectedQuest) return;
    const current = selectedQuest.prerequisiteQuestIds ?? [];
    const next = current.includes(prereqId)
      ? current.filter((id) => id !== prereqId)
      : [...current, prereqId];
    updateQuest({ ...selectedQuest, prerequisiteQuestIds: next });
  };

  // 樹狀渲染輔助（含防循環保護）
  const renderQuestTree = (category: 'main' | 'side') => {
    const items = project.quests.filter((q) => q.category === category);
    const idSet = new Set(items.map((q) => q.id));
    const roots = items.filter((q) => !q.parentQuestId || !idSet.has(q.parentQuestId));
    const visited = new Set<string>();

    const renderNode = (q: QuestDef, depth: number): React.ReactNode => {
      if (visited.has(q.id)) return null;
      visited.add(q.id);
      const healthy = isQuestHealthy(q);
      const children = items.filter((c) => c.parentQuestId === q.id);

      return (
        <div key={q.id} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <button
            type="button"
            className={`btn ${q.id === selectedId ? 'btn-primary' : ''}`}
            style={{
              justifyContent: 'space-between',
              paddingLeft: 8 + depth * 14,
              fontSize: 12,
              textAlign: 'left',
            }}
            onClick={() => {
              setSelectedId(q.id);
              setActiveStageIdx(0);
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, overflow: 'hidden' }}>
              {depth > 0 && <GitBranch size={11} style={{ opacity: 0.7, flexShrink: 0 }} />}
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {q.title}
              </span>
            </span>
            {healthy ? (
              <CheckCircle2 size={12} color="#22c55e" style={{ flexShrink: 0 }} />
            ) : (
              <span title="尚有階段旗標未對應任何事件 set_flag" style={{ display: 'inline-flex', flexShrink: 0 }}>
                <AlertTriangle size={12} color="#f59e0b" />
              </span>
            )}
          </button>
          {children.map((ch) => renderNode(ch, depth + 1))}
        </div>
      );
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ fontSize: 11, color: '#9aa3b2', fontWeight: 700, marginTop: 4 }}>
          {category === 'main' ? '主線任務' : '支線任務'}（{items.length}）
        </div>
        {items.length === 0 ? (
          <span style={{ fontSize: 11, color: '#64748b', paddingLeft: 6 }}>無</span>
        ) : (
          roots.map((r) => renderNode(r, 0))
        )}
      </div>
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '250px 1fr 290px',
        gap: 12,
        height: '100%',
      }}
    >
      <DevComponentTag name="QuestEditor.tsx" corner="bottom-right" />

      {/* 左欄：樹狀任務清單 */}
      <div className="sidebar" style={{ overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
          <strong style={{ fontSize: 12, color: '#d4af37' }}>任務清單</strong>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" className="btn" onClick={() => addQuest()} style={{ fontSize: 11, padding: '2px 6px' }}>
              <Plus size={11} /> 新增
            </button>
            {selectedQuest && (
              <button
                type="button"
                className="btn"
                onClick={() => addQuest(selectedQuest)}
                title="於目前選取任務下建立子任務並自動設定前置"
                style={{ fontSize: 11, padding: '2px 6px' }}
              >
                <GitBranch size={11} /> 子任務
              </button>
            )}
          </div>
        </div>
        {renderQuestTree('main')}
        {renderQuestTree('side')}
      </div>

      {/* 中欄：任務與階段詳細編輯 */}
      <div className="sidebar" style={{ overflowY: 'auto' }}>
        {selectedQuest ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedQuest.title}</h3>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => deleteQuest(selectedQuest.id)}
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
                style={{ ...inputStyle, flex: 1, padding: '6px 8px' }}
              />
              <select
                value={selectedQuest.category}
                onChange={(e) =>
                  updateQuest({
                    ...selectedQuest,
                    category: e.target.value as 'main' | 'side',
                  })
                }
                style={{ ...inputStyle, padding: '6px 8px' }}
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
              style={{ ...inputStyle, padding: '6px 8px' }}
            />

            {/* 父子階層與前置任務鏈 */}
            <div className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#d4af37' }}>
                子任務階層與前置條件
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
                <span style={{ color: '#9aa3b2', width: 64 }}>所屬父任務</span>
                <select
                  value={selectedQuest.parentQuestId ?? ''}
                  onChange={(e) =>
                    updateQuest({
                      ...selectedQuest,
                      parentQuestId: e.target.value || undefined,
                    })
                  }
                  style={{ ...inputStyle, flex: 1 }}
                >
                  <option value="">（頂層任務）</option>
                  {project.quests
                    .filter((q) => q.id !== selectedQuest.id)
                    .map((q) => (
                      <option key={q.id} value={q.id}>
                        [{q.category === 'main' ? '主線' : '支線'}] {q.title}
                      </option>
                    ))}
                </select>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ color: '#9aa3b2', fontSize: 11 }}>
                  前置任務（須全部完成後才出現此任務）：
                </span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {project.quests
                    .filter((q) => q.id !== selectedQuest.id)
                    .map((q) => {
                      const checked = (selectedQuest.prerequisiteQuestIds ?? []).includes(q.id);
                      return (
                        <label
                          key={q.id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11,
                            background: checked ? '#1e3a5f' : '#0d0f14',
                            border: `1px solid ${checked ? '#38bdf8' : '#2d3548'}`,
                            borderRadius: 4,
                            padding: '2px 6px',
                            cursor: 'pointer',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePrerequisite(q.id)}
                          />
                          {q.title}
                        </label>
                      );
                    })}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12 }}>
                <span style={{ color: '#9aa3b2', width: 64 }}>發起地點</span>
                <select
                  value={selectedQuest.giverMapId ?? ''}
                  onChange={(e) => {
                    const mId = e.target.value || undefined;
                    updateQuest({
                      ...selectedQuest,
                      giverMapId: mId,
                      giverPos: mId ? selectedQuest.giverPos ?? { x: 0, y: 0 } : undefined,
                    });
                  }}
                  style={{ ...inputStyle, flex: 1 }}
                >
                  <option value="">（未指定地圖）</option>
                  {project.maps.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
                {selectedQuest.giverMapId && (
                  <>
                    <input
                      type="number"
                      min={0}
                      value={selectedQuest.giverPos?.x ?? 0}
                      onChange={(e) =>
                        updateQuest({
                          ...selectedQuest,
                          giverPos: {
                            x: Math.max(0, Number(e.target.value) || 0),
                            y: selectedQuest.giverPos?.y ?? 0,
                          },
                        })
                      }
                      style={{ ...inputStyle, width: 52 }}
                      title="發起 NPC X 座標"
                    />
                    <input
                      type="number"
                      min={0}
                      value={selectedQuest.giverPos?.y ?? 0}
                      onChange={(e) =>
                        updateQuest({
                          ...selectedQuest,
                          giverPos: {
                            x: selectedQuest.giverPos?.x ?? 0,
                            y: Math.max(0, Number(e.target.value) || 0),
                          },
                        })
                      }
                      style={{ ...inputStyle, width: 52 }}
                      title="發起 NPC Y 座標"
                    />
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        setMapModalTarget({
                          kind: 'giver',
                          mapId: selectedQuest.giverMapId!,
                        })
                      }
                      style={{ fontSize: 11, padding: '3px 7px', flexShrink: 0 }}
                    >
                      地圖/事件
                    </button>
                    {onJumpToMap && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          onJumpToMap(
                            selectedQuest.giverMapId!,
                            selectedQuest.giverPos?.x ?? 0,
                            selectedQuest.giverPos?.y ?? 0,
                            selectedQuest.id,
                            safeStageIdx,
                            selectedQuest.title,
                          )
                        }
                        style={{ fontSize: 11, padding: '3px 7px', flexShrink: 0 }}
                        title="切換至地圖編輯器並選取此格位"
                      >
                        跳轉
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {/* 階段進度編輯 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 12, color: '#d4af37' }}>
                階段進度（Stages，點擊選取以套用右側旗標）
              </strong>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  const newIdx = selectedQuest.stages.length;
                  updateQuest({
                    ...selectedQuest,
                    stages: [
                      ...selectedQuest.stages,
                      {
                        index: newIdx,
                        description: '新階段目標',
                        requiredFlagKey: knownWriterFlags[0] ?? 'new_flag',
                        requiredFlagValue: true,
                      },
                    ],
                  });
                  setActiveStageIdx(newIdx);
                }}
              >
                + 新增階段
              </button>
            </div>

            {selectedQuest.stages.map((stage, idx) => {
              const isSelectedStage = idx === safeStageIdx;
              const valType = getValueType(stage.requiredFlagValue);
              const writers = flagUsageMap.get(stage.requiredFlagKey)?.writers ?? [];

              return (
                <div
                  key={idx}
                  className="panel-box"
                  onClick={() => setActiveStageIdx(idx)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    cursor: 'pointer',
                    borderColor: isSelectedStage ? '#38bdf8' : '#2d3548',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: isSelectedStage ? '#38bdf8' : '#e6e2d8' }}>
                      階段 {idx + 1}
                    </span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveStage(idx, -1);
                        }}
                        style={{ padding: '2px 5px' }}
                        title="上移"
                      >
                        <ArrowUp size={11} />
                      </button>
                      <button
                        type="button"
                        className="btn"
                        disabled={idx === selectedQuest.stages.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          moveStage(idx, 1);
                        }}
                        style={{ padding: '2px 5px' }}
                        title="下移"
                      >
                        <ArrowDown size={11} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        disabled={selectedQuest.stages.length <= 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteStage(idx);
                        }}
                        style={{ padding: '2px 5px' }}
                        title="刪除階段"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={stage.description}
                    onChange={(e) => updateStage(idx, { description: e.target.value })}
                    placeholder="階段目標說明"
                    style={inputStyle}
                  />

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input
                      type="text"
                      value={stage.requiredFlagKey}
                      placeholder="完成所需旗標 (flagKey)"
                      onChange={(e) => updateStage(idx, { requiredFlagKey: e.target.value })}
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <select
                      value={valType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'boolean' | 'number' | 'string';
                        updateStage(idx, {
                          requiredFlagValue:
                            nextType === 'boolean' ? true : nextType === 'number' ? 1 : 'done',
                        });
                      }}
                      style={inputStyle}
                    >
                      <option value="boolean">布林</option>
                      <option value="number">數字</option>
                      <option value="string">字串</option>
                    </select>
                    {valType === 'boolean' ? (
                      <select
                        value={String(stage.requiredFlagValue)}
                        onChange={(e) =>
                          updateStage(idx, { requiredFlagValue: e.target.value === 'true' })
                        }
                        style={inputStyle}
                      >
                        <option value="true">true</option>
                        <option value="false">false</option>
                      </select>
                    ) : valType === 'number' ? (
                      <input
                        type="number"
                        value={Number(stage.requiredFlagValue)}
                        onChange={(e) =>
                          updateStage(idx, { requiredFlagValue: Number(e.target.value) || 0 })
                        }
                        style={{ ...inputStyle, width: 64 }}
                      />
                    ) : (
                      <input
                        type="text"
                        value={String(stage.requiredFlagValue)}
                        onChange={(e) => updateStage(idx, { requiredFlagValue: e.target.value })}
                        style={{ ...inputStyle, width: 84 }}
                      />
                    )}
                  </div>

                  {/* 目標地圖與座標勾稽 */}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11 }}>
                    <MapPin size={12} color="#9aa3b2" />
                    <select
                      value={stage.mapId ?? ''}
                      onChange={(e) => {
                        const mId = e.target.value || undefined;
                        updateStage(idx, {
                          mapId: mId,
                          targetPos: mId ? stage.targetPos ?? { x: 0, y: 0 } : undefined,
                        });
                      }}
                      style={{ ...inputStyle, flex: 1 }}
                    >
                      <option value="">（未綁定目標地圖）</option>
                      {project.maps.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                    {stage.mapId && (
                      <>
                        <input
                          type="number"
                          min={0}
                          value={stage.targetPos?.x ?? 0}
                          onChange={(e) =>
                            updateStage(idx, {
                              targetPos: {
                                x: Math.max(0, Number(e.target.value) || 0),
                                y: stage.targetPos?.y ?? 0,
                              },
                            })
                          }
                          style={{ ...inputStyle, width: 48 }}
                          title="目標 X 座標"
                        />
                        <input
                          type="number"
                          min={0}
                          value={stage.targetPos?.y ?? 0}
                          onChange={(e) =>
                            updateStage(idx, {
                              targetPos: {
                                x: stage.targetPos?.x ?? 0,
                                y: Math.max(0, Number(e.target.value) || 0),
                              },
                            })
                          }
                          style={{ ...inputStyle, width: 48 }}
                          title="目標 Y 座標"
                        />
                        <button
                          type="button"
                          className="btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveStageIdx(idx);
                            setMapModalTarget({
                              kind: 'stage',
                              stageIdx: idx,
                              mapId: stage.mapId!,
                            });
                          }}
                          style={{ fontSize: 11, padding: '2px 7px', flexShrink: 0 }}
                        >
                          開啟地圖/事件
                        </button>
                        {onJumpToMap && (
                          <button
                            type="button"
                            className="btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToMap(
                                stage.mapId!,
                                stage.targetPos?.x ?? 0,
                                stage.targetPos?.y ?? 0,
                                selectedQuest.id,
                                idx,
                                selectedQuest.title,
                              );
                            }}
                            style={{ fontSize: 11, padding: '2px 7px', flexShrink: 0 }}
                            title="切換至地圖編輯器並選取此目標格位"
                          >
                            跳轉
                          </button>
                        )}
                      </>
                    )}
                  </div>

                  {/* 反查對應事件 */}
                  <div style={{ fontSize: 11 }}>
                    {writers.length > 0 ? (
                      <div style={{ color: '#86efac' }}>
                        對應寫入事件：
                        {writers
                          .map((w) => `${w.mapName}(${w.event.x},${w.event.y}) ${w.event.name}`)
                          .join('、')}
                      </div>
                    ) : (
                      <div style={{ color: '#fbbf24' }}>
                        ⚠ 尚無事件 set_flag 寫入「{stage.requiredFlagKey}」
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ color: '#9aa3b2' }}>請選擇或新增任務。</p>
        )}
      </div>

      {/* 右欄：Flag × 地圖 × 事件 關聯總覽 */}
      <div className="sidebar" style={{ overflowY: 'auto' }}>
        <div className="panel-title">
          <span>關聯總覽（Flag × 事件）</span>
        </div>
        <p style={{ fontSize: 11, color: '#9aa3b2', margin: 0 }}>
          點選展開寫入事件／條件讀取／任務階段；按「套用」直接填入目前選取階段：
        </p>
        {flagUsageList.length === 0 ? (
          <span style={{ fontSize: 12, color: '#9aa3b2' }}>尚無任何旗標</span>
        ) : (
          flagUsageList.map((usage) => {
            const expanded = selectedFlagKey === usage.key;
            return (
              <div
                key={usage.key}
                style={{
                  background: '#0d0f14',
                  border: `1px solid ${expanded ? '#38bdf8' : '#2d3548'}`,
                  borderRadius: 4,
                  padding: '5px 6px',
                  fontSize: 11,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    onClick={() => setSelectedFlagKey(expanded ? '' : usage.key)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: usage.writers.length === 0 ? '#fbbf24' : '#e6e2d8',
                      fontFamily: 'monospace',
                      fontSize: 11,
                      cursor: 'pointer',
                      padding: 0,
                      textAlign: 'left',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {usage.key}
                  </button>
                  {selectedQuest && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => applyFlagToActiveStage(usage.key)}
                      style={{ fontSize: 10, padding: '1px 5px', flexShrink: 0 }}
                    >
                      套用
                    </button>
                  )}
                </div>
                <div style={{ color: '#9aa3b2', fontSize: 10 }}>
                  寫入 {usage.writers.length} · 讀取 {usage.readers.length} · 階段 {usage.stageRefs.length}
                </div>
                {expanded && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3, borderTop: '1px solid #1f2735', paddingTop: 4 }}>
                    {usage.writers.map((w, i) => (
                      <div key={`w-${i}`} style={{ color: '#86efac' }}>
                        [寫] {w.mapName}({w.event.x},{w.event.y}) {w.event.name}
                      </div>
                    ))}
                    {usage.readers.map((r, i) => (
                      <div key={`r-${i}`} style={{ color: '#7dd3fc' }}>
                        [讀] {r.mapName}({r.event.x},{r.event.y}) {r.event.name}
                      </div>
                    ))}
                    {usage.stageRefs.map((s, i) => (
                      <div key={`s-${i}`} style={{ color: '#fde68a' }}>
                        [任] {s.questTitle} — 階段 {s.stageIndex}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {selectedQuest && mapModalTarget && (
        <QuestMapEventModal
          project={project}
          mapId={mapModalTarget.mapId}
          initialPos={
            mapModalTarget.kind === 'giver'
              ? selectedQuest.giverPos ?? { x: 0, y: 0 }
              : selectedQuest.stages[mapModalTarget.stageIdx]?.targetPos ?? { x: 0, y: 0 }
          }
          title={
            mapModalTarget.kind === 'giver'
              ? `${selectedQuest.title} — 發起地點與事件`
              : `${selectedQuest.title} — 階段 ${mapModalTarget.stageIdx + 1} 目標與事件`
          }
          stageHint={
            mapModalTarget.kind === 'stage'
              ? selectedQuest.stages[mapModalTarget.stageIdx]
              : undefined
          }
          onUpdateProject={onUpdateProject}
          onBindCoord={(pos) => {
            if (mapModalTarget.kind === 'giver') {
              updateQuest({ ...selectedQuest, giverPos: pos });
            } else {
              updateStage(mapModalTarget.stageIdx, { targetPos: pos });
            }
          }}
          onClose={() => setMapModalTarget(null)}
        />
      )}
    </div>
  );
}
