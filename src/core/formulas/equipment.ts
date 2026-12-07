import { getStatModifier } from './combat.ts';
import type {
  AffixElementType,
  Database,
  ElementAffixDef,
  InventorySlot,
  ItemDef,
  MaterialDef,
  PartyMember,
} from '../types/index.ts';

export const DEFAULT_MAX_DURABILITY = 20;

const DURABLE_ITEM_TYPES = new Set<ItemDef['type']>([
  'weapon_melee',
  'weapon_ranged',
  'armor',
  'shield',
]);

const AFFIXABLE_ITEM_TYPES = new Set<ItemDef['type']>([
  'weapon_melee',
  'weapon_ranged',
  'armor',
  'shield',
  'accessory',
]);

export interface MaterialModifier {
  name: string;
  acMod: number;
  hitMod: number;
  dmgMod: number;
}

/** 原版《魔法門III》22 種裝備材質資料庫預設值 */
export const DEFAULT_MATERIALS: MaterialDef[] = [
  { id: 'wood', name: '木', acMod: -3, hitMod: -3, dmgMod: -3, priceMultiplier: 0.5 },
  { id: 'leather', name: '皮革', acMod: 0, hitMod: -4, dmgMod: -4, priceMultiplier: 0.6 },
  { id: 'copper', name: '銅', acMod: -2, hitMod: 3, dmgMod: -4, priceMultiplier: 0.8 },
  { id: 'bronze', name: '青銅', acMod: -1, hitMod: 2, dmgMod: -2, priceMultiplier: 0.9 },
  { id: 'glass', name: '玻璃', acMod: 0, hitMod: 0, dmgMod: 0, priceMultiplier: 1 },
  { id: 'coral', name: '珊瑚', acMod: 1, hitMod: 1, dmgMod: 1, priceMultiplier: 1.1 },
  { id: 'crystal', name: '水晶', acMod: 1, hitMod: 1, dmgMod: 1, priceMultiplier: 1.2 },
  { id: 'iron', name: '精鐵', acMod: 1, hitMod: 1, dmgMod: 2, priceMultiplier: 1.2 },
  { id: 'gem', name: '寶石', acMod: 2, hitMod: 2, dmgMod: 2, priceMultiplier: 1.4 },
  { id: 'pearl', name: '珍珠', acMod: 2, hitMod: 2, dmgMod: 2, priceMultiplier: 1.4 },
  { id: 'silver', name: '銀', acMod: 2, hitMod: 2, dmgMod: 4, priceMultiplier: 1.6 },
  { id: 'amber', name: '琥珀', acMod: 3, hitMod: 3, dmgMod: 3, priceMultiplier: 1.7 },
  { id: 'ebony', name: '烏木', acMod: 4, hitMod: 4, dmgMod: 4, priceMultiplier: 1.8 },
  { id: 'steel', name: '鋼', acMod: 4, hitMod: 3, dmgMod: 6, priceMultiplier: 2 },
  { id: 'quartz', name: '石英', acMod: 5, hitMod: 5, dmgMod: 5, priceMultiplier: 2.2 },
  { id: 'gold', name: '金', acMod: 6, hitMod: 4, dmgMod: 8, priceMultiplier: 2.5 },
  { id: 'platinum', name: '白金', acMod: 8, hitMod: 6, dmgMod: 10, priceMultiplier: 3 },
  { id: 'ruby', name: '紅寶石', acMod: 10, hitMod: 6, dmgMod: 12, priceMultiplier: 3.5 },
  { id: 'emerald', name: '翡翠', acMod: 12, hitMod: 7, dmgMod: 15, priceMultiplier: 4.5 },
  { id: 'sapphire', name: '藍寶石', acMod: 14, hitMod: 8, dmgMod: 20, priceMultiplier: 5.5 },
  { id: 'diamond', name: '鑽石', acMod: 16, hitMod: 9, dmgMod: 30, priceMultiplier: 7.5 },
  { id: 'obsidian', name: '黑曜石', acMod: 20, hitMod: 10, dmgMod: 50, priceMultiplier: 10 },
];

/** 原版《魔法門III》22 種裝備材質加成表（快速查詢相容用） */
export const MATERIAL_MODIFIERS: Record<string, MaterialModifier> = Object.fromEntries(
  DEFAULT_MATERIALS.map((m) => [
    m.id,
    { name: m.name, acMod: m.acMod, hitMod: m.hitMod, dmgMod: m.dmgMod },
  ]),
);

const ELEMENT_TIER_NAMES: Record<AffixElementType, [string, string, string, string, string]> = {
  fire: ['微火', '炙熱', '烈焰', '爆炎', '煉獄'],
  electric: ['火花', '電擊', '雷鳴', '閃電', '天雷'],
  cold: ['微寒', '寒冰', '冰霜', '極凍', '永凍'],
  acid: ['毒刺', '酸蝕', '劇毒', '腐蝕', '瘟疫'],
  magic: ['魔力', '秘法', '附魔', '奧術', '星辰'],
};

/** 生成火 / 電 / 冷 / 酸毒 / 魔法 5 系 × 5 等級元素詞綴資料庫 */
export function generateFiveTierElements(randomized = false): ElementAffixDef[] {
  const elements: AffixElementType[] = ['fire', 'electric', 'cold', 'acid', 'magic'];
  const result: ElementAffixDef[] = [];
  for (const element of elements) {
    const names = ELEMENT_TIER_NAMES[element];
    for (let i = 0; i < 5; i += 1) {
      const tier = i + 1;
      const dmgRand = randomized ? Math.floor(Math.random() * (tier + 2)) : 0;
      const resRand = randomized ? Math.floor(Math.random() * 6) : 0;
      result.push({
        id: `${element}_${tier}`,
        name: names[i],
        element,
        tier,
        damageBonus: tier * 3 + dmgRand,
        resistanceBonus: Math.min(100, tier * 10 + resRand),
        priceMultiplier: Number((1 + tier * 0.4).toFixed(1)),
      });
    }
  }
  return result;
}

export function resolveMaterial(
  matId: string | undefined,
  db?: Database,
): MaterialDef | undefined {
  if (!matId) return undefined;
  const fromDb = db?.materials?.find((m) => m.id === matId);
  if (fromDb) return fromDb;
  return DEFAULT_MATERIALS.find((m) => m.id === matId);
}

export function resolveElementAffix(
  elemId: string | undefined,
  db?: Database,
): ElementAffixDef | undefined {
  if (!elemId) return undefined;
  return db?.elements?.find((e) => e.id === elemId);
}

/** 判斷該道具類型是否允許隨機附加材質與元素前綴 */
export function isAffixableEquipment(item: ItemDef): boolean {
  return AFFIXABLE_ITEM_TYPES.has(item.type);
}

/** 組合實例顯示名稱（如：寒冰-精鐵-匕首；無前綴時直接回傳基底名稱） */
export function formatItemInstanceName(
  item: ItemDef,
  slot?: InventorySlot,
  db?: Database,
): string {
  if (!isAffixableEquipment(item)) return item.name;
  const mat = resolveMaterial(slot?.materialId ?? item.material, db);
  const elem = resolveElementAffix(slot?.elementId, db);
  const parts = [elem?.name, mat?.name, item.name].filter(
    (v): v is string => Boolean(v),
  );
  return parts.join('-');
}

/** 遊戲中產出裝備時隨機決定是否附加材質與元素前綴（rarity 0~100 愈高則前綴機率與強度愈高） */
export function rollItemAffixes(
  item: ItemDef,
  db: Database,
  rarity = 30,
): { materialId?: string; elementId?: string } {
  if (!isAffixableEquipment(item)) return {};
  const r = Math.min(100, Math.max(0, rarity)) / 100;
  const exponent = 2.2 - 1.7 * r;

  const mats = [...(db.materials.length > 0 ? db.materials : DEFAULT_MATERIALS)].sort(
    (a, b) => a.dmgMod + a.acMod - (b.dmgMod + b.acMod),
  );
  const elems = [...db.elements].sort(
    (a, b) => a.tier * 100 + a.damageBonus - (b.tier * 100 + b.damageBonus),
  );

  const matChance = 0.45 + 0.55 * r;
  const elemChance = 0.2 + 0.7 * r;

  const materialId =
    mats.length > 0 && Math.random() < matChance
      ? mats[Math.min(mats.length - 1, Math.floor(Math.pow(Math.random(), exponent) * mats.length))].id
      : undefined;
  const elementId =
    elems.length > 0 && Math.random() < elemChance
      ? elems[Math.min(elems.length - 1, Math.floor(Math.pow(Math.random(), exponent) * elems.length))].id
      : undefined;
  return { materialId, elementId };
}

/** 從資料庫非任務道具中隨機抽選一件物品並依稀有度附加前綴 */
export function rollRandomDatabaseItem(
  db: Database,
  rarity = 30,
): { item: ItemDef; slot: InventorySlot } | null {
  const pool = db.items.filter((i) => i.type !== 'quest_key');
  if (pool.length === 0) return null;
  const item = pool[Math.floor(Math.random() * pool.length)];
  const affixes = rollItemAffixes(item, db, rarity);
  const slot: InventorySlot = {
    itemId: item.id,
    equipped: false,
    durability: isDurableEquipment(item) ? getItemMaxDurability(item) : undefined,
    ...affixes,
  };
  return { item, slot };
}

/** 計算裝備（含材質與元素附魔）的有效武器傷害與是否具魔法破防 */
export function getEffectiveWeaponStats(
  item: ItemDef,
  slot?: InventorySlot,
  db?: Database,
): {
  damage: number;
  isMagical: boolean;
} {
  const mat = resolveMaterial(slot?.materialId ?? item.material, db);
  const elem = resolveElementAffix(slot?.elementId, db);
  const baseDmg = (item.damage ?? 4) + (mat?.dmgMod ?? 0);
  const elemDmg = elem?.damageBonus ?? item.elementDamage ?? 0;
  const isMagical =
    Boolean(elem) ||
    Boolean(item.elementEnchant && item.elementEnchant !== 'physical') ||
    elemDmg > 0;
  return {
    damage: Math.max(1, baseDmg + elemDmg),
    isMagical,
  };
}

/** 判斷該道具類型是否適用耐久度耗損與修理 */
export function isDurableEquipment(item: ItemDef): boolean {
  return DURABLE_ITEM_TYPES.has(item.type);
}

/** 取得道具最大耐久度 */
export function getItemMaxDurability(item: ItemDef): number {
  return item.maxDurability ?? DEFAULT_MAX_DURABILITY;
}

/** 取得背包格位目前剩餘耐久度 */
export function getSlotDurability(slot: InventorySlot, item: ItemDef): number {
  return slot.durability ?? getItemMaxDurability(item);
}

/** 判斷裝備是否因耐久度歸零而損壞 */
export function isSlotBroken(
  slot: InventorySlot,
  item: ItemDef,
  enableDurability: boolean,
): boolean {
  return (
    enableDurability &&
    isDurableEquipment(item) &&
    getSlotDurability(slot, item) <= 0
  );
}

/** 計算鐵匠修裝費用（依損壞比例與原價計算，未損壞回傳 0） */
export function getRepairCost(slot: InventorySlot, item: ItemDef): number {
  if (!isDurableEquipment(item)) return 0;
  const max = getItemMaxDurability(item);
  const cur = getSlotDurability(slot, item);
  if (cur >= max) return 0;
  return Math.max(5, Math.ceil((item.price * 0.4 * (max - cur)) / max));
}

/** 計算角色身上有效防具/飾品的總 AC 加成（忽略已損壞裝備） */
export function getMemberEffectiveArmorBonus(
  member: PartyMember,
  db: Database,
  enableDurability: boolean,
): number {
  let total = 0;
  for (const slot of member.inventory) {
    if (!slot.equipped) continue;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (!item || isSlotBroken(slot, item, enableDurability)) continue;
    if (item.type === 'armor' || item.type === 'shield' || item.type === 'accessory') {
      const mat = resolveMaterial(slot.materialId ?? item.material, db);
      total += (item.armorClass ?? 0) + (mat?.acMod ?? 0);
    }
  }
  return Math.max(0, total);
}

/** 計算角色身上有效裝備（護甲/盾牌/飾品）附帶的五系元素抗力總和 */
export function getMemberEffectiveResistances(
  member: PartyMember,
  db: Database,
  enableDurability: boolean,
): Record<AffixElementType, number> {
  const res: Record<AffixElementType, number> = {
    fire: member.resistances?.fire ?? 0,
    electric: member.resistances?.electric ?? 0,
    cold: member.resistances?.cold ?? 0,
    acid: member.resistances?.acid ?? 0,
    magic: member.resistances?.magic ?? 0,
  };
  for (const slot of member.inventory) {
    if (!slot.equipped) continue;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (!item || isSlotBroken(slot, item, enableDurability)) continue;
    if (item.type === 'armor' || item.type === 'shield' || item.type === 'accessory') {
      const elem = resolveElementAffix(slot.elementId, db);
      if (elem) {
        res[elem.element] = Math.min(100, res[elem.element] + elem.resistanceBonus);
      }
    }
  }
  return res;
}

/** 計算角色結合主屬性與有效裝備後的綜合戰鬥數值 */
export function getMemberCombatSummary(
  member: PartyMember,
  db: Database,
  enableDurability: boolean,
): {
  meleeDamage: number;
  rangedDamage: number | null;
  hitBonus: number;
  isMagical: boolean;
  totalAc: number;
} {
  let meleeWeaponDmg = 2; // 空手預設傷害
  let meleeHitMod = 0;
  let meleeMagical = false;
  let rangedWeaponDmg: number | null = null;
  let rangedHitMod = 0;
  let rangedMagical = false;

  for (const slot of member.inventory) {
    if (!slot.equipped) continue;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (!item || isSlotBroken(slot, item, enableDurability)) continue;
    if (item.type === 'weapon_melee') {
      const stats = getEffectiveWeaponStats(item, slot, db);
      const mat = resolveMaterial(slot.materialId ?? item.material, db);
      meleeWeaponDmg = stats.damage;
      meleeHitMod = mat?.hitMod ?? 0;
      meleeMagical = stats.isMagical;
    } else if (item.type === 'weapon_ranged') {
      const stats = getEffectiveWeaponStats(item, slot, db);
      const mat = resolveMaterial(slot.materialId ?? item.material, db);
      rangedWeaponDmg = stats.damage;
      rangedHitMod = mat?.hitMod ?? 0;
      rangedMagical = stats.isMagical;
    }
  }

  const classDef = db.classes.find((c) => c.id === member.classId);
  const mightMod = getStatModifier(member.stats.might);
  const accMod = getStatModifier(member.stats.accuracy);
  const classMeleeBonus = classDef?.attackBonuses?.melee ?? 0;
  const classRangedBonus = classDef?.attackBonuses?.ranged ?? 0;

  return {
    meleeDamage: Math.max(1, meleeWeaponDmg + mightMod + classMeleeBonus),
    rangedDamage:
      rangedWeaponDmg !== null
        ? Math.max(1, rangedWeaponDmg + accMod + classRangedBonus)
        : null,
    hitBonus: accMod + meleeHitMod + rangedHitMod,
    isMagical: meleeMagical || rangedMagical,
    totalAc: getMemberEffectiveArmorBonus(member, db, enableDurability),
  };
}
