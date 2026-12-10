import { useMemo, useRef, useState } from 'react';
import { Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import type { MapData, ProjectData } from '../../core/index.ts';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';

interface MapGraphViewerModalProps {
  project: ProjectData;
  currentMapId: string;
  onSelectMap: (mapId: string) => void;
  onClose: () => void;
}

interface DirectedEdge {
  from: string;
  to: string;
  count: number;
}

const TYPE_STYLES: Record<
  MapData['type'],
  { label: string; border: string; badge: string }
> = {
  outdoor: { label: '野外', border: '#4ade80', badge: '#14532d' },
  town: { label: '城鎮', border: '#d4af37', badge: '#422006' },
  dungeon: { label: '地下城', border: '#f87171', badge: '#450a0a' },
};

const NODE_W = 160;
const NODE_H = 64;

export function MapGraphViewerModal({
  project,
  currentMapId,
  onSelectMap,
  onClose,
}: MapGraphViewerModalProps) {
  const [pan, setPan] = useState({ x: 40, y: 40 });
  const [zoom, setZoom] = useState(1);
  const draggingRef = useRef<{
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);
  const movedRef = useRef(false);

  const edges = useMemo<DirectedEdge[]>(() => {
    const counts = new Map<string, number>();
    const addEdge = (from: string, to: string) => {
      if (!from || !to || from === to) return;
      if (!project.maps.some((m) => m.id === to)) return;
      const key = `${from}=>${to}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    };

    for (const m of project.maps) {
      for (const row of m.tiles) {
        for (const tile of row) {
          if (tile.teleportTarget?.mapId) {
            addEdge(m.id, tile.teleportTarget.mapId);
          }
        }
      }
    }

    for (const evt of project.events) {
      for (const act of evt.actions) {
        if (act.type === 'teleport') {
          addEdge(evt.mapId, act.mapId);
        } else if (act.type === 'prompt_password' && act.onSuccessTeleport) {
          addEdge(evt.mapId, act.onSuccessTeleport.mapId);
        }
      }
    }

    return Array.from(counts.entries()).map(([key, count]) => {
      const [from, to] = key.split('=>');
      return { from, to, count };
    });
  }, [project.maps, project.events]);

  const nodePositions = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    const cols = Math.max(2, Math.ceil(Math.sqrt(project.maps.length)));
    const sorted = [...project.maps].sort((a, b) =>
      a.name.localeCompare(b.name, 'zh-Hant'),
    );
    sorted.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      pos.set(m.id, {
        x: col * 240 + 40,
        y: row * 140 + 40,
      });
    });
    return pos;
  }, [project.maps]);

  const edgeSet = useMemo(
    () => new Set(edges.map((e) => `${e.from}=>${e.to}`)),
    [edges],
  );

  const clampZoom = (z: number) => Math.min(2.4, Math.max(0.35, z));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{
          width: 'min(920px, 94vw)',
          height: 'min(640px, 88vh)',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <DevComponentTag name="MapGraphViewerModal.tsx" corner="bottom-left" />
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
              地圖關聯檢視器（{project.maps.length} 張地圖 · {edges.length} 條傳送連線）
            </h3>
            <div style={{ fontSize: 11, color: '#9aa3b2' }}>
              拖曳畫布移動 · 滾輪或按鈕縮放 · 點擊任一地圖即可關閉並切換編輯
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              className="btn"
              title="縮小"
              onClick={() => setZoom((z) => clampZoom(Number((z - 0.15).toFixed(2))))}
            >
              <ZoomOut size={14} />
            </button>
            <span style={{ fontSize: 12, minWidth: 44, textAlign: 'center' }}>
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              className="btn"
              title="放大"
              onClick={() => setZoom((z) => clampZoom(Number((z + 0.15).toFixed(2))))}
            >
              <ZoomIn size={14} />
            </button>
            <button
              type="button"
              className="btn"
              title="重置視圖"
              onClick={() => {
                setPan({ x: 40, y: 40 });
                setZoom(1);
              }}
            >
              <Maximize2 size={14} /> 重置
            </button>
            <button type="button" className="btn" onClick={onClose}>
              關閉
            </button>
          </div>
        </div>

        <div
          style={{
            position: 'relative',
            flex: 1,
            background: '#0b0e14',
            border: '1px solid #2d3548',
            borderRadius: 6,
            overflow: 'hidden',
            cursor: 'grab',
            userSelect: 'none',
          }}
          onMouseDown={(e) => {
            movedRef.current = false;
            draggingRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origPanX: pan.x,
              origPanY: pan.y,
            };
          }}
          onMouseMove={(e) => {
            const drag = draggingRef.current;
            if (!drag) return;
            const dx = e.clientX - drag.startX;
            const dy = e.clientY - drag.startY;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) movedRef.current = true;
            setPan({ x: drag.origPanX + dx, y: drag.origPanY + dy });
          }}
          onMouseUp={() => {
            draggingRef.current = null;
          }}
          onMouseLeave={() => {
            draggingRef.current = null;
          }}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.1 : -0.1;
            setZoom((z) => clampZoom(Number((z + delta).toFixed(2))));
          }}
        >
          <div
            style={{
              position: 'absolute',
              inset: 0,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
          >
            {/* 有向傳送連線層 */}
            <svg
              width={2400}
              height={1600}
              style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}
            >
              <defs>
                <marker
                  id="map-arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
                </marker>
              </defs>
              {edges.map((edge) => {
                const a = nodePositions.get(edge.from);
                const b = nodePositions.get(edge.to);
                if (!a || !b) return null;
                const ax = a.x + NODE_W / 2;
                const ay = a.y + NODE_H / 2;
                const bx = b.x + NODE_W / 2;
                const by = b.y + NODE_H / 2;
                const dx = bx - ax;
                const dy = by - ay;
                const len = Math.hypot(dx, dy) || 1;
                const ux = dx / len;
                const uy = dy / len;

                // 縮短起終點至節點外框附近，避免箭頭被卡片遮住
                const startX = ax + ux * 42;
                const startY = ay + uy * 28;
                const endX = bx - ux * 48;
                const endY = by - uy * 34;

                const hasReverse = edgeSet.has(`${edge.to}=>${edge.from}`);
                const curveOffset = hasReverse ? 28 : 0;
                const nx = -uy;
                const ny = ux;
                const cx = (startX + endX) / 2 + nx * curveOffset;
                const cy = (startY + endY) / 2 + ny * curveOffset;

                const d =
                  curveOffset !== 0
                    ? `M ${startX} ${startY} Q ${cx} ${cy} ${endX} ${endY}`
                    : `M ${startX} ${startY} L ${endX} ${endY}`;

                return (
                  <g key={`${edge.from}=>${edge.to}`}>
                    <path
                      d={d}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth={2}
                      markerEnd="url(#map-arrow)"
                    />
                    {edge.count > 1 && (
                      <text
                        x={cx}
                        y={cy - 6}
                        fill="#bae6fd"
                        fontSize={11}
                        textAnchor="middle"
                      >
                        ×{edge.count}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 地圖節點卡片 */}
            {project.maps.map((m) => {
              const p = nodePositions.get(m.id);
              if (!p) return null;
              const style = TYPE_STYLES[m.type];
              const isCurrent = m.id === currentMapId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (movedRef.current) return;
                    onSelectMap(m.id);
                    onClose();
                  }}
                  style={{
                    position: 'absolute',
                    left: p.x,
                    top: p.y,
                    width: NODE_W,
                    height: NODE_H,
                    background: isCurrent ? '#1e2638' : '#131722',
                    border: `2px solid ${isCurrent ? '#fbbf24' : style.border}`,
                    borderRadius: 8,
                    padding: '6px 10px',
                    color: '#e6e2d8',
                    textAlign: 'left',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.45)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 10,
                        padding: '1px 5px',
                        borderRadius: 4,
                        background: style.badge,
                        color: style.border,
                      }}
                    >
                      {style.label}
                    </span>
                    <span style={{ fontSize: 10, color: '#9aa3b2' }}>
                      {m.width}×{m.height}
                    </span>
                  </div>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: 13,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {m.name}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
