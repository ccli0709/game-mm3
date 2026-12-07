import type {
  Database,
  EventData,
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
      ? 'wall_brick'
      : opts.type === 'outdoor'
        ? 'wall_wood'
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

      // dungeon: 預設石板外牆，內部加部分隨機隔間牆與門
      return makeTile('stone', wallTex, {
        N: isBorderN ? 'wall' : 'none',
        S: isBorderS ? 'wall' : 'none',
        W: isBorderW ? 'wall' : 'none',
        E: isBorderE ? 'wall' : 'none',
      });
    }),
  );

  // 地下城樣板：隨機加上可通行的內牆與木門分隔房間
  if (opts.type === 'dungeon' && width >= 8 && height >= 8) {
    const midY = Math.floor(height / 2);
    for (let x = 1; x < width - 1; x++) {
      if (x === centerX || x === 2 || x === width - 3) continue;
      const edgeType = Math.random() < 0.25 ? 'door' : 'wall';
      tiles[midY][x].edges.N = edgeType;
      tiles[midY - 1][x].edges.S = edgeType;
    }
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

  // 城鎮設施自動配置
  if (opts.type === 'town' && opts.selectedShopIds.length > 0) {
    for (const shopId of opts.selectedShopIds) {
      const shop = db.shops.find((s) => s.id === shopId);
      if (!shop) continue;
      const pos = takeCoord();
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

  // 寶箱事件（掉寶稀有度依地圖難度 1~5 決定）
  const rarity = Math.min(100, (difficulty - 1) * 20 + 15);
  for (let i = 0; i < opts.chestCount; i++) {
    const pos = takeCoord();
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

  // 怪物生成點（怪物等級強度依地圖難度決定）
  const spawns: MonsterSpawn[] = [];
  if (db.monsters.length > 0) {
    for (let i = 0; i < opts.monsterCount; i++) {
      const pos = takeCoord();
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
