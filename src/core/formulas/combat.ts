import type {
  ClassDef,
  Database,
  FloorType,
  MapData,
  PartyMember,
  TerrainDef,
  WeatherState,
} from '../types/index.ts';

/** 計算屬性調整值（以 10 為基準） */
export function getStatModifier(statValue: number): number {
  return Math.floor((statValue - 10) / 2);
}

/** 計算角色升級後應有的最大生命值 */
export function calculateMaxHp(
  level: number,
  endurance: number,
  classDef: ClassDef,
): number {
  const endBonus = getStatModifier(endurance);
  return Math.max(1, level * Math.max(1, classDef.hpPerLevel + endBonus));
}

/** 計算角色升級後應有的最大法力值 */
export function calculateMaxSp(
  level: number,
  intelligence: number,
  personality: number,
  classDef: ClassDef,
): number {
  if (classDef.magicSchool === 'none' || classDef.spPerLevel === 0) return 0;
  const casterStat =
    classDef.magicSchool === 'arcane' ? intelligence : personality;
  const bonus = Math.max(0, getStatModifier(casterStat));
  return Math.max(0, level * (classDef.spPerLevel + bonus));
}

/** 計算角色每回合攻擊次數 */
export function calculateAttacksPerRound(
  member: PartyMember,
  classDef: ClassDef,
): number {
  const levelBonus = Math.floor((member.level - 1) / 5);
  return Math.max(1, classDef.baseAttacksPerRound + levelBonus);
}

/** 計算行動順位（Speed + 隨機 1~6） */
export function rollInitiative(speed: number, rng = Math.random): number {
  return speed + Math.floor(rng() * 6) + 1;
}

/** 計算基礎物理傷害（至少 1 點） */
export function calculatePhysicalDamage(
  baseWeaponDamage: number,
  might: number,
  targetArmorClass: number,
  rng = Math.random,
): number {
  const mightBonus = getStatModifier(might);
  const variance = Math.floor(rng() * 3); // 0 ~ 2 浮動
  const mitigation = Math.floor(targetArmorClass / 3);
  return Math.max(1, baseWeaponDamage + mightBonus + variance - mitigation);
}

/** 計算升至下一等級所需累積經驗值（Lv1→Lv2 需 100，Lv2→Lv3 需 200，依此類推） */
export function getRequiredXpForNextLevel(currentLevel: number): number {
  return currentLevel * 100;
}

/** 計算訓練場升級費用（金幣） */
export function getTrainingCostForNextLevel(currentLevel: number): number {
  return (currentLevel + 1) * 50;
}

/** 依每日機率抽選天氣（晴 75%、陰 15% 且 25% 起霧、雨 10%） */
export function rollDailyWeather(rng = Math.random): WeatherState {
  const r = rng();
  if (r < 0.75) {
    return { condition: 'sunny', foggy: false };
  }
  if (r < 0.9) {
    return { condition: 'cloudy', foggy: rng() < 0.25 };
  }
  return { condition: 'rainy', foggy: false };
}

/** 取得目前地圖有效能見度（城鎮與野外適用：晴 1.0、陰 0.75、陰霧/雨 0.25；另依 06:00~08:00 75%→100%、16:00~18:00 100%→75%、夜間 75% 計算；地下城固定 1.0） */
export function getEffectiveVisibility(
  mapType: MapData['type'],
  weather?: WeatherState,
  timeMinutes = 480,
): number {
  if (mapType === 'dungeon') return 1.0;

  const mins = ((Math.floor(timeMinutes) % 1440) + 1440) % 1440;
  let timeFactor = 1.0;
  if (mins < 360 || mins >= 1080) {
    timeFactor = 0.75;
  } else if (mins < 480) {
    timeFactor = 0.75 + ((mins - 360) / 120) * 0.25;
  } else if (mins > 960) {
    timeFactor = 1.0 - ((mins - 960) / 120) * 0.25;
  }

  const weatherVis = !weather
    ? 1.0
    : weather.condition === 'rainy'
      ? 0.25
      : weather.condition === 'cloudy'
        ? weather.foggy
          ? 0.25
          : 0.75
        : 1.0;

  return Math.min(weatherVis, timeFactor);
}

/** 取得目前天氣顯示標籤 */
export function getWeatherLabel(weather?: WeatherState): string {
  if (!weather || weather.condition === 'sunny') return '晴天';
  if (weather.condition === 'cloudy') {
    return weather.foggy ? '陰天（起霧）' : '陰天';
  }
  return '雨天';
}

/** 預設地格資料表（野外移動以石板 15 分鐘為基準） */
export const DEFAULT_TERRAINS: TerrainDef[] = [
  { id: 'stone', name: '石板', baseMinutes: 15, penaltyMultiplier: 1, defaultTextureId: 'floor_stone' },
  { id: 'grass', name: '草地', baseMinutes: 20, penaltyMultiplier: 1.5, defaultTextureId: 'floor_grass' },
  { id: 'desert', name: '沙漠', baseMinutes: 25, penaltyMultiplier: 1.5, defaultTextureId: 'floor_desert' },
  {
    id: 'forest',
    name: '森林',
    baseMinutes: 30,
    requiredSkillId: 'mountaineer',
    penaltyMultiplier: 2,
    defaultTextureId: 'floor_grass',
    defaultIconId: 'terrain_forest',
  },
  {
    id: 'mountain',
    name: '山脈',
    baseMinutes: 45,
    requiredSkillId: 'mountaineer',
    penaltyMultiplier: 3,
    defaultTextureId: 'floor_stone',
    defaultIconId: 'terrain_mountain',
  },
  {
    id: 'water',
    name: '水域',
    baseMinutes: 30,
    requiredSkillId: 'swimming',
    penaltyMultiplier: 2,
    defaultTextureId: 'floor_water',
  },
  { id: 'lava', name: '岩漿', baseMinutes: 30, penaltyMultiplier: 2, defaultTextureId: 'floor_lava' },
  {
    id: 'pit',
    name: '陷阱坑',
    baseMinutes: 15,
    penaltyMultiplier: 2,
    defaultTextureId: 'floor_stone',
    defaultIconId: 'terrain_pit',
  },
  { id: 'spinner', name: '旋轉格', baseMinutes: 15, penaltyMultiplier: 1.5, defaultTextureId: 'floor_stone' },
  {
    id: 'teleporter',
    name: '傳送點',
    baseMinutes: 15,
    penaltyMultiplier: 1,
    defaultTextureId: 'floor_stone',
    defaultIconId: 'terrain_teleporter',
  },
];

/** 計算移動進入指定地格所需時間（分鐘）：城鎮/地下城固定 5 分鐘；野外依地格表與全體隊員輔助技能判定 */
export function calculateMoveMinutes(
  mapType: MapData['type'],
  floorType: FloorType,
  party: PartyMember[],
  db?: Database,
): number {
  if (mapType === 'town' || mapType === 'dungeon') {
    return 5;
  }
  const terrains =
    db && db.terrains.length > 0 ? db.terrains : DEFAULT_TERRAINS;
  const terrain =
    terrains.find((t) => t.id === floorType) ??
    DEFAULT_TERRAINS.find((t) => t.id === floorType);
  const base = terrain?.baseMinutes ?? 15;

  if (!terrain?.requiredSkillId) {
    return base;
  }

  const alive = party.filter((m) => m.status !== 'dead');
  const allHaveSkill =
    alive.length > 0 &&
    alive.every((m) => m.skillIds.includes(terrain.requiredSkillId!));

  return allHaveSkill
    ? base
    : Math.max(1, Math.round(base * (terrain.penaltyMultiplier ?? 2)));
}

/** 推進遊戲時間（分鐘），自動進位天數並回傳是否跨日 */
export function advanceGameTime(
  day: number,
  timeMinutes: number,
  deltaMinutes: number,
): { day: number; timeMinutes: number; crossedDays: number } {
  const safeMin = Math.max(0, timeMinutes);
  const total = safeMin + Math.max(0, deltaMinutes);
  const crossedDays = Math.floor(total / 1440);
  return {
    day: day + crossedDays,
    timeMinutes: total % 1440,
    crossedDays,
  };
}

/** 格式化分鐘數為 HH:mm */
export function formatTimeHHMM(timeMinutes = 480): string {
  const m = ((timeMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}
