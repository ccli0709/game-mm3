import type {
  EdgeType,
  Facing,
  MapData,
  PartyMember,
  Position,
} from '../../core/index.ts';

const FACING_ORDER: readonly Facing[] = ['N', 'E', 'S', 'W'];

const DELTA: Record<Facing, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

const OPPOSITE_EDGE: Record<Facing, Facing> = {
  N: 'S',
  E: 'W',
  S: 'N',
  W: 'E',
};

export function turnLeft(facing: Facing): Facing {
  const idx = FACING_ORDER.indexOf(facing);
  return FACING_ORDER[(idx + 3) % 4];
}

export function turnRight(facing: Facing): Facing {
  const idx = FACING_ORDER.indexOf(facing);
  return FACING_ORDER[(idx + 1) % 4];
}

export function getForwardDelta(facing: Facing): { dx: number; dy: number } {
  return DELTA[facing];
}

export function isEdgeBlocked(edge: EdgeType): boolean {
  return edge === 'wall' || edge === 'locked_door' || edge === 'secret_door';
}

export interface MoveResult {
  moved: boolean;
  position: Position;
  blockedReason?: string;
}

/** 嘗試往指定絕對方位移動一格（檢查邊界、雙向牆面、水域與地形技能） */
export function tryMoveInDirection(
  map: MapData,
  from: Position,
  moveDir: Facing,
  party: PartyMember[],
  options?: { walkOnWater?: boolean; etherealize?: boolean },
): MoveResult {
  const currentTile = map.tiles[from.y]?.[from.x];
  if (!currentTile) {
    return { moved: false, position: from, blockedReason: '座標無效' };
  }

  // 1. 檢查出發格的出邊（穿透術可穿過單面牆壁）
  const outEdge = currentTile.edges[moveDir];
  if (isEdgeBlocked(outEdge) && !options?.etherealize) {
    return {
      moved: false,
      position: from,
      blockedReason: outEdge === 'locked_door' ? '門被鎖住了！' : '前方被牆壁擋住了。',
    };
  }

  const { dx, dy } = DELTA[moveDir];
  const nx = from.x + dx;
  const ny = from.y + dy;

  // 2. 檢查地圖邊界
  if (nx < 0 || nx >= map.width || ny < 0 || ny >= map.height) {
    return { moved: false, position: from, blockedReason: '已抵達地圖邊界。' };
  }

  const targetTile = map.tiles[ny][nx];

  // 3. 檢查目標格的入邊
  const inEdge = targetTile.edges[OPPOSITE_EDGE[moveDir]];
  if (isEdgeBlocked(inEdge) && !options?.etherealize) {
    return {
      moved: false,
      position: from,
      blockedReason: inEdge === 'locked_door' ? '門被鎖住了！' : '前方被牆壁擋住了。',
    };
  }

  // 4. 水域地形檢查（需「水上飄」法術）
  if (targetTile.floorType === 'water' && !options?.walkOnWater) {
    return {
      moved: false,
      position: from,
      blockedReason: '前方為深水海域，需施放「水上飄」才可通行！',
    };
  }

  // 5. 檢查地形所需技能
  if (targetTile.requiredSkillId) {
    const hasSkill = party.some(
      (m) => m.status !== 'dead' && m.skillIds.includes(targetTile.requiredSkillId!),
    );
    if (!hasSkill) {
      return {
        moved: false,
        position: from,
        blockedReason: '隊伍缺乏通過此地形所需的技能！',
      };
    }
  }

  return { moved: true, position: { x: nx, y: ny } };
}

/** 更新已探索地格（包含當前格與正前方一格） */
export function computeExploredTiles(
  map: MapData,
  pos: Position,
  facing: Facing,
  existing: string[],
): string[] {
  const set = new Set(existing);
  set.add(`${pos.x},${pos.y}`);

  const currentTile = map.tiles[pos.y]?.[pos.x];
  if (currentTile && !isEdgeBlocked(currentTile.edges[facing])) {
    const { dx, dy } = DELTA[facing];
    const fx = pos.x + dx;
    const fy = pos.y + dy;
    if (fx >= 0 && fx < map.width && fy >= 0 && fy < map.height) {
      set.add(`${fx},${fy}`);
    }
  }
  return Array.from(set);
}

/** 判斷目前朝向是否面向目標座標（同格永遠回傳 true；遠距時目標須位於前方視野半平面內） */
export function isFacingTarget(
  from: { x: number; y: number; facing: Facing },
  target: { x: number; y: number },
): boolean {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  if (dx === 0 && dy === 0) return true;

  switch (from.facing) {
    case 'N':
      return dy < 0;
    case 'S':
      return dy > 0;
    case 'E':
      return dx > 0;
    case 'W':
      return dx < 0;
  }
}

export interface LineOfSightResult {
  clear: boolean;
  blockedBy?: 'wall' | 'forest' | 'mountain';
}

function isStepEdgeBlocked(
  map: MapData,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): boolean {
  const tileA = map.tiles[ay]?.[ax];
  const tileB = map.tiles[by]?.[bx];
  if (!tileA || !tileB) return true;
  let dir: Facing;
  if (bx > ax) dir = 'E';
  else if (bx < ax) dir = 'W';
  else if (by > ay) dir = 'S';
  else dir = 'N';
  return (
    isEdgeBlocked(tileA.edges[dir]) ||
    isEdgeBlocked(tileB.edges[OPPOSITE_EDGE[dir]])
  );
}

function isTerrainSightBlocked(map: MapData, x: number, y: number): 'forest' | 'mountain' | null {
  const floor = map.tiles[y]?.[x]?.floorType;
  if (floor === 'forest' || floor === 'mountain') return floor;
  return null;
}

/** 檢查兩點之間直線路徑是否被牆壁、森林或山脈阻擋攻擊 */
export function hasLineOfSight(
  map: MapData,
  from: Position,
  target: Position,
): LineOfSightResult {
  if (from.x === target.x && from.y === target.y) {
    return { clear: true };
  }

  let cx = from.x;
  let cy = from.y;
  const dx = Math.abs(target.x - from.x);
  const dy = Math.abs(target.y - from.y);
  const sx = from.x < target.x ? 1 : -1;
  const sy = from.y < target.y ? 1 : -1;
  let err = dx - dy;

  while (cx !== target.x || cy !== target.y) {
    const e2 = 2 * err;
    const stepX = e2 > -dy;
    const stepY = e2 < dx;
    const nx = stepX ? cx + sx : cx;
    const ny = stepY ? cy + sy : cy;

    if (stepX && stepY) {
      // 斜向步進：只要其中一條正交 L 路徑完全暢通即視為可視，否則回傳阻擋原因
      const blockXEdge = isStepEdgeBlocked(map, cx, cy, nx, cy);
      const blockXNextEdge = isStepEdgeBlocked(map, nx, cy, nx, ny);
      const blockXTerrain = isTerrainSightBlocked(map, nx, cy);
      const pathXBlocked = blockXEdge || blockXNextEdge || Boolean(blockXTerrain);

      const blockYEdge = isStepEdgeBlocked(map, cx, cy, cx, ny);
      const blockYNextEdge = isStepEdgeBlocked(map, cx, ny, nx, ny);
      const blockYTerrain = isTerrainSightBlocked(map, cx, ny);
      const pathYBlocked = blockYEdge || blockYNextEdge || Boolean(blockYTerrain);

      if (pathXBlocked && pathYBlocked) {
        return {
          clear: false,
          blockedBy: blockXTerrain ?? blockYTerrain ?? 'wall',
        };
      }
    } else if (isStepEdgeBlocked(map, cx, cy, nx, ny)) {
      return { clear: false, blockedBy: 'wall' };
    }

    cx = nx;
    cy = ny;

    if (cx !== target.x || cy !== target.y) {
      const terrainBlock = isTerrainSightBlocked(map, cx, cy);
      if (terrainBlock) {
        return { clear: false, blockedBy: terrainBlock };
      }
    }

    if (stepX) err -= dy;
    if (stepY) err += dx;
  }

  return { clear: true };
}

/** 同步所有野外地圖的四向邊界：相鄰有野外地圖則無邊界（none），無相鄰則預設為山壁（wall + wall_mountain） */
export function syncOutdoorWorldBorders(maps: MapData[]): MapData[] {
  const byCoord = new Map<string, MapData>();
  for (const m of maps) {
    if (m.type === 'outdoor' && m.worldCoord) {
      byCoord.set(`${m.worldCoord.gx},${m.worldCoord.gy}`, m);
    }
  }

  return maps.map((m) => {
    if (m.type !== 'outdoor') return m;
    const gx = m.worldCoord?.gx;
    const gy = m.worldCoord?.gy;
    const hasN = gx !== undefined && gy !== undefined && byCoord.has(`${gx},${gy - 1}`);
    const hasE = gx !== undefined && gy !== undefined && byCoord.has(`${gx + 1},${gy}`);
    const hasS = gx !== undefined && gy !== undefined && byCoord.has(`${gx},${gy + 1}`);
    const hasW = gx !== undefined && gy !== undefined && byCoord.has(`${gx - 1},${gy}`);

    const tiles = m.tiles.map((row, y) =>
      row.map((tile, x) => {
        const isN = y === 0;
        const isS = y === m.height - 1;
        const isW = x === 0;
        const isE = x === m.width - 1;
        if (!isN && !isS && !isW && !isE) return tile;

        const nextEdges = { ...tile.edges };
        let wallTex = tile.wallTextureId;
        if (isN) {
          nextEdges.N = hasN ? 'none' : 'wall';
          if (!hasN) wallTex = 'wall_mountain';
        }
        if (isS) {
          nextEdges.S = hasS ? 'none' : 'wall';
          if (!hasS) wallTex = 'wall_mountain';
        }
        if (isW) {
          nextEdges.W = hasW ? 'none' : 'wall';
          if (!hasW) wallTex = 'wall_mountain';
        }
        if (isE) {
          nextEdges.E = hasE ? 'none' : 'wall';
          if (!hasE) wallTex = 'wall_mountain';
        }

        return { ...tile, edges: nextEdges, wallTextureId: wallTex };
      }),
    );

    return { ...m, tiles };
  });
}

function scaleEdgeCoord(coord: number, fromSize: number, toSize: number): number {
  if (fromSize <= 1 || toSize <= 1) return 0;
  return Math.min(
    toSize - 1,
    Math.max(0, Math.round((coord / (fromSize - 1)) * (toSize - 1))),
  );
}

export interface SeamlessOutdoorResult {
  transitioned: boolean;
  targetMap?: MapData;
  position?: Position;
  blockedReason?: string;
}

/** 野外地圖跨圖無縫傳送判定：無需提示直接傳送至相鄰野外地圖的對應邊界座標 */
export function trySeamlessOutdoorTransition(
  maps: MapData[],
  currentMap: MapData,
  from: Position,
  moveDir: Facing,
  party: PartyMember[],
  options?: { walkOnWater?: boolean; etherealize?: boolean },
): SeamlessOutdoorResult {
  if (currentMap.type !== 'outdoor' || !currentMap.worldCoord) {
    return { transitioned: false };
  }

  const { dx, dy } = DELTA[moveDir];
  const nx = from.x + dx;
  const ny = from.y + dy;
  if (nx >= 0 && ny >= 0 && nx < currentMap.width && ny < currentMap.height) {
    return { transitioned: false };
  }

  const currentTile = currentMap.tiles[from.y]?.[from.x];
  if (!currentTile) return { transitioned: false };
  const outEdge = currentTile.edges[moveDir];
  if (isEdgeBlocked(outEdge) && !options?.etherealize) {
    return { transitioned: false };
  }

  const targetGx = currentMap.worldCoord.gx + dx;
  const targetGy = currentMap.worldCoord.gy + dy;
  const targetMap = maps.find(
    (m) =>
      m.type === 'outdoor' &&
      m.worldCoord?.gx === targetGx &&
      m.worldCoord?.gy === targetGy,
  );
  if (!targetMap) return { transitioned: false };

  let tx = 0;
  let ty = 0;
  if (moveDir === 'N') {
    tx = scaleEdgeCoord(from.x, currentMap.width, targetMap.width);
    ty = targetMap.height - 1;
  } else if (moveDir === 'S') {
    tx = scaleEdgeCoord(from.x, currentMap.width, targetMap.width);
    ty = 0;
  } else if (moveDir === 'W') {
    tx = targetMap.width - 1;
    ty = scaleEdgeCoord(from.y, currentMap.height, targetMap.height);
  } else {
    tx = 0;
    ty = scaleEdgeCoord(from.y, currentMap.height, targetMap.height);
  }

  const targetTile = targetMap.tiles[ty]?.[tx];
  if (!targetTile) return { transitioned: false };

  const inEdge = targetTile.edges[OPPOSITE_EDGE[moveDir]];
  if (isEdgeBlocked(inEdge) && !options?.etherealize) {
    return { transitioned: false, blockedReason: '相鄰地圖邊界被山壁擋住了。' };
  }

  if (targetTile.floorType === 'water' && !options?.walkOnWater) {
    return {
      transitioned: false,
      blockedReason: '相鄰地圖邊界為深水海域，需施放「水上飄」才可通行！',
    };
  }

  if (targetTile.requiredSkillId) {
    const hasSkill = party.some(
      (m) => m.status !== 'dead' && m.skillIds.includes(targetTile.requiredSkillId!),
    );
    if (!hasSkill) {
      return {
        transitioned: false,
        blockedReason: '隊伍缺乏通過相鄰地圖邊界所需的技能！',
      };
    }
  }

  return { transitioned: true, targetMap, position: { x: tx, y: ty } };
}

export interface BashResult {
  success: boolean;
  openedEdge?: { x: number; y: number; edge: Facing };
  damageToParty: number;
  message: string;
}

/** 撞擊破門檢定（依隊伍存活成員最高力量判定是否能撞開上鎖鐵門） */
export function tryBashDoor(
  map: MapData,
  pos: { x: number; y: number; facing: Facing },
  party: PartyMember[],
): BashResult {
  const tile = map.tiles[pos.y]?.[pos.x];
  if (!tile) {
    return { success: false, damageToParty: 0, message: '座標無效。' };
  }
  const edge = tile.edges[pos.facing];
  if (edge === 'none' || edge === 'door') {
    return { success: false, damageToParty: 0, message: '前方沒有上鎖的門可以撞擊。' };
  }
  if (edge === 'wall' || edge === 'secret_door') {
    return {
      success: false,
      damageToParty: 2,
      message: '你猛力撞向堅硬的牆壁，震傷了隊伍！',
    };
  }

  const maxMight = party
    .filter((m) => m.hp.current > 0)
    .reduce((max, m) => Math.max(max, m.stats.might), 0);

  if (maxMight >= 14) {
    return {
      success: true,
      openedEdge: { x: pos.x, y: pos.y, edge: pos.facing },
      damageToParty: 0,
      message: `隊伍以過人的力量（力量 ${maxMight}）猛力撞開了上鎖鐵門！`,
    };
  }

  return {
    success: false,
    damageToParty: 4,
    message: `力量不足（最高 ${maxMight}，需 14 以上），撞門失敗並受了傷！`,
  };
}
