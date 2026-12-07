import type { ItemDef } from '../types/index.ts';

export interface MaterialModifier {
  name: string;
  acMod: number;
  hitMod: number;
  dmgMod: number;
}

/** 原版《魔法門III》22 種裝備材質加成表 */
export const MATERIAL_MODIFIERS: Record<string, MaterialModifier> = {
  wood: { name: '木', acMod: -3, hitMod: -3, dmgMod: -3 },
  leather: { name: '皮革', acMod: 0, hitMod: -4, dmgMod: -4 },
  copper: { name: '銅', acMod: -2, hitMod: 3, dmgMod: -4 },
  bronze: { name: '青銅', acMod: -1, hitMod: 2, dmgMod: -2 },
  glass: { name: '玻璃', acMod: 0, hitMod: 0, dmgMod: 0 },
  coral: { name: '珊瑚', acMod: 1, hitMod: 1, dmgMod: 1 },
  crystal: { name: '水晶', acMod: 1, hitMod: 1, dmgMod: 1 },
  iron: { name: '鐵', acMod: 1, hitMod: 1, dmgMod: 2 },
  gem: { name: '寶石', acMod: 2, hitMod: 2, dmgMod: 2 },
  pearl: { name: '珍珠', acMod: 2, hitMod: 2, dmgMod: 2 },
  silver: { name: '銀', acMod: 2, hitMod: 2, dmgMod: 4 },
  amber: { name: '琥珀', acMod: 3, hitMod: 3, dmgMod: 3 },
  ebony: { name: '烏木', acMod: 4, hitMod: 4, dmgMod: 4 },
  steel: { name: '鋼', acMod: 4, hitMod: 3, dmgMod: 6 },
  quartz: { name: '石英', acMod: 5, hitMod: 5, dmgMod: 5 },
  gold: { name: '金', acMod: 6, hitMod: 4, dmgMod: 8 },
  platinum: { name: '白金', acMod: 8, hitMod: 6, dmgMod: 10 },
  ruby: { name: '紅寶石', acMod: 10, hitMod: 6, dmgMod: 12 },
  emerald: { name: '翡翠', acMod: 12, hitMod: 7, dmgMod: 15 },
  sapphire: { name: '藍寶石', acMod: 14, hitMod: 8, dmgMod: 20 },
  diamond: { name: '鑽石', acMod: 16, hitMod: 9, dmgMod: 30 },
  obsidian: { name: '黑曜石', acMod: 20, hitMod: 10, dmgMod: 50 },
};

/** 計算裝備（含材質與元素附魔）的有效武器傷害與是否具魔法破防 */
export function getEffectiveWeaponStats(item: ItemDef): {
  damage: number;
  isMagical: boolean;
} {
  const mat = item.material ? MATERIAL_MODIFIERS[item.material] : undefined;
  const baseDmg = (item.damage ?? 4) + (mat?.dmgMod ?? 0);
  const elemDmg = item.elementDamage ?? 0;
  const isMagical =
    Boolean(item.elementEnchant && item.elementEnchant !== 'physical') ||
    elemDmg > 0;
  return {
    damage: Math.max(1, baseDmg + elemDmg),
    isMagical,
  };
}
