import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceGameTime,
  calculateMoveMinutes,
  formatTimeHHMM,
  type MapData,
  type PartyMember,
  type TileData,
} from '../../core/index.ts';
import {
  hasLineOfSight,
  syncOutdoorWorldBorders,
  tryMoveInDirection,
  trySeamlessOutdoorTransition,
} from './grid.ts';

function makeOpenMap(width = 5, height = 5): MapData {
  const tiles: TileData[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => ({
      floorType: 'grass',
      floorTextureId: 'floor_grass',
      wallTextureId: 'wall_stone',
      edges: { N: 'none', E: 'none', S: 'none', W: 'none' },
    })),
  );
  return {
    id: 'test_map',
    name: '測試地圖',
    type: 'outdoor',
    width,
    height,
    ambientLight: 1,
    tiles,
    spawns: [],
  };
}

test('hasLineOfSight 應正確判定牆壁、森林與山脈阻擋', () => {
  const map = makeOpenMap(5, 5);
  assert.equal(hasLineOfSight(map, { x: 0, y: 2 }, { x: 3, y: 2 }).clear, true);

  // 中間放森林
  map.tiles[2][1].floorType = 'forest';
  const forestRes = hasLineOfSight(map, { x: 0, y: 2 }, { x: 3, y: 2 });
  assert.equal(forestRes.clear, false);
  assert.equal(forestRes.blockedBy, 'forest');

  // 改為山脈
  map.tiles[2][1].floorType = 'mountain';
  const mountainRes = hasLineOfSight(map, { x: 0, y: 2 }, { x: 3, y: 2 });
  assert.equal(mountainRes.clear, false);
  assert.equal(mountainRes.blockedBy, 'mountain');

  // 清除地形後放牆壁
  map.tiles[2][1].floorType = 'grass';
  map.tiles[2][0].edges.E = 'wall';
  map.tiles[2][1].edges.W = 'wall';
  const wallRes = hasLineOfSight(map, { x: 0, y: 2 }, { x: 2, y: 2 });
  assert.equal(wallRes.clear, false);
  assert.equal(wallRes.blockedBy, 'wall');
});

test('tryMoveInDirection 應支援水上飄與穿透術', () => {
  const map = makeOpenMap(3, 3);
  map.tiles[1][1].floorType = 'water';
  map.tiles[0][0].edges.E = 'wall';
  map.tiles[0][1].edges.W = 'wall';

  // 水域未開水上飄不可通過，開啟後可通過
  assert.equal(
    tryMoveInDirection(map, { x: 0, y: 1 }, 'E', []).moved,
    false,
  );
  assert.equal(
    tryMoveInDirection(map, { x: 0, y: 1 }, 'E', [], { walkOnWater: true }).moved,
    true,
  );

  // 牆壁未開穿透不可通過，開啟後可穿牆
  assert.equal(
    tryMoveInDirection(map, { x: 0, y: 0 }, 'E', []).moved,
    false,
  );
  assert.equal(
    tryMoveInDirection(map, { x: 0, y: 0 }, 'E', [], { etherealize: true }).moved,
    true,
  );
});

test('syncOutdoorWorldBorders 與 trySeamlessOutdoorTransition 應正確同步深海邊界與無縫跨圖', () => {
  const mapA: MapData = {
    ...makeOpenMap(4, 4),
    id: 'out_a',
    name: '野外 A',
    worldCoord: { gx: 0, gy: 0 },
  };
  const mapB: MapData = {
    ...makeOpenMap(4, 4),
    id: 'out_b',
    name: '野外 B',
    worldCoord: { gx: 1, gy: 0 },
  };

  const synced = syncOutdoorWorldBorders([mapA, mapB]);
  const a = synced[0];
  const b = synced[1];

  // 相鄰東西邊與外圍邊界皆保留正常地形與無牆邊界，跨出無相鄰的深海邊界會被阻擋
  assert.equal(a.tiles[1][3].edges.E, 'none');
  assert.equal(b.tiles[1][0].edges.W, 'none');
  assert.equal(a.tiles[0][1].floorType, 'grass');
  assert.equal(a.tiles[0][1].impassable, undefined);
  assert.equal(
    tryMoveInDirection(a, { x: 1, y: 0 }, 'N', [], { walkOnWater: true }).moved,
    false,
  );

  // 從 A 東邊 (3, 2) 往東移動，無需提示直接傳送至 B 的對應西邊 (0, 2)
  const cross = trySeamlessOutdoorTransition(synced, a, { x: 3, y: 2 }, 'E', []);
  assert.equal(cross.transitioned, true);
  assert.equal(cross.targetMap?.id, 'out_b');
  assert.deepEqual(cross.position, { x: 0, y: 2 });

  // 往北跨出無相鄰地圖的深海邊界不會跨圖
  const blocked = trySeamlessOutdoorTransition(synced, a, { x: 1, y: 0 }, 'N', []);
  assert.equal(blocked.transitioned, false);
});

test('calculateMoveMinutes 與 advanceGameTime 應正確計算城鎮/地下城與野外地格技能懲罰時間', () => {
  const makeMember = (id: string, hp: number, skillIds: string[]): PartyMember => ({
    id,
    name: id,
    portraitAssetId: 'portrait_1',
    raceId: 'human',
    classId: 'knight',
    isHireling: false,
    level: 1,
    xp: 0,
    hp: { current: hp, max: 20 },
    sp: { current: 0, max: 0 },
    stats: { might: 12, intelligence: 10, personality: 10, endurance: 12, speed: 10, accuracy: 10, luck: 10 },
    status: hp <= 0 ? 'dead' : 'normal',
    skillIds,
    spellIds: [],
    inventory: [],
  });

  const fullSkillParty = [
    makeMember('p1', 20, ['mountaineer']),
    makeMember('p2', 20, ['mountaineer']),
  ];
  const missingSkillParty = [
    makeMember('p1', 20, ['mountaineer']),
    makeMember('p2', 20, []),
  ];
  const deadLackingParty = [
    makeMember('p1', 20, ['mountaineer']),
    makeMember('p2', 0, []),
  ];

  // 城鎮與地下城固定 5 分鐘
  assert.equal(calculateMoveMinutes('town', 'stone', missingSkillParty), 5);
  assert.equal(calculateMoveMinutes('dungeon', 'forest', missingSkillParty), 5);

  // 野外石板基準 15 分鐘、沙漠 25 分鐘
  assert.equal(calculateMoveMinutes('outdoor', 'stone', missingSkillParty), 15);
  assert.equal(calculateMoveMinutes('outdoor', 'desert', missingSkillParty), 25);

  // 野外森林需全員持有 mountaineer：全員持有 30 分鐘，缺員 60 分鐘，缺員者陣亡時僅看存活隊員故 30 分鐘
  assert.equal(calculateMoveMinutes('outdoor', 'forest', fullSkillParty), 30);
  assert.equal(calculateMoveMinutes('outdoor', 'forest', missingSkillParty), 60);
  assert.equal(calculateMoveMinutes('outdoor', 'forest', deadLackingParty), 30);

  // 野外水域需全員持有 swimming：全員持有 30 分鐘，缺員 60 分鐘
  const swimParty = [
    makeMember('p1', 20, ['swimming']),
    makeMember('p2', 20, ['swimming']),
  ];
  assert.equal(calculateMoveMinutes('outdoor', 'water', swimParty), 30);
  assert.equal(calculateMoveMinutes('outdoor', 'water', missingSkillParty), 60);

  // 跨日進位與時間格式化
  assert.equal(formatTimeHHMM(480), '08:00');
  const next = advanceGameTime(1, 1425, 30);
  assert.deepEqual(next, { day: 2, timeMinutes: 15, crossedDays: 1 });
  assert.equal(formatTimeHHMM(next.timeMinutes), '00:15');
});
