import type { ClassDef, MapData, PartyMember, WeatherState } from '../types/index.ts';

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

/** 取得目前地圖有效能見度（城鎮與野外適用：晴 1.0、陰 0.75、陰霧/雨 0.25；地下城固定 1.0） */
export function getEffectiveVisibility(
  mapType: MapData['type'],
  weather?: WeatherState,
): number {
  if (mapType === 'dungeon' || !weather) return 1.0;
  if (weather.condition === 'rainy') return 0.25;
  if (weather.condition === 'cloudy') return weather.foggy ? 0.25 : 0.75;
  return 1.0;
}

/** 取得目前天氣顯示標籤 */
export function getWeatherLabel(weather?: WeatherState): string {
  if (!weather || weather.condition === 'sunny') return '晴天';
  if (weather.condition === 'cloudy') {
    return weather.foggy ? '陰天（起霧）' : '陰天';
  }
  return '雨天';
}
