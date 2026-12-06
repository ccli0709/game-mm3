import { useState } from 'react';
import { Play, Plus } from 'lucide-react';
import type {
  EdgeType,
  FloorType,
  MapData,
  ProjectData,
  TileData,
} from '../../core/index.ts';
import { EventBlockEditor } from './EventBlockEditor.tsx';

interface MapEventEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  onPlaytest: (mapId: string, x: number, y: number) => void;
}

const FLOOR_COLORS: Record<FloorType, string> = {
  grass: '#2d5a27',
  stone: '#4a4e54',
  water: '#1d4f8a',
  lava: '#992b1d',
  forest: '#1b4018',
  mountain: '#6e6051',
  pit: '#1a1118',
  spinner: '#4f3a65',
  teleporter: '#1e6e78',
};

const FLOOR_LABELS: Record<FloorType, string> = {
  grass: '草地',
  stone: '石板',
  water: '水域',
  lava: '岩漿',
  forest: '森林',
  mountain: '山脈',
  pit: '陷阱坑',
  spinner: '旋轉格',
  teleporter: '傳送點',
};

const EDGE_LABELS: Record<EdgeType, string> = {
  none: '無牆面',
  wall: '實體牆',
  door: '木門（可過）',
  locked_door: '上鎖鐵門',
  secret_door: '暗門',
};

function createBlankMap(id: string, name: string): MapData {
  const width = 16;
  const height = 16;
  const tiles: TileData[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => ({
      floorType: 'stone' as const,
      floorTextureId: 'floor_stone',
      wallTextureId: 'wall_stone',
      edges: {
        N: y === 0 ? ('wall' as const) : ('none' as const),
        S: y === height - 1 ? ('wall' as const) : ('none' as const),
        W: x === 0 ? ('wall' as const) : ('none' as const),
        E: x === width - 1 ? ('wall' as const) : ('none' as const),
      },
    })),
  );
  return {
    id,
    name,
    type: 'dungeon',
    width,
    height,
    ambientLight: 0.85,
    tiles,
    spawns: [],
  };
}

export function MapEventEditor({
  project,
  onUpdateProject,
  onPlaytest,
}: MapEventEditorProps) {
  const [selectedMapId, setSelectedMapId] = useState(
    project.maps[0]?.id ?? '',
  );
  const [selectedTile, setSelectedTile] = useState({ x: 7, y: 10 });
  const [tool, setTool] = useState<'select' | 'paint_floor'>('select');
  const [brushFloor, setBrushFloor] = useState<FloorType>('stone');

  const currentMap =
    project.maps.find((m) => m.id === selectedMapId) ?? project.maps[0];

  const activeTile =
    currentMap.tiles[selectedTile.y]?.[selectedTile.x] ??
    currentMap.tiles[0][0];

  const updateCurrentMap = (updater: (m: MapData) => MapData) => {
    onUpdateProject((prev) => ({
      ...prev,
      maps: prev.maps.map((m) => (m.id === currentMap.id ? updater(m) : m)),
    }));
  };

  const paintTileFloor = (x: number, y: number, floorType: FloorType) => {
    const texId =
      floorType === 'grass' || floorType === 'forest'
        ? 'floor_grass'
        : floorType === 'water'
          ? 'floor_water'
          : 'floor_stone';
    updateCurrentMap((m) => ({
      ...m,
      tiles: m.tiles.map((row, ry) =>
        row.map((tile, rx) =>
          rx === x && ry === y
            ? { ...tile, floorType, floorTextureId: texId }
            : tile,
        ),
      ),
    }));
  };

  const updateEdge = (
    dir: 'N' | 'E' | 'S' | 'W',
    edgeType: EdgeType,
  ) => {
    updateCurrentMap((m) => ({
      ...m,
      tiles: m.tiles.map((row, ry) =>
        row.map((tile, rx) =>
          rx === selectedTile.x && ry === selectedTile.y
            ? { ...tile, edges: { ...tile.edges, [dir]: edgeType } }
            : tile,
        ),
      ),
    }));
  };

  const addNewMap = () => {
    const id = `map_${Date.now()}`;
    const nextMap = createBlankMap(id, `新地圖 ${project.maps.length + 1}`);
    onUpdateProject((prev) => ({ ...prev, maps: [...prev.maps, nextMap] }));
    setSelectedMapId(id);
    setSelectedTile({ x: 0, y: 0 });
  };

  const currentSpawn = currentMap.spawns.find(
    (s) => s.position.x === selectedTile.x && s.position.y === selectedTile.y,
  );

  const cellPx = Math.max(
    18,
    Math.min(30, Math.floor(460 / Math.max(currentMap.width, currentMap.height))),
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '220px 1fr 330px',
        gap: 12,
        height: '100%',
        minHeight: 0,
      }}
    >
      {/* 左側：地圖清單與筆刷 */}
      <div className="sidebar">
        <div className="panel-box">
          <div className="panel-title">
            <span>地圖列表</span>
            <button
              type="button"
              className="btn"
              style={{ padding: '2px 6px', fontSize: 11 }}
              onClick={addNewMap}
            >
              <Plus size={12} /> 新增
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {project.maps.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn ${m.id === currentMap.id ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'space-between' }}
                onClick={() => {
                  setSelectedMapId(m.id);
                  setSelectedTile({ x: 0, y: 0 });
                }}
              >
                <span>{m.name}</span>
                <span style={{ fontSize: 11, opacity: 0.75 }}>
                  {m.width}×{m.height}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-title">
            <span>編輯工具</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              type="button"
              className={`btn ${tool === 'select' ? 'btn-primary' : ''}`}
              onClick={() => setTool('select')}
            >
              選取地格 / 編輯牆面與事件
            </button>
            <button
              type="button"
              className={`btn ${tool === 'paint_floor' ? 'btn-primary' : ''}`}
              onClick={() => setTool('paint_floor')}
            >
              地板筆刷（點擊塗色）
            </button>
          </div>

          {tool === 'paint_floor' && (
            <div style={{ marginTop: 8 }}>
              <select
                value={brushFloor}
                onChange={(e) => setBrushFloor(e.target.value as FloorType)}
                style={{
                  width: '100%',
                  background: '#0d0f14',
                  color: '#e6e2d8',
                  border: '1px solid #2d3548',
                  borderRadius: 4,
                  padding: 4,
                  fontSize: 12,
                }}
              >
                {Object.entries(FLOOR_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* 中央：2D 互動網格畫布 */}
      <div
        style={{
          background: '#12151d',
          border: '1px solid #2d3548',
          borderRadius: 8,
          padding: 12,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          overflow: 'auto',
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 10,
          }}
        >
          <span style={{ fontSize: 13 }}>
            正在編輯：<strong>{currentMap.name}</strong> — 選取座標 (
            {selectedTile.x}, {selectedTile.y})
          </span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() =>
              onPlaytest(currentMap.id, selectedTile.x, selectedTile.y)
            }
          >
            <Play size={13} /> 從此格位試玩
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${currentMap.width}, ${cellPx}px)`,
            border: '2px solid #8a6d3b',
            background: '#090b0f',
          }}
        >
          {currentMap.tiles.map((row, y) =>
            row.map((tile, x) => {
              const isSelected =
                selectedTile.x === x && selectedTile.y === y;
              const hasEvent = project.events.some(
                (e) => e.mapId === currentMap.id && e.x === x && e.y === y,
              );
              const hasSpawn = currentMap.spawns.some(
                (s) => s.position.x === x && s.position.y === y,
              );

              const edgeColor = (edge: EdgeType) => {
                if (edge === 'none') return '1px solid rgba(255,255,255,0.06)';
                if (edge === 'door') return '2px solid #d4af37';
                if (edge === 'locked_door') return '2px solid #ef4444';
                return '2px solid #cbd5e1';
              };

              return (
                <div
                  key={`${x}-${y}`}
                  onClick={() => {
                    setSelectedTile({ x, y });
                    if (tool === 'paint_floor') {
                      paintTileFloor(x, y, brushFloor);
                    }
                  }}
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
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#fff',
                  }}
                >
                  {hasSpawn ? 'M' : hasEvent ? 'E' : null}
                </div>
              );
            }),
          )}
        </div>
      </div>

      {/* 右側：地格屬性、怪物生成與 TCA 事件積木 */}
      <div className="sidebar">
        <div className="panel-box">
          <div className="panel-title">
            <span>地格屬性 ({selectedTile.x}, {selectedTile.y})</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>地板類型</span>
              <select
                value={activeTile.floorType}
                onChange={(e) =>
                  paintTileFloor(
                    selectedTile.x,
                    selectedTile.y,
                    e.target.value as FloorType,
                  )
                }
                style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4 }}
              >
                {Object.entries(FLOOR_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            {(['N', 'E', 'S', 'W'] as const).map((dir) => (
              <label
                key={dir}
                style={{ display: 'flex', justifyContent: 'space-between' }}
              >
                <span>{dir} 側邊界</span>
                <select
                  value={activeTile.edges[dir]}
                  onChange={(e) => updateEdge(dir, e.target.value as EdgeType)}
                  style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4 }}
                >
                  {Object.entries(EDGE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </div>

        <div className="panel-box">
          <div className="panel-title">
            <span>怪物生成點 (M)</span>
          </div>
          {currentSpawn ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
              <select
                value={currentSpawn.monsterIds[0] ?? ''}
                onChange={(e) =>
                  updateCurrentMap((m) => ({
                    ...m,
                    spawns: m.spawns.map((s) =>
                      s.id === currentSpawn.id
                        ? { ...s, monsterIds: [e.target.value] }
                        : s,
                    ),
                  }))
                }
                style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: 3 }}
              >
                {project.database.monsters.map((mon) => (
                  <option key={mon.id} value={mon.id}>
                    {mon.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  updateCurrentMap((m) => ({
                    ...m,
                    spawns: m.spawns.filter((s) => s.id !== currentSpawn.id),
                  }))
                }
              >
                移除生成點
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn"
              style={{ width: '100%' }}
              onClick={() => {
                const firstMon =
                  project.database.monsters[0]?.id ?? 'goblin_scout';
                updateCurrentMap((m) => ({
                  ...m,
                  spawns: [
                    ...m.spawns,
                    {
                      id: `spawn_${Date.now()}`,
                      position: { ...selectedTile },
                      monsterIds: [firstMon],
                      respawnable: false,
                    },
                  ],
                }));
              }}
            >
              + 在此格放置怪物
            </button>
          )}
        </div>

        <div className="panel-box">
          <EventBlockEditor
            mapId={currentMap.id}
            x={selectedTile.x}
            y={selectedTile.y}
            project={project}
            onChangeEvents={(nextEvents) =>
              onUpdateProject((prev) => ({ ...prev, events: nextEvents }))
            }
          />
        </div>
      </div>
    </div>
  );
}
