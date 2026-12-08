import type {
  Database,
  EdgeType,
  EventData,
  Facing,
  FloorType,
  MapData,
  MonsterDef,
  MonsterSpawn,
  ShopDef,
  TileData,
} from '../../core/index.ts';

type MapType = MapData['type'];

export interface MapTemplateOptions {
  id: string;
  name: string;
  type: MapType;
  width: number;
  height: number;
  difficulty: number; // 1 ~ 5
  monsterCount: number;
  chestCount: number;
  selectedShopIds: string[];
}

const SHOP_BUILDING_SPRITES: Partial<Record<ShopDef['type'], string>> = {
  blacksmith: 'building_blacksmith',
  temple: 'building_temple',
  training: 'building_training',
  guild: 'building_guild',
  trainer: 'building_trainer',
  tavern: 'building_tavern',
  bank: 'building_bank',
  inn: 'building_inn',
};

function makeTile(
  floorType: FloorType,
  wallTextureId: string,
  edges: TileData['edges'],
): TileData {
  const floorTextureId =
    floorType === 'grass' || floorType === 'forest'
      ? 'floor_grass'
      : floorType === 'water'
        ? 'floor_water'
        : 'floor_stone';
  return {
    floorType,
    floorTextureId,
    wallTextureId,
    edges,
  };
}

function pickMonstersByDifficulty(
  monsters: MonsterDef[],
  difficulty: number,
): string[] {
  if (monsters.length === 0) return [];
  const sorted = [...monsters].sort(
    (a, b) =>
      a.maxHp +
      a.meleeDamage * 3 +
      a.armorClass * 2 -
      (b.maxHp + b.meleeDamage * 3 + b.armorClass * 2),
  );
  const ratio = Math.min(1, Math.max(0, (difficulty - 1) / 4));
  const centerIdx = Math.round(ratio * (sorted.length - 1));
  const minIdx = Math.max(0, centerIdx - 1);
  const maxIdx = Math.min(sorted.length - 1, centerIdx + 1);
  const pool = sorted.slice(minIdx, maxIdx + 1);
  const count = difficulty >= 4 ? 2 : 1;
  return Array.from(
    { length: count },
    () => pool[Math.floor(Math.random() * pool.length)].id,
  );
}

/** 依選擇樣板（野外/城鎮/地下城）與隨機生成參數建立地圖與事件 */
export function generateMapFromTemplate(
  opts: MapTemplateOptions,
  db: Database,
): { map: MapData; events: EventData[] } {
  const width = Math.min(64, Math.max(4, opts.width));
  const height = Math.min(64, Math.max(4, opts.height));
  const difficulty = Math.min(5, Math.max(1, opts.difficulty));
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  const wallTex =
    opts.type === 'town'
      ? 'wall_town'
      : opts.type === 'outdoor'
        ? 'wall_mountain'
        : 'wall_stone';

  const tiles: TileData[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const isBorderN = y === 0;
      const isBorderS = y === height - 1;
      const isBorderW = x === 0;
      const isBorderE = x === width - 1;

      if (opts.type === 'outdoor') {
        const isRoad = x === centerX || y === centerY;
        let floor: FloorType = 'grass';
        if (isRoad) {
          floor = 'stone';
        } else {
          const r = Math.random();
          if (r < 0.14) floor = 'forest';
          else if (r < 0.2) floor = 'water';
          else if (r < 0.24) floor = 'mountain';
        }
        return makeTile(floor, wallTex, {
          N: isBorderN ? 'wall' : 'none',
          S: isBorderS ? 'wall' : 'none',
          W: isBorderW ? 'wall' : 'none',
          E: isBorderE ? 'wall' : 'none',
        });
      }

      if (opts.type === 'town') {
        const isRoad = x === centerX || y === centerY || (Math.abs(x - centerX) <= 1 && Math.abs(y - centerY) <= 1);
        const floor: FloorType = isRoad ? 'stone' : 'grass';
        return makeTile(floor, wallTex, {
          N: isBorderN ? 'wall' : 'none',
          S: isBorderS ? (x === centerX ? 'door' : 'wall') : 'none',
          W: isBorderW ? 'wall' : 'none',
          E: isBorderE ? 'wall' : 'none',
        });
      }

      // dungeon: 預設四面封閉石牆，後續由迷宮演算法開鑿通道
      return makeTile('stone', wallTex, {
        N: 'wall',
        S: 'wall',
        W: 'wall',
        E: 'wall',
      });
    }),
  );

  // 地下城樣板：使用隨機深度優先搜尋（DFS）以牆壁建立全連通迷宮
  if (opts.type === 'dungeon') {
    carveDungeonMaze(tiles, width, height, centerX, centerY);
  }

  // 收集可通行且非中心點的候選座標
  const walkableCandidates: Array<{ x: number; y: number }> = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (x === centerX && y === centerY) continue;
      const f = tiles[y][x].floorType;
      if (f === 'grass' || f === 'stone' || f === 'forest') {
        walkableCandidates.push({ x, y });
      }
    }
  }
  // 洗牌候選座標
  for (let i = walkableCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [walkableCandidates[i], walkableCandidates[j]] = [
      walkableCandidates[j],
      walkableCandidates[i],
    ];
  }

  let cursor = 0;
  const takeCoord = (): { x: number; y: number } | null => {
    if (cursor >= walkableCandidates.length) return null;
    return walkableCandidates[cursor++];
  };

  const events: EventData[] = [];
  const roomTiles = new Set<string>();

  // 城鎮設施自動配置：一律放入 1×1 或 2×2 獨立房間內，並開一扇木門面向街道
  if (opts.type === 'town' && opts.selectedShopIds.length > 0) {
    const reserved = new Set<string>();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (
          x === centerX ||
          y === centerY ||
          (Math.abs(x - centerX) <= 1 && Math.abs(y - centerY) <= 1)
        ) {
          reserved.add(`${x},${y}`);
        }
      }
    }

    for (const shopId of opts.selectedShopIds) {
      const shop = db.shops.find((s) => s.id === shopId);
      if (!shop) continue;
      const placed = placeTownFacilityRoom(
        tiles,
        width,
        height,
        centerX,
        centerY,
        reserved,
        roomTiles,
      );
      const pos = placed ?? takeCoord();
      if (!pos) break;
      events.push({
        id: `evt_${opts.id}_shop_${shop.id}`,
        name: shop.name,
        mapId: opts.id,
        x: pos.x,
        y: pos.y,
        spriteAssetId: SHOP_BUILDING_SPRITES[shop.type],
        trigger: 'on_interact',
        repeatable: true,
        conditionMode: 'all',
        conditions: [],
        actions: [{ type: 'open_shop', shopId: shop.id }],
      });
    }
  }

  // 寶箱事件（掉寶稀有度依地圖難度 1~5 決定，避開城鎮房間）
  const takeOutdoorOrHallCoord = (): { x: number; y: number } | null => {
    while (cursor < walkableCandidates.length) {
      const c = walkableCandidates[cursor++];
      if (!roomTiles.has(`${c.x},${c.y}`)) return c;
    }
    return null;
  };

  const rarity = Math.min(100, (difficulty - 1) * 20 + 15);
  for (let i = 0; i < opts.chestCount; i++) {
    const pos = takeOutdoorOrHallCoord();
    if (!pos) break;
    events.push({
      id: `evt_${opts.id}_chest_${i + 1}`,
      name: `寶箱 #${i + 1}`,
      mapId: opts.id,
      x: pos.x,
      y: pos.y,
      trigger: 'on_interact',
      repeatable: false,
      conditionMode: 'all',
      conditions: [],
      actions: [
        {
          type: 'give_random_items',
          minCount: 1,
          maxCount: Math.min(5, 2 + Math.floor(difficulty / 2)),
          rarity,
        },
      ],
    });
  }

  // 怪物生成點（怪物等級強度依地圖難度決定，避開城鎮房間）
  const spawns: MonsterSpawn[] = [];
  if (db.monsters.length > 0) {
    for (let i = 0; i < opts.monsterCount; i++) {
      const pos = takeOutdoorOrHallCoord();
      if (!pos) break;
      const monsterIds = pickMonstersByDifficulty(db.monsters, difficulty);
      if (monsterIds.length === 0) continue;
      spawns.push({
        id: `spawn_${opts.id}_${i + 1}`,
        position: pos,
        monsterIds,
        respawnable: false,
      });
    }
  }

  const map: MapData = {
    id: opts.id,
    name: opts.name,
    type: opts.type,
    width,
    height,
    ambientLight: opts.type === 'dungeon' ? 0.55 : 0.95,
    tiles,
    spawns,
  };

  return { map, events };
}

/** 在城鎮地圖中配置 1×1 或 2×2 獨立房間（四面石牆＋一扇朝外木門），回傳房間內放置設施的座標 */
function placeTownFacilityRoom(
  tiles: TileData[][],
  width: number,
  height: number,
  centerX: number,
  centerY: number,
  reserved: Set<string>,
  roomTiles: Set<string>,
): { x: number; y: number } | null {
  const sizes = Math.random() < 0.5 ? [2, 1] : [1, 2];

  for (const size of sizes) {
    const candidates: Array<{ x: number; y: number }> = [];
    for (let y = 1; y <= height - 1 - size; y++) {
      for (let x = 1; x <= width - 1 - size; x++) {
        candidates.push({ x, y });
      }
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }

    for (const c of candidates) {
      let ok = true;
      for (let dy = 0; dy < size && ok; dy++) {
        for (let dx = 0; dx < size && ok; dx++) {
          const key = `${c.x + dx},${c.y + dy}`;
          if (reserved.has(key) || roomTiles.has(key)) ok = false;
        }
      }
      // 保留 1 格通道間距避免房間黏死擋路
      for (let dy = -1; dy <= size && ok; dy++) {
        for (let dx = -1; dx <= size && ok; dx++) {
          if (roomTiles.has(`${c.x + dx},${c.y + dy}`)) ok = false;
        }
      }
      if (!ok) continue;

      // 設置房間地板並清空內部隔牆
      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          const tx = c.x + dx;
          const ty = c.y + dy;
          roomTiles.add(`${tx},${ty}`);
          tiles[ty][tx] = {
            ...tiles[ty][tx],
            floorType: 'stone',
            floorTextureId: 'floor_stone',
          };
        }
      }

      // 建造房間四面外牆並收集可開門的外牆候選邊
      const doorCandidates: Array<{
        rx: number;
        ry: number;
        dir: Facing;
        nx: number;
        ny: number;
        opp: Facing;
        distToCenter: number;
      }> = [];

      const setWallPair = (
        ax: number,
        ay: number,
        dir: Facing,
        bx: number,
        by: number,
        opp: Facing,
        edgeType: EdgeType,
      ) => {
        tiles[ay][ax].edges[dir] = edgeType;
        if (bx >= 0 && bx < width && by >= 0 && by < height) {
          tiles[by][bx].edges[opp] = edgeType;
        }
      };

      for (let dy = 0; dy < size; dy++) {
        for (let dx = 0; dx < size; dx++) {
          const tx = c.x + dx;
          const ty = c.y + dy;
          for (const d of MAZE_DIRS) {
            const nx = tx + d.dx;
            const ny = ty + d.dy;
            const insideRoom =
              nx >= c.x && nx < c.x + size && ny >= c.y && ny < c.y + size;
            if (insideRoom) {
              tiles[ty][tx].edges[d.dir] = 'none';
            } else {
              setWallPair(tx, ty, d.dir, nx, ny, d.opp, 'wall');
              if (nx >= 1 && nx < width - 1 && ny >= 1 && ny < height - 1) {
                doorCandidates.push({
                  rx: tx,
                  ry: ty,
                  dir: d.dir,
                  nx,
                  ny,
                  opp: d.opp,
                  distToCenter:
                    Math.abs(nx - centerX) + Math.abs(ny - centerY),
                });
              }
            }
          }
        }
      }

      if (doorCandidates.length > 0) {
        doorCandidates.sort((a, b) => a.distToCenter - b.distToCenter);
        const door = doorCandidates[0];
        setWallPair(
          door.rx,
          door.ry,
          door.dir,
          door.nx,
          door.ny,
          door.opp,
          'door',
        );
      }

      return { x: c.x, y: c.y };
    }
  }

  return null;
}

const MAZE_DIRS: Array<{
  dx: number;
  dy: number;
  dir: Facing;
  opp: Facing;
}> = [
  { dx: 0, dy: -1, dir: 'N', opp: 'S' },
  { dx: 1, dy: 0, dir: 'E', opp: 'W' },
  { dx: 0, dy: 1, dir: 'S', opp: 'N' },
  { dx: -1, dy: 0, dir: 'W', opp: 'E' },
];

/** 以隨機 DFS 開鑿全連通地下城迷宮，並偶爾加上木門或迴路捷徑 */
function carveDungeonMaze(
  tiles: TileData[][],
  width: number,
  height: number,
  startX: number,
  startY: number,
): void {
  const visited = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false),
  );
  const stack: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  visited[startY][startX] = true;

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = MAZE_DIRS.map((d) => ({
      nx: cur.x + d.dx,
      ny: cur.y + d.dy,
      dir: d.dir,
      opp: d.opp,
    })).filter(
      ({ nx, ny }) =>
        nx >= 0 && nx < width && ny >= 0 && ny < height && !visited[ny][nx],
    );

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    const passage: EdgeType = Math.random() < 0.08 ? 'door' : 'none';
    tiles[cur.y][cur.x].edges[pick.dir] = passage;
    tiles[pick.ny][pick.nx].edges[pick.opp] = passage;
    visited[pick.ny][pick.nx] = true;
    stack.push({ x: pick.nx, y: pick.ny });
  }

  // 少量打通額外迴路與暗門，避免過度單線死路
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (const d of MAZE_DIRS) {
        if (d.dir !== 'E' && d.dir !== 'S') continue;
        const nx = x + d.dx;
        const ny = y + d.dy;
        if (nx >= width || ny >= height) continue;
        if (tiles[y][x].edges[d.dir] === 'wall' && Math.random() < 0.08) {
          const extra: EdgeType = Math.random() < 0.5 ? 'door' : 'none';
          tiles[y][x].edges[d.dir] = extra;
          tiles[ny][nx].edges[d.opp] = extra;
        }
      }
    }
  }
}
