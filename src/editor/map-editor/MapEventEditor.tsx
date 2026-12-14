import { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  GitFork,
  Globe,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type {
  EdgeType,
  FloorType,
  MapData,
  ProjectData,
} from '../../core/index.ts';
import { syncOutdoorWorldBorders } from '../../engine/index.ts';
import { EventBlockEditor } from './EventBlockEditor.tsx';
import { generateMapFromTemplate } from './mapGenerator.ts';
import { MapGraphViewerModal } from './MapGraphViewerModal.tsx';
import { WorldMapEditorModal } from './WorldMapEditorModal.tsx';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';

type MapType = MapData['type'];

const MAP_TYPE_OPTIONS: Array<{ value: MapType; label: string }> = [
  { value: 'outdoor', label: '野外' },
  { value: 'town', label: '城鎮' },
  { value: 'dungeon', label: '地下城' },
];

interface MapEventEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  onPlaytest: (mapId: string, x: number, y: number) => void;
  initialTarget?: { mapId: string; x: number; y: number; seq: number } | null;
  returnQuestLabel?: string;
  onReturnToQuest?: () => void;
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

const FLOOR_LABELS: Record<FloorType, string> = {
  grass: '草地',
  stone: '石板',
  desert: '沙漠',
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

export function MapEventEditor({
  project,
  onUpdateProject,
  onPlaytest,
  initialTarget,
  returnQuestLabel,
  onReturnToQuest,
}: MapEventEditorProps) {
  const [selectedMapId, setSelectedMapId] = useState(
    initialTarget?.mapId ?? project.maps[0]?.id ?? '',
  );
  const [selectedTile, setSelectedTile] = useState(
    initialTarget ? { x: initialTarget.x, y: initialTarget.y } : { x: 7, y: 10 },
  );
  const [tool, setTool] = useState<'select' | 'paint_floor'>('select');
  const [brushFloor, setBrushFloor] = useState<FloorType>('stone');
  const [clearIconsAndEvents, setClearIconsAndEvents] = useState(false);
  const [collapsedMapTypes, setCollapsedMapTypes] = useState<
    Record<string, boolean>
  >({});

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGraphModal, setShowGraphModal] = useState(false);
  const [showWorldMapModal, setShowWorldMapModal] = useState(false);
  const [pendingDeleteMap, setPendingDeleteMap] = useState<MapData | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'regenerate'>('create');
  const [newMapType, setNewMapType] = useState<MapType>('outdoor');
  const [newMapName, setNewMapName] = useState('新野外地圖');
  const [newWidth, setNewWidth] = useState(16);
  const [newHeight, setNewHeight] = useState(16);
  const [newDifficulty, setNewDifficulty] = useState(1);
  const [newMonsterCount, setNewMonsterCount] = useState(5);
  const [newChestCount, setNewChestCount] = useState(2);
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>(() =>
    project.database.shops.map((s) => s.id),
  );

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

  const resolveDefaultFloorTexId = (floorType: FloorType): string => {
    const terrainTex = project.database.terrains.find(
      (t) => t.id === floorType,
    )?.defaultTextureId;
    if (terrainTex) return terrainTex;
    return floorType === 'grass' || floorType === 'forest'
      ? 'floor_grass'
      : floorType === 'desert'
        ? 'floor_desert'
        : floorType === 'water'
          ? 'floor_water'
          : floorType === 'lava'
            ? 'floor_lava'
            : 'floor_stone';
  };

  const paintTileFloor = (x: number, y: number, floorType: FloorType) => {
    const texId = resolveDefaultFloorTexId(floorType);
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

  const fillAllTilesFloor = (floorType: FloorType) => {
    const label = FLOOR_LABELS[floorType] ?? floorType;
    const clearHint = clearIconsAndEvents
      ? '\n並清空此地圖原有的 2D 圖示（怪物生成點）與事件。'
      : '';
    if (
      !window.confirm(
        `確定要將目前地圖「${currentMap.name}」的所有地格一鍵舖滿為「${label}」嗎？${clearHint}`,
      )
    ) {
      return;
    }
    const texId = resolveDefaultFloorTexId(floorType);
    onUpdateProject((prev) => ({
      ...prev,
      maps: prev.maps.map((m) =>
        m.id === currentMap.id
          ? {
              ...m,
              spawns: clearIconsAndEvents ? [] : m.spawns,
              tiles: m.tiles.map((row) =>
                row.map((tile) => ({ ...tile, floorType, floorTextureId: texId })),
              ),
            }
          : m,
      ),
      events: clearIconsAndEvents
        ? prev.events.filter((e) => e.mapId !== currentMap.id)
        : prev.events,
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

  const applyTemplateDefaults = (type: MapType, preserveNameAndSize = false) => {
    setNewMapType(type);
    if (!preserveNameAndSize) {
      const label = MAP_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? '';
      setNewMapName(`新${label}地圖 ${project.maps.length + 1}`);
      setNewWidth(16);
      setNewHeight(16);
    }
    if (type === 'town') {
      setNewMonsterCount(0);
      setNewChestCount(1);
      setSelectedShopIds(project.database.shops.map((s) => s.id));
    } else if (type === 'outdoor') {
      setNewMonsterCount(5);
      setNewChestCount(2);
    } else {
      setNewMonsterCount(6);
      setNewChestCount(4);
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    applyTemplateDefaults('outdoor');
    setNewDifficulty(1);
    setShowCreateModal(true);
  };

  const openRegenerateModal = () => {
    setModalMode('regenerate');
    setNewMapType(currentMap.type);
    setNewMapName(currentMap.name);
    setNewWidth(currentMap.width);
    setNewHeight(currentMap.height);
    setNewDifficulty(1);
    setNewMonsterCount(
      currentMap.spawns.length > 0
        ? currentMap.spawns.length
        : currentMap.type === 'town'
          ? 0
          : 5,
    );
    setNewChestCount(currentMap.type === 'town' ? 1 : currentMap.type === 'outdoor' ? 2 : 4);
    setSelectedShopIds(project.database.shops.map((s) => s.id));
    setShowCreateModal(true);
  };

  const confirmCreateMap = () => {
    const targetId = modalMode === 'regenerate' ? currentMap.id : `map_${Date.now()}`;
    const { map: nextMap, events: generatedEvents } = generateMapFromTemplate(
      {
        id: targetId,
        name: newMapName.trim() || `新地圖 ${project.maps.length + 1}`,
        type: newMapType,
        width: newWidth,
        height: newHeight,
        difficulty: newDifficulty,
        monsterCount: newMonsterCount,
        chestCount: newChestCount,
        selectedShopIds,
      },
      project.database,
    );
    onUpdateProject((prev) => ({
      ...prev,
      maps:
        modalMode === 'regenerate'
          ? prev.maps.map((m) => (m.id === currentMap.id ? nextMap : m))
          : [...prev.maps, nextMap],
      events:
        modalMode === 'regenerate'
          ? [
              ...prev.events.filter((e) => e.mapId !== currentMap.id),
              ...generatedEvents,
            ]
          : [...prev.events, ...generatedEvents],
    }));
    setCollapsedMapTypes((prev) => ({ ...prev, [newMapType]: false }));
    setSelectedMapId(targetId);
    setSelectedTile({
      x: Math.floor(nextMap.width / 2),
      y: Math.floor(nextMap.height / 2),
    });
    setShowCreateModal(false);
  };

  const confirmDeleteMap = () => {
    if (!pendingDeleteMap || project.maps.length <= 1) return;
    const targetId = pendingDeleteMap.id;
    const remainingMaps = project.maps.filter((m) => m.id !== targetId);
    const fallbackMap = remainingMaps[0];
    onUpdateProject((prev) => ({
      ...prev,
      maps: syncOutdoorWorldBorders(prev.maps.filter((m) => m.id !== targetId)),
      events: prev.events.filter((e) => e.mapId !== targetId),
      meta:
        prev.meta.startMapId === targetId && fallbackMap
          ? {
              ...prev.meta,
              startMapId: fallbackMap.id,
              startPosition: {
                x: Math.floor(fallbackMap.width / 2),
                y: Math.floor(fallbackMap.height / 2),
                facing: 'N',
              },
            }
          : prev.meta,
    }));
    if (selectedMapId === targetId && fallbackMap) {
      setSelectedMapId(fallbackMap.id);
      setSelectedTile({ x: 0, y: 0 });
    }
    setPendingDeleteMap(null);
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
        position: 'relative',
        display: 'grid',
        gridTemplateColumns: '220px 1fr 330px',
        gap: 12,
        height: '100%',
        minHeight: 0,
      }}
    >
      <DevComponentTag name="MapEventEditor.tsx" corner="bottom-left" />
      {/* 左側：地圖清單與筆刷 */}
      <div className="sidebar">
        <div className="panel-box">
          <div className="panel-title">
            <span>地圖列表</span>
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn"
                title="拖拉配置野外世界地圖"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() => setShowWorldMapModal(true)}
              >
                <Globe size={12} /> 世界
              </button>
              <button
                type="button"
                className="btn"
                title="檢視所有地圖傳送關聯圖"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() => setShowGraphModal(true)}
              >
                <GitFork size={12} /> 關聯圖
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={openCreateModal}
              >
                <Plus size={12} /> 新增
              </button>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {MAP_TYPE_OPTIONS.map((cat) => {
              const groupMaps = project.maps
                .filter((m) => m.type === cat.value)
                .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
              const isCollapsed = Boolean(collapsedMapTypes[cat.value]);
              return (
                <div
                  key={cat.value}
                  style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
                >
                  <button
                    type="button"
                    className="btn"
                    style={{
                      justifyContent: 'space-between',
                      padding: '4px 8px',
                      fontSize: 12,
                      color: '#d4af37',
                      background: '#131722',
                    }}
                    onClick={() =>
                      setCollapsedMapTypes((prev) => ({
                        ...prev,
                        [cat.value]: !prev[cat.value],
                      }))
                    }
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {isCollapsed ? (
                        <ChevronRight size={13} />
                      ) : (
                        <ChevronDown size={13} />
                      )}
                      {cat.label}
                    </span>
                    <span style={{ color: '#9aa3b2', fontSize: 11 }}>
                      {groupMaps.length}
                    </span>
                  </button>
                  {!isCollapsed && groupMaps.length > 0 && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 3,
                        marginLeft: 10,
                        paddingLeft: 8,
                        borderLeft: '1px solid #2d3548',
                      }}
                    >
                      {groupMaps.map((m) => (
                        <div
                          key={m.id}
                          style={{ display: 'flex', gap: 4, alignItems: 'center' }}
                        >
                          <button
                            type="button"
                            className={`btn ${m.id === currentMap.id ? 'btn-primary' : ''}`}
                            style={{
                              flex: 1,
                              justifyContent: 'space-between',
                              fontSize: 12,
                              minWidth: 0,
                            }}
                            onClick={() => {
                              setSelectedMapId(m.id);
                              setSelectedTile({ x: 0, y: 0 });
                            }}
                          >
                            <span
                              style={{
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {m.name}
                            </span>
                            <span style={{ fontSize: 11, opacity: 0.75 }}>
                              {m.width}×{m.height}
                            </span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            disabled={project.maps.length <= 1}
                            title={
                              project.maps.length <= 1
                                ? '專案至少須保留一張地圖'
                                : `刪除地圖「${m.name}」`
                            }
                            style={{ padding: '4px 6px', fontSize: 11 }}
                            onClick={() => setPendingDeleteMap(m)}
                          >
                            <Trash2 size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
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

          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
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
            <button
              type="button"
              className="btn"
              onClick={() => fillAllTilesFloor(brushFloor)}
            >
              一鍵舖滿（{FLOOR_LABELS[brushFloor]}）
            </button>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: '#cbd5e1',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={clearIconsAndEvents}
                onChange={(e) => setClearIconsAndEvents(e.target.checked)}
              />
              <span>清空原有的 2D 圖示及事件</span>
            </label>
          </div>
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
          <div style={{ display: 'flex', gap: 6 }}>
            {onReturnToQuest && (
              <button
                type="button"
                className="btn"
                onClick={onReturnToQuest}
                style={{ borderColor: '#d4af37', color: '#fde68a' }}
              >
                ← 返回任務：{returnQuestLabel ?? '任務編輯'}
              </button>
            )}
            <button
              type="button"
              className="btn"
              onClick={openRegenerateModal}
            >
              <RefreshCw size={13} /> 重新隨機生成
            </button>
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

        <div className="panel-box" style={{ position: 'relative' }}>
          <DevComponentTag name="EventBlockEditor.tsx" corner="bottom-right" />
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

      {showCreateModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="modal-card"
            style={{ width: 'min(480px, 92vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0, color: '#d4af37' }}>
              {modalMode === 'regenerate'
                ? `重新隨機生成地圖：${currentMap.name}`
                : '新增地圖（選擇樣板與隨機生成）'}
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
              <div>
                <div style={{ color: '#9aa3b2', marginBottom: 4 }}>地圖類型樣板</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {MAP_TYPE_OPTIONS.map((opt, idx) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`btn ${newMapType === opt.value ? 'btn-primary' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() =>
                        applyTemplateDefaults(opt.value, modalMode === 'regenerate')
                      }
                    >
                      ({idx + 1}) {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ color: '#9aa3b2' }}>地圖名稱</span>
                <input
                  type="text"
                  value={newMapName}
                  onChange={(e) => setNewMapName(e.target.value)}
                  style={{
                    background: '#0d0f14',
                    color: '#e6e2d8',
                    border: '1px solid #2d3548',
                    borderRadius: 4,
                    padding: '6px 8px',
                  }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#9aa3b2' }}>寬度（預設 16）</span>
                  <input
                    type="number"
                    min={4}
                    max={64}
                    value={newWidth}
                    onChange={(e) =>
                      setNewWidth(Math.min(64, Math.max(4, Number(e.target.value) || 16)))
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
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#9aa3b2' }}>高度（預設 16）</span>
                  <input
                    type="number"
                    min={4}
                    max={64}
                    value={newHeight}
                    onChange={(e) =>
                      setNewHeight(Math.min(64, Math.max(4, Number(e.target.value) || 16)))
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
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#9aa3b2' }}>地圖難度 (1~5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={newDifficulty}
                    onChange={(e) =>
                      setNewDifficulty(Math.min(5, Math.max(1, Number(e.target.value) || 1)))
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
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#9aa3b2' }}>生成怪物數量</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={newMonsterCount}
                    onChange={(e) =>
                      setNewMonsterCount(Math.min(30, Math.max(0, Number(e.target.value) || 0)))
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
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ color: '#9aa3b2' }}>寶箱數量</span>
                  <input
                    type="number"
                    min={0}
                    max={20}
                    value={newChestCount}
                    onChange={(e) =>
                      setNewChestCount(Math.min(20, Math.max(0, Number(e.target.value) || 0)))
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
              </div>
              <div style={{ fontSize: 11, color: '#64748b' }}>
                難度決定生成怪物強度與寶箱掉落稀有度（Lv.{newDifficulty} → 稀有度{' '}
                {Math.min(100, (newDifficulty - 1) * 20 + 15)}）。
              </div>

              {newMapType === 'town' && (
                <div
                  className="panel-box"
                  style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
                >
                  <div className="panel-title">
                    <span>城鎮設施（預設全選）</span>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '1px 6px', fontSize: 11 }}
                      onClick={() =>
                        setSelectedShopIds(
                          selectedShopIds.length === project.database.shops.length
                            ? []
                            : project.database.shops.map((s) => s.id),
                        )
                      }
                    >
                      {selectedShopIds.length === project.database.shops.length
                        ? '全不選'
                        : '全選'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                    {project.database.shops.map((shop) => {
                      const checked = selectedShopIds.includes(shop.id);
                      return (
                        <label
                          key={shop.id}
                          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedShopIds((prev) =>
                                e.target.checked
                                  ? [...prev, shop.id]
                                  : prev.filter((id) => id !== shop.id),
                              )
                            }
                          />
                          <span>{shop.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowCreateModal(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={confirmCreateMap}
                >
                  {modalMode === 'regenerate' ? '重新生成並覆寫' : '生成並建立地圖'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showGraphModal && (
        <MapGraphViewerModal
          project={project}
          currentMapId={currentMap.id}
          onSelectMap={(mapId) => {
            setSelectedMapId(mapId);
            setSelectedTile({ x: 0, y: 0 });
          }}
          onClose={() => setShowGraphModal(false)}
        />
      )}

      {showWorldMapModal && (
        <WorldMapEditorModal
          project={project}
          onUpdateProject={onUpdateProject}
          onSelectMap={(mapId) => {
            setSelectedMapId(mapId);
            setSelectedTile({ x: 0, y: 0 });
          }}
          onClose={() => setShowWorldMapModal(false)}
        />
      )}

      {pendingDeleteMap && (
        <div
          className="modal-backdrop"
          onClick={() => setPendingDeleteMap(null)}
        >
          <div
            className="modal-card"
            style={{ width: 'min(420px, 90vw)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0, color: '#f87171' }}>確認刪除地圖</h3>
            <p style={{ fontSize: 13, lineHeight: 1.6 }}>
              確定要刪除地圖「<strong>{pendingDeleteMap.name}</strong>」（
              {pendingDeleteMap.width}×{pendingDeleteMap.height}）嗎？此動作無法復原。
            </p>
            {(() => {
              const evtCount = project.events.filter(
                (e) => e.mapId === pendingDeleteMap.id,
              ).length;
              return (
                <div style={{ fontSize: 12, color: '#fbbf24', marginBottom: 12 }}>
                  {evtCount > 0 && (
                    <div>· 該地圖上的 {evtCount} 個事件將一併移除</div>
                  )}
                  {project.meta.startMapId === pendingDeleteMap.id && (
                    <div>· 此地圖目前為遊戲起始地圖，刪除後將自動改為其他地圖</div>
                  )}
                </div>
              );
            })()}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button
                type="button"
                className="btn"
                onClick={() => setPendingDeleteMap(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={confirmDeleteMap}
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
