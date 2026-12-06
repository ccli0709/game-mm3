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

/** 嘗試往指定絕對方位移動一格（檢查邊界、雙向牆面與地形技能） */
export function tryMoveInDirection(
  map: MapData,
  from: Position,
  moveDir: Facing,
  party: PartyMember[],
): MoveResult {
  const currentTile = map.tiles[from.y]?.[from.x];
  if (!currentTile) {
    return { moved: false, position: from, blockedReason: '座標無效' };
  }

  // 1. 檢查出發格的出邊
  const outEdge = currentTile.edges[moveDir];
  if (isEdgeBlocked(outEdge)) {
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
  if (isEdgeBlocked(inEdge)) {
    return {
      moved: false,
      position: from,
      blockedReason: inEdge === 'locked_door' ? '門被鎖住了！' : '前方被牆壁擋住了。',
    };
  }

  // 4. 檢查地形所需技能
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
