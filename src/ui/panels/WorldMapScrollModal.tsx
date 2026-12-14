import { useState } from 'react';
import { Compass, MapPin, ScrollText, X } from 'lucide-react';
import type { EventData, Facing, MapData, ProjectData, SaveState } from '../../core/index.ts';
import { computeQuestProgress } from '../../engine/index.ts';
import { DevComponentTag } from '../DevComponentTag.tsx';

interface WorldMapScrollModalProps {
  project: ProjectData;
  save: SaveState;
  currentMap: MapData;
  onClose: () => void;
}

const FACING_ROTATION: Record<Facing, number> = {
  N: 0,
  E: 90,
  S: 180,
  W: 270,
};

const PARCHMENT_FLOOR_COLORS: Record<MapData['tiles'][number][number]['floorType'], string> = {
  grass: '#9cb874',
  stone: '#c7b898',
  desert: '#d9be7b',
  water: '#6e9ec2',
  lava: '#c25e46',
  forest: '#5f8752',
  mountain: '#8a7660',
  pit: '#7d685c',
  spinner: '#8c74a3',
  teleporter: '#5ea1a8',
};

const COL_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function isOneTimeChestEvent(evt: EventData): boolean {
  if (evt.repeatable) return false;
  const givesItem = evt.actions.some(
    (a) => a.type === 'give_random_items' || a.type === 'give_item',
  );
  const hasLandmarkOrNpc = evt.actions.some(
    (a) =>
      a.type === 'open_shop' ||
      a.type === 'teleport' ||
      a.type === 'prompt_password' ||
      a.type === 'show_dialog',
  );
  return givesItem && !hasLandmarkOrNpc;
}

function getEventMarker(evt: EventData): { symbol: string; kind: string } {
  if (evt.actions.some((a) => a.type === 'open_shop')) {
    return { symbol: '舍', kind: '設施' };
  }
  if (evt.actions.some((a) => a.type === 'teleport' || a.type === 'prompt_password')) {
    return { symbol: '門', kind: '傳送' };
  }
  return { symbol: '人', kind: '人物' };
}

export function WorldMapScrollModal({
  project,
  save,
  currentMap,
  onClose,
}: WorldMapScrollModalProps) {
  const [activeTab, setActiveTab] = useState<'current' | 'world'>('current');
  const [closing, setClosing] = useState(false);
  const [flipKey, setFlipKey] = useState(0);

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, 210);
  };

  const switchTab = (next: 'current' | 'world') => {
    if (next === activeTab) return;
    setActiveTab(next);
    setFlipKey((k) => k + 1);
  };

  const exploredSet = new Set(save.exploredTiles[currentMap.id] ?? []);
  const cellSize = Math.min(
    24,
    Math.max(13, Math.floor(320 / Math.max(currentMap.width, currentMap.height))),
  );

  // 當前地圖：僅保留走過的地方之地標與人物（不顯示怪物與一次性寶箱）
  const visibleMapEvents = project.events.filter((evt) => {
    if (evt.mapId !== currentMap.id) return false;
    if (isOneTimeChestEvent(evt)) return false;
    const isLandmarkOrNpc =
      Boolean(evt.spriteAssetId) ||
      evt.actions.some(
        (a) =>
          a.type === 'open_shop' ||
          a.type === 'teleport' ||
          a.type === 'prompt_password' ||
          a.type === 'show_dialog',
      );
    if (!isLandmarkOrNpc) return false;
    return exploredSet.has(`${evt.x},${evt.y}`) || (evt.x === save.position.x && evt.y === save.position.y);
  });

  // 世界地圖資料
  const outdoorMaps = project.maps.filter((m) => m.type === 'outdoor');
  const placedOutdoor = outdoorMaps.filter((m) => Boolean(m.worldCoord));
  const maxGx = Math.max(2, ...placedOutdoor.map((m) => m.worldCoord?.gx ?? 0));
  const maxGy = Math.max(2, ...placedOutdoor.map((m) => m.worldCoord?.gy ?? 0));
  const worldCols = Math.min(6, maxGx + 1);
  const worldRows = Math.min(6, maxGy + 1);

  // 若目前在城鎮或地下城，找出連結至此地圖的野外入口以標示所在大區域
  const linkedOutdoorId =
    currentMap.type === 'outdoor'
      ? currentMap.id
      : project.events.find(
          (e) =>
            outdoorMaps.some((om) => om.id === e.mapId) &&
            e.actions.some(
              (a) =>
                (a.type === 'teleport' && a.mapId === currentMap.id) ||
                (a.type === 'prompt_password' &&
                  a.onSuccessTeleport?.mapId === currentMap.id),
            ),
        )?.mapId;

  const questProgress = computeQuestProgress(project.quests, save);
  const activeQuests = questProgress.filter((q) => q.isUnlocked && !q.isCompleted);
  const mapNameById = new Map(project.maps.map((m) => [m.id, m.name]));
  const questTargetsOnCurrent = new Map<string, string[]>();
  for (const q of activeQuests) {
    if (q.currentStage?.mapId === currentMap.id && q.currentStage.targetPos) {
      const key = `${q.currentStage.targetPos.x},${q.currentStage.targetPos.y}`;
      const list = questTargetsOnCurrent.get(key) ?? [];
      list.push(`★ ${q.quest.title}：${q.currentStageText}`);
      questTargetsOnCurrent.set(key, list);
    }
  }

  // 重要地標摘要（城鎮、地下城與目前地圖已知設施）
  const importantMaps = project.maps.filter(
    (m) => m.type === 'town' || m.type === 'dungeon' || (m.type === 'outdoor' && m.worldCoord),
  );

  return (
    <div className="scroll-overlay" onClick={handleClose}>
      <div
        className={`scroll-shell ${closing ? 'closing' : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="scroll-roller" />

        <div className="scroll-parchment">
          <DevComponentTag name="WorldMapScrollModal.tsx" corner="bottom-left" />
          {/* 頂部標題與分頁切換 */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              borderBottom: '1px solid #9f7940',
              paddingBottom: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ScrollText size={16} />
              <strong style={{ fontSize: 15 }}>冒險地圖捲軸</strong>
              <span style={{ fontSize: 12, color: '#6b4a26' }}>
                {currentMap.name} ({save.position.x}, {save.position.y})
              </span>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => switchTab('current')}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 4,
                  cursor: 'pointer',
                  border: '1px solid #8a6430',
                  background: activeTab === 'current' ? '#6b421c' : '#e8d4a2',
                  color: activeTab === 'current' ? '#fef3c7' : '#3b2814',
                }}
              >
                當前詳細地圖
              </button>
              <button
                type="button"
                onClick={() => switchTab('world')}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 4,
                  cursor: 'pointer',
                  border: '1px solid #8a6430',
                  background: activeTab === 'world' ? '#6b421c' : '#e8d4a2',
                  color: activeTab === 'world' ? '#fef3c7' : '#3b2814',
                }}
              >
                世界地圖與情報
              </button>
              <button
                type="button"
                title="收起捲軸"
                onClick={handleClose}
                style={{
                  padding: '4px 8px',
                  fontSize: 12,
                  borderRadius: 4,
                  cursor: 'pointer',
                  border: '1px solid #8a6430',
                  background: '#cfa968',
                  color: '#3b2814',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                }}
              >
                <X size={13} /> 收起
              </button>
            </div>
          </div>

          {/* 捲軸分頁內容（切換時觸發翻頁動畫） */}
          <div
            key={`${activeTab}-${flipKey}`}
            className={`scroll-page-body ${flipKey > 0 ? 'flipping' : ''}`}
          >
            {activeTab === 'current' ? (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr',
                  gap: 14,
                  alignItems: 'start',
                }}
              >
                {/* 左側：當前地圖已探索網格（含地標、人物與目前位置） */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${currentMap.width}, ${cellSize}px)`,
                    border: '2px solid #7c5828',
                    background: '#cbb484',
                    padding: 4,
                    borderRadius: 4,
                  }}
                >
                  {currentMap.tiles.map((row, y) =>
                    row.map((tile, x) => {
                      const isPlayer =
                        save.position.x === x && save.position.y === y;
                      const isExplored = exploredSet.has(`${x},${y}`);
                      const cellEvents = visibleMapEvents.filter(
                        (e) => e.x === x && e.y === y,
                      );
                      const marker = cellEvents[0]
                        ? getEventMarker(cellEvents[0])
                        : null;
                      const questTargetTitles = questTargetsOnCurrent.get(`${x},${y}`);

                      const bg = isExplored
                        ? PARCHMENT_FLOOR_COLORS[tile.floorType]
                        : '#cbb484';

                      const borderStyle = (edge: string) =>
                        isExplored && edge !== 'none'
                          ? `2px solid ${edge === 'door' || edge === 'locked_door' ? '#b45309' : '#3f2a14'}`
                          : '1px solid rgba(115, 84, 42, 0.14)';

                      return (
                        <div
                          key={`${x}-${y}`}
                          title={
                            isPlayer
                              ? `目前位置 (${x}, ${y})`
                              : questTargetTitles
                                ? questTargetTitles.join('\n')
                                : cellEvents.length > 0
                                  ? cellEvents.map((e) => e.name).join('、')
                                  : isExplored
                                    ? `(${x}, ${y})`
                                    : '未探索'
                          }
                          style={{
                            width: cellSize,
                            height: cellSize,
                            background: bg,
                            borderTop: borderStyle(tile.edges.N),
                            borderRight: borderStyle(tile.edges.E),
                            borderBottom: borderStyle(tile.edges.S),
                            borderLeft: borderStyle(tile.edges.W),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: Math.max(9, cellSize - 6),
                            fontWeight: 700,
                            position: 'relative',
                          }}
                        >
                          {isPlayer ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: cellSize - 4,
                                height: cellSize - 4,
                                borderRadius: '50%',
                                background: '#b91c1c',
                                color: '#fef3c7',
                                fontSize: Math.max(10, cellSize - 6),
                                transform: `rotate(${FACING_ROTATION[save.position.facing]}deg)`,
                                lineHeight: 1,
                              }}
                            >
                              ▲
                            </span>
                          ) : questTargetTitles ? (
                            <span
                              style={{
                                color: '#b45309',
                                textShadow: '0 0 3px #fef08a',
                                fontSize: Math.max(11, cellSize - 4),
                                lineHeight: 1,
                              }}
                            >
                              ★
                            </span>
                          ) : marker ? (
                            <span
                              style={{
                                color:
                                  marker.kind === '傳送'
                                    ? '#1d4ed8'
                                    : marker.kind === '設施'
                                      ? '#92400e'
                                      : '#4c1d95',
                                fontSize: Math.max(9, cellSize - 7),
                              }}
                            >
                              {marker.symbol}
                            </span>
                          ) : null}
                        </div>
                      );
                    }),
                  )}
                </div>

                {/* 右側：圖例與已發現地標／人物清單 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
                  <div
                    style={{
                      background: 'rgba(138, 100, 48, 0.14)',
                      border: '1px solid #a67f45',
                      borderRadius: 6,
                      padding: 8,
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>圖例</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 11 }}>
                      <span>
                        <strong style={{ color: '#b91c1c' }}>▲</strong> 目前位置
                      </span>
                      <span>
                        <strong style={{ color: '#92400e' }}>舍</strong> 城鎮設施
                      </span>
                      <span>
                        <strong style={{ color: '#1d4ed8' }}>門</strong> 傳送／出入口
                      </span>
                      <span>
                        <strong style={{ color: '#4c1d95' }}>人</strong> 人物／NPC
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'rgba(138, 100, 48, 0.14)',
                      border: '1px solid #a67f45',
                      borderRadius: 6,
                      padding: 8,
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>
                      已探索地標與人物（{visibleMapEvents.length}）
                    </div>
                    {visibleMapEvents.length === 0 ? (
                      <div style={{ fontSize: 11, color: '#6b4a26' }}>
                        目前探索區域尚未發現地標或人物。
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        {visibleMapEvents.map((evt) => {
                          const marker = getEventMarker(evt);
                          return (
                            <div
                              key={evt.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: 11,
                                borderBottom: '1px dashed rgba(138, 100, 48, 0.35)',
                                paddingBottom: 2,
                              }}
                            >
                              <span>
                                [{marker.kind}] <strong>{evt.name}</strong>
                              </span>
                              <span style={{ color: '#6b4a26' }}>
                                ({evt.x}, {evt.y})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 14,
                  alignItems: 'start',
                }}
              >
                {/* 左側：世界區域配置與目前位置 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 700,
                      background: 'rgba(185, 28, 28, 0.12)',
                      border: '1px solid #b91c1c',
                      borderRadius: 6,
                      padding: '6px 10px',
                      color: '#7f1d1d',
                    }}
                  >
                    <MapPin size={14} />
                    <span>
                      目前位置：{currentMap.name}（{save.position.x}, {save.position.y}）
                    </span>
                  </div>

                  {placedOutdoor.length === 0 ? (
                    <div
                      style={{
                        background: 'rgba(138, 100, 48, 0.14)',
                        border: '1px solid #a67f45',
                        borderRadius: 6,
                        padding: 12,
                        fontSize: 12,
                      }}
                    >
                      目前世界網格尚未配置野外連結區域（可於後台「世界」編輯器拖曳配置）。
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: `repeat(${worldCols}, minmax(72px, 1fr))`,
                        gap: 6,
                        background: 'rgba(95, 146, 181, 0.25)',
                        border: '2px solid #7c5828',
                        borderRadius: 6,
                        padding: 8,
                      }}
                    >
                      {Array.from({ length: worldRows }, (_, gy) =>
                        Array.from({ length: worldCols }, (_, gx) => {
                          const cellMap = placedOutdoor.find(
                            (m) =>
                              m.worldCoord?.gx === gx && m.worldCoord?.gy === gy,
                          );
                          const isHere =
                            cellMap && cellMap.id === linkedOutdoorId;
                          return (
                            <div
                              key={`${gx}-${gy}`}
                              style={{
                                minHeight: 54,
                                borderRadius: 4,
                                padding: 6,
                                background: cellMap
                                  ? isHere
                                    ? '#fde68a'
                                    : '#d8c28e'
                                  : 'rgba(95, 146, 181, 0.3)',
                                border: isHere
                                  ? '2px solid #b91c1c'
                                  : '1px solid #8a6430',
                                fontSize: 11,
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'space-between',
                              }}
                            >
                              <span style={{ fontSize: 10, color: '#6b4a26' }}>
                                {COL_LETTERS[gx]}
                                {gy + 1}
                              </span>
                              {cellMap ? (
                                <strong style={{ fontSize: 11 }}>
                                  {cellMap.name}
                                  {isHere ? ' ★' : ''}
                                </strong>
                              ) : (
                                <span style={{ fontSize: 10, color: '#3b6582' }}>
                                  海域
                                </span>
                              )}
                            </div>
                          );
                        }),
                      )}
                    </div>
                  )}
                </div>

                {/* 右側：重要地標 Info 與已接取任務 Info */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
                  <div
                    style={{
                      background: 'rgba(138, 100, 48, 0.14)',
                      border: '1px solid #a67f45',
                      borderRadius: 6,
                      padding: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        fontWeight: 700,
                        marginBottom: 4,
                      }}
                    >
                      <Compass size={13} /> 重要地標情報（{importantMaps.length}）
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {importantMaps.map((m) => {
                        const typeLabel =
                          m.type === 'town'
                            ? '城鎮'
                            : m.type === 'dungeon'
                              ? '地下城'
                              : '野外';
                        const isHere = m.id === currentMap.id;
                        return (
                          <div
                            key={m.id}
                            style={{
                              fontSize: 11,
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontWeight: isHere ? 700 : 400,
                              color: isHere ? '#991b1b' : '#362210',
                            }}
                          >
                            <span>
                              [{typeLabel}] {m.name}
                              {isHere ? '（目前所在）' : ''}
                            </span>
                            {m.worldCoord && (
                              <span style={{ color: '#6b4a26' }}>
                                {COL_LETTERS[m.worldCoord.gx]}
                                {m.worldCoord.gy + 1}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      background: 'rgba(138, 100, 48, 0.14)',
                      border: '1px solid #a67f45',
                      borderRadius: 6,
                      padding: 8,
                    }}
                  >
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>
                      已接取任務情報（{activeQuests.length}）
                    </div>
                    {activeQuests.length === 0 ? (
                      <div style={{ fontSize: 11, color: '#6b4a26' }}>
                        目前沒有進行中的任務。
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {activeQuests.map((q) => (
                          <div
                            key={q.quest.id}
                            style={{
                              fontSize: 11,
                              borderBottom: '1px dashed rgba(138, 100, 48, 0.35)',
                              paddingBottom: 4,
                            }}
                          >
                            <div style={{ fontWeight: 700 }}>
                              {q.quest.parentQuestId ? '↳ ' : ''}
                              {q.quest.title}
                            </div>
                            {q.currentStageText && (
                              <div style={{ color: '#5c3c1b' }}>
                                目標：{q.currentStageText}
                              </div>
                            )}
                            {q.currentStage?.mapId && q.currentStage.targetPos && (
                              <div style={{ color: '#92400e', fontSize: 10 }}>
                                ★ 地點：{mapNameById.get(q.currentStage.mapId) ?? q.currentStage.mapId} (
                                {q.currentStage.targetPos.x}, {q.currentStage.targetPos.y})
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="scroll-roller" />
      </div>
    </div>
  );
}
