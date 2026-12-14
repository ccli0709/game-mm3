import { useState } from 'react';
import { MapPin, Plus, X } from 'lucide-react';
import type {
  EdgeType,
  EventData,
  FloorType,
  ProjectData,
  QuestStage,
} from '../../core/index.ts';
import { EventBlockEditor } from '../map-editor/EventBlockEditor.tsx';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';

interface QuestMapEventModalProps {
  project: ProjectData;
  mapId: string;
  initialPos: { x: number; y: number };
  title: string;
  stageHint?: Pick<QuestStage, 'description' | 'requiredFlagKey' | 'requiredFlagValue'>;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  onBindCoord: (pos: { x: number; y: number }) => void;
  onClose: () => void;
}

const FLOOR_COLORS: Record<FloorType, string> = {
  grass: '#2d5a27',
  stone: '#4a4e54',
  desert: '#c59d4e',
  water: '#1d4f8a',
  lava: '#992b1d',
  forest: '#1b4018',
  mountain: '#6e6051',
  pit: '#1a1118',
  spinner: '#4f3a65',
  teleporter: '#1e6e78',
};

export function QuestMapEventModal({
  project,
  mapId,
  initialPos,
  title,
  stageHint,
  onUpdateProject,
  onBindCoord,
  onClose,
}: QuestMapEventModalProps) {
  const map = project.maps.find((m) => m.id === mapId);
  const [coord, setCoord] = useState(() => ({
    x: map ? Math.min(Math.max(0, initialPos.x), map.width - 1) : 0,
    y: map ? Math.min(Math.max(0, initialPos.y), map.height - 1) : 0,
  }));

  if (!map) return null;

  const cellPx = Math.max(18, Math.min(30, Math.floor(460 / Math.max(map.width, map.height))));

  const handleSelectTile = (x: number, y: number) => {
    setCoord({ x, y });
    onBindCoord({ x, y });
  };

  const quickAddStageEvent = () => {
    if (!stageHint) return;
    const newEvt: EventData = {
      id: `evt_${Date.now()}`,
      name: stageHint.description.slice(0, 16) || '任務事件',
      mapId: map.id,
      x: coord.x,
      y: coord.y,
      trigger: 'on_interact',
      repeatable: false,
      conditionMode: 'all',
      conditions: [],
      actions: [
        {
          type: 'show_dialog',
          speaker: 'NPC',
          text: stageHint.description || '任務進度已更新。',
        },
        {
          type: 'set_flag',
          flagKey: stageHint.requiredFlagKey || 'new_flag',
          value: stageHint.requiredFlagValue,
        },
      ],
    };
    onUpdateProject((prev) => ({
      ...prev,
      events: [...prev.events, newEvt],
    }));
  };

  const edgeColor = (edge: EdgeType) => {
    if (edge === 'none') return '1px solid rgba(255,255,255,0.06)';
    if (edge === 'door') return '2px solid #d4af37';
    if (edge === 'locked_door') return '2px solid #ef4444';
    return '2px solid #cbd5e1';
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        background: 'rgba(5, 8, 14, 0.82)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: 'relative',
          width: 'min(1120px, 96vw)',
          height: 'min(740px, 90vh)',
          background: '#12151d',
          border: '1px solid #8a6d3b',
          borderRadius: 8,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <DevComponentTag name="QuestMapEventModal.tsx" corner="bottom-left" />

        {/* 標題列 */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            borderBottom: '1px solid #2d3548',
            background: '#181c26',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MapPin size={15} color="#d4af37" />
            <strong style={{ fontSize: 13, color: '#d4af37' }}>{title}</strong>
            <span style={{ fontSize: 12, color: '#9aa3b2' }}>
              — {map.name} ({coord.x}, {coord.y})
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {stageHint && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={quickAddStageEvent}
                style={{ fontSize: 11, padding: '4px 8px' }}
                title="於此格位快速新增含對話與 set_flag 的互動事件"
              >
                <Plus size={12} /> 快速建立寫入「{stageHint.requiredFlagKey}」事件
              </button>
            )}
            <button type="button" className="btn" onClick={onClose}>
              <X size={13} /> 完成並關閉
            </button>
          </div>
        </div>

        {/* 主內容：左側地圖網格 + 右側事件編輯器 */}
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'minmax(360px, 1fr) 420px',
            minHeight: 0,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
              overflow: 'auto',
              borderRight: '1px solid #2d3548',
              gap: 10,
            }}
          >
            <div style={{ fontSize: 11, color: '#9aa3b2' }}>
              點擊任一格位即可綁定座標，並在右側直接新增或編輯該格位事件：
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${map.width}, ${cellPx}px)`,
                border: '2px solid #8a6d3b',
                background: '#090b0f',
              }}
            >
              {map.tiles.map((row, y) =>
                row.map((tile, x) => {
                  const isSelected = coord.x === x && coord.y === y;
                  const hasEvent = project.events.some(
                    (e) => e.mapId === map.id && e.x === x && e.y === y,
                  );
                  const hasSpawn = map.spawns.some(
                    (s) => s.position.x === x && s.position.y === y,
                  );

                  return (
                    <div
                      key={`${x}-${y}`}
                      onClick={() => handleSelectTile(x, y)}
                      title={`(${x}, ${y})`}
                      style={{
                        width: cellPx,
                        height: cellPx,
                        background: FLOOR_COLORS[tile.floorType],
                        borderTop: edgeColor(tile.edges.N),
                        borderRight: edgeColor(tile.edges.E),
                        borderBottom: edgeColor(tile.edges.S),
                        borderLeft: edgeColor(tile.edges.W),
                        outline: isSelected ? '2px solid #38bdf8' : 'none',
                        outlineOffset: -2,
                        position: 'relative',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: Math.max(9, Math.floor(cellPx * 0.42)),
                        fontWeight: 700,
                        userSelect: 'none',
                      }}
                    >
                      {hasEvent && (
                        <span
                          style={{
                            color: '#fde047',
                            textShadow: '0 1px 2px #000',
                          }}
                        >
                          E
                        </span>
                      )}
                      {!hasEvent && hasSpawn && (
                        <span
                          style={{
                            color: '#f87171',
                            textShadow: '0 1px 2px #000',
                          }}
                        >
                          M
                        </span>
                      )}
                    </div>
                  );
                }),
              )}
            </div>
            <div style={{ display: 'flex', gap: 14, fontSize: 11, color: '#9aa3b2' }}>
              <span><strong style={{ color: '#fde047' }}>E</strong> = 已有事件</span>
              <span><strong style={{ color: '#f87171' }}>M</strong> = 怪物生成點</span>
              <span><strong style={{ color: '#38bdf8' }}>藍框</strong> = 目前選取／綁定格位</span>
            </div>
          </div>

          {/* 右側：內嵌 EventBlockEditor */}
          <div style={{ padding: 12, overflowY: 'auto', background: '#141821' }}>
            <EventBlockEditor
              mapId={map.id}
              x={coord.x}
              y={coord.y}
              project={project}
              onChangeEvents={(nextEvents) =>
                onUpdateProject((prev) => ({
                  ...prev,
                  events: nextEvents,
                }))
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
