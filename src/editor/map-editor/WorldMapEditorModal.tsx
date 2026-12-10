import { useState } from 'react';
import type { MapData, ProjectData } from '../../core/index.ts';
import { syncOutdoorWorldBorders } from '../../engine/index.ts';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';

interface WorldMapEditorModalProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  onSelectMap: (mapId: string) => void;
  onClose: () => void;
}

const GRID_COLS = 6;
const GRID_ROWS = 6;
const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function WorldMapEditorModal({
  project,
  onUpdateProject,
  onSelectMap,
  onClose,
}: WorldMapEditorModalProps) {
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);

  const outdoorMaps = project.maps.filter((m) => m.type === 'outdoor');
  const unplacedMaps = outdoorMaps
    .filter((m) => !m.worldCoord)
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));

  const placedByKey = new Map<string, MapData>();
  for (const m of outdoorMaps) {
    if (m.worldCoord) {
      placedByKey.set(`${m.worldCoord.gx},${m.worldCoord.gy}`, m);
    }
  }

  const placeMapAt = (mapId: string, gx: number, gy: number) => {
    onUpdateProject((prev) => {
      const dragged = prev.maps.find((m) => m.id === mapId);
      if (!dragged || dragged.type !== 'outdoor') return prev;
      const occupant = prev.maps.find(
        (m) =>
          m.id !== mapId &&
          m.type === 'outdoor' &&
          m.worldCoord?.gx === gx &&
          m.worldCoord?.gy === gy,
      );
      const prevCoord = dragged.worldCoord;
      const nextMaps = prev.maps.map((m) => {
        if (m.id === mapId) {
          return { ...m, worldCoord: { gx, gy } };
        }
        if (occupant && m.id === occupant.id) {
          return { ...m, worldCoord: prevCoord };
        }
        return m;
      });
      return { ...prev, maps: syncOutdoorWorldBorders(nextMaps) };
    });
  };

  const unplaceMap = (mapId: string) => {
    onUpdateProject((prev) => {
      const nextMaps = prev.maps.map((m) =>
        m.id === mapId ? { ...m, worldCoord: undefined } : m,
      );
      return { ...prev, maps: syncOutdoorWorldBorders(nextMaps) };
    });
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{
          width: 'min(920px, 95vw)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <DevComponentTag name="WorldMapEditorModal.tsx" corner="bottom-left" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div>
            <h3 style={{ margin: 0, color: '#d4af37' }}>
              野外世界地圖編輯器（拖拉配置區域）
            </h3>
            <div style={{ fontSize: 11, color: '#9aa3b2' }}>
              將野外地圖拖曳至網格即可相連：相鄰邊界自動暢通（無須提示直接跨圖），無相鄰側維持為不可前往的深海海域。
            </div>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '210px 1fr',
            gap: 12,
            minHeight: 0,
            overflow: 'auto',
          }}
        >
          {/* 左側：未配置野外地圖清單（亦可拖回此處移出世界格） */}
          <div
            className="panel-box"
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              minHeight: 360,
              border:
                dragOverKey === 'unplaced'
                  ? '1px dashed #38bdf8'
                  : '1px solid #2d3548',
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverKey('unplaced');
            }}
            onDragLeave={() => setDragOverKey(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOverKey(null);
              const mapId = e.dataTransfer.getData('text/plain');
              if (mapId) unplaceMap(mapId);
            }}
          >
            <div className="panel-title">
              <span>未配置野外地圖 ({unplacedMaps.length})</span>
            </div>
            {unplacedMaps.length === 0 ? (
              <div style={{ fontSize: 11, color: '#64748b' }}>
                {outdoorMaps.length === 0
                  ? '目前沒有野外類型地圖，請先新增野外地圖。'
                  : '所有野外地圖皆已配置於世界網格中（可拖回此處取消配置）。'}
              </div>
            ) : (
              unplacedMaps.map((m) => (
                <div
                  key={m.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', m.id);
                  }}
                  style={{
                    background: '#131722',
                    border: '1px solid #4ade80',
                    borderRadius: 6,
                    padding: '6px 8px',
                    fontSize: 12,
                    cursor: 'grab',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{m.name}</span>
                  <span style={{ fontSize: 10, color: '#9aa3b2' }}>
                    {m.width}×{m.height}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* 右側：6×6 世界地圖格網 */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${GRID_COLS}, minmax(95px, 1fr))`,
              gap: 6,
              background: '#0b0e14',
              padding: 10,
              borderRadius: 6,
              border: '1px solid #2d3548',
            }}
          >
            {Array.from({ length: GRID_ROWS }, (_, gy) =>
              Array.from({ length: GRID_COLS }, (_, gx) => {
                const key = `${gx},${gy}`;
                const m = placedByKey.get(key);
                const label = `${COL_LETTERS[gx]}${gy + 1}`;
                const hasN = placedByKey.has(`${gx},${gy - 1}`);
                const hasE = placedByKey.has(`${gx + 1},${gy}`);
                const hasS = placedByKey.has(`${gx},${gy + 1}`);
                const hasW = placedByKey.has(`${gx - 1},${gy}`);

                return (
                  <div
                    key={key}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverKey(key);
                    }}
                    onDragLeave={() => setDragOverKey(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverKey(null);
                      const mapId = e.dataTransfer.getData('text/plain');
                      if (mapId) placeMapAt(mapId, gx, gy);
                    }}
                    style={{
                      minHeight: 74,
                      background: m ? '#17221b' : '#11151f',
                      borderTop: m
                        ? `3px solid ${hasN ? '#4ade80' : '#38bdf8'}`
                        : '1px dashed #2d3548',
                      borderRight: m
                        ? `3px solid ${hasE ? '#4ade80' : '#38bdf8'}`
                        : '1px dashed #2d3548',
                      borderBottom: m
                        ? `3px solid ${hasS ? '#4ade80' : '#38bdf8'}`
                        : '1px dashed #2d3548',
                      borderLeft: m
                        ? `3px solid ${hasW ? '#4ade80' : '#38bdf8'}`
                        : '1px dashed #2d3548',
                      outline:
                        dragOverKey === key ? '2px solid #38bdf8' : 'none',
                      borderRadius: 6,
                      padding: 6,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      fontSize: 11,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#64748b',
                        fontSize: 10,
                      }}
                    >
                      <span>{label}</span>
                      {m && (
                        <button
                          type="button"
                          title="移出世界網格"
                          onClick={() => unplaceMap(m.id)}
                          style={{
                            background: 'transparent',
                            border: 'none',
                            color: '#9aa3b2',
                            cursor: 'pointer',
                            padding: 0,
                            fontSize: 11,
                          }}
                        >
                          ×
                        </button>
                      )}
                    </div>
                    {m ? (
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', m.id);
                        }}
                        style={{
                          cursor: 'grab',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 3,
                        }}
                      >
                        <strong style={{ color: '#e6e2d8', fontSize: 12 }}>
                          {m.name}
                        </strong>
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '1px 4px', fontSize: 10 }}
                          onClick={() => {
                            onSelectMap(m.id);
                            onClose();
                          }}
                        >
                          編輯地圖
                        </button>
                      </div>
                    ) : (
                      <span style={{ color: '#334155', fontSize: 10 }}>
                        拖曳至此
                      </span>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
