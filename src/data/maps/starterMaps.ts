import type { MapData, TileData } from '../../core/index.ts';

function createTile(
  floorType: TileData['floorType'],
  floorTextureId: string,
  wallTextureId: string,
): TileData {
  return {
    floorType,
    floorTextureId,
    wallTextureId,
    edges: { N: 'none', E: 'none', S: 'none', W: 'none' },
  };
}

/** 建立 16x16 新手城鎮：湧泉鎮 */
export function createStarterTownMap(): MapData {
  const width = 16;
  const height = 16;
  const tiles: TileData[][] = [];

  for (let y = 0; y < height; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < width; x++) {
      const tile = createTile('grass', 'floor_grass', 'wall_town');
      if (y === 0) tile.edges.N = 'wall';
      if (y === height - 1) tile.edges.S = 'wall';
      if (x === 0) tile.edges.W = 'wall';
      if (x === width - 1) tile.edges.E = 'wall';

      // 中央石板大道
      if (x === 7 || x === 8 || y === 8) {
        tile.floorType = 'stone';
        tile.floorTextureId = 'floor_stone';
      }
      // 城鎮西北建築圍牆（x: 2..5, y: 2..5）
      if (x >= 2 && x <= 5 && y >= 2 && y <= 5) {
        tile.floorType = 'stone';
        tile.floorTextureId = 'floor_stone';
        if (y === 2) tile.edges.N = 'wall';
        if (y === 5 && x !== 4) tile.edges.S = 'wall';
        if (y === 5 && x === 4) tile.edges.S = 'door';
        if (x === 2) tile.edges.W = 'wall';
        if (x === 5) tile.edges.E = 'wall';
      }
      // 北方地下城入口門（x: 7, y: 0）
      if (x === 7 && y === 0) {
        tile.edges.N = 'door';
      }

      row.push(tile);
    }
    tiles.push(row);
  }

  return {
    id: 'town_fountain',
    name: '湧泉鎮',
    type: 'town',
    width,
    height,
    ambientLight: 1,
    tiles,
    spawns: [
      {
        id: 'town_goblin_1',
        position: { x: 12, y: 4 },
        monsterIds: ['goblin_scout', 'goblin_scout'],
        respawnable: false,
      },
    ],
  };
}

/** 建立 16x16 示範地下城：古老地窖 */
export function createStarterDungeonMap(): MapData {
  const width = 16;
  const height = 16;
  const tiles: TileData[][] = [];

  for (let y = 0; y < height; y++) {
    const row: TileData[] = [];
    for (let x = 0; x < width; x++) {
      const tile = createTile('stone', 'floor_stone', 'wall_stone');
      if (y === 0) tile.edges.N = 'wall';
      if (y === height - 1) tile.edges.S = 'wall';
      if (x === 0) tile.edges.W = 'wall';
      if (x === width - 1) tile.edges.E = 'wall';

      // 中段隔間牆（y = 7）留一扇上鎖門在 x = 8
      if (y === 7) {
        tile.edges.N = x === 8 ? 'locked_door' : 'wall';
      }
      // 回到湧泉鎮的出口（x = 7, y = 15）
      if (x === 7 && y === 15) {
        tile.edges.S = 'door';
      }

      row.push(tile);
    }
    tiles.push(row);
  }

  return {
    id: 'dungeon_crypt',
    name: '古老地窖',
    type: 'dungeon',
    width,
    height,
    ambientLight: 0.75,
    tiles,
    spawns: [
      {
        id: 'crypt_skelly_1',
        position: { x: 8, y: 10 },
        monsterIds: ['crypt_skeleton', 'goblin_scout'],
        respawnable: false,
      },
      {
        id: 'crypt_boss_1',
        position: { x: 8, y: 3 },
        monsterIds: ['crypt_skeleton', 'crypt_skeleton'],
        respawnable: false,
      },
    ],
  };
}
