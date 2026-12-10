import { z } from 'zod';
import {
  ElementTypeSchema,
  ResistancesSchema,
  StatsSchema,
  StatusConditionSchema,
} from './common.ts';
import { FloorTypeSchema } from './map.ts';

/** 魔法學派 */
export const MagicSchoolSchema = z.enum(['arcane', 'divine', 'none']);

/** 種族定義 */
export const RaceDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  statModifiers: StatsSchema.partial(),
});

/** 職業定義 */
export const ClassDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  hpPerLevel: z.number().int().min(1),
  spPerLevel: z.number().int().min(0),
  magicSchool: MagicSchoolSchema,
  canEquipTypes: z.array(z.string()),
  baseAttacksPerRound: z.number().int().min(1).default(1),
  baseStats: StatsSchema.partial().default({}),
  baseResistances: ResistancesSchema.partial().default({}),
  startingSpellIds: z.array(z.string()).default([]),
  startingSkillIds: z.array(z.string()).default([]),
  attackBonuses: z
    .object({
      melee: z.number().int().default(0),
      ranged: z.number().int().default(0),
      magic: z.number().int().default(0),
    })
    .default({ melee: 0, ranged: 0, magic: 0 }),
  canUseShield: z.boolean().default(false),
  canUseMagic: z.boolean().default(true),
});

/** 次要技能定義 */
export const SkillDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  category: z.enum(['exploration', 'combat', 'utility']),
  learnCost: z.number().int().min(0),
});

/** 法術目標類型 */
export const SpellTargetSchema = z.enum([
  'self',
  'single_ally',
  'all_allies',
  'single_enemy',
  'all_enemies',
  'utility',
]);

/** 法術定義 */
export const SpellDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  school: z.enum(['arcane', 'divine']),
  level: z.number().int().min(1).max(9),
  spCost: z.number().int().min(0),
  target: SpellTargetSchema,
  effectType: z.enum(['damage', 'heal', 'buff', 'utility']),
  power: z.number().int().min(0).default(0),
  rangeRequired: z.boolean().default(true),
  elementType: ElementTypeSchema.optional(),
  elementAffixId: z.string().optional(),
  curesStatus: z.boolean().optional(),
});

/** 道具類型 */
export const ItemTypeSchema = z.enum([
  'weapon_melee',
  'weapon_ranged',
  'armor',
  'shield',
  'accessory',
  'consumable',
  'scroll',
  'quest_key',
]);

/** 道具定義 */
export const ItemDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  type: ItemTypeSchema,
  iconAssetId: z.string().min(1),
  price: z.number().int().min(0),
  damage: z.number().int().min(0).optional(),
  armorClass: z.number().int().min(0).optional(),
  statBonuses: StatsSchema.partial().optional(),
  healHp: z.number().int().min(0).optional(),
  healSp: z.number().int().min(0).optional(),
  maxDurability: z.number().int().min(1).optional(),
  material: z.string().optional(),
  elementEnchant: ElementTypeSchema.optional(),
  elementDamage: z.number().int().min(0).optional(),
  scrollSpellId: z.string().optional(),
});

/** 怪物定義 */
export const MonsterDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string(),
  spriteAssetId: z.string().min(1),
  maxHp: z.number().int().min(1),
  armorClass: z.number().int().min(0),
  speed: z.number().int().min(1),
  meleeDamage: z.number().int().min(0),
  rangedDamage: z.number().int().min(0).optional(),
  canRangedAttack: z.boolean().default(false),
  moveSpeedPerTurn: z.number().int().min(0).default(1),
  xpReward: z.number().int().min(0),
  goldReward: z.number().int().min(0),
  gemsReward: z.number().int().min(0).optional(),
  physicalImmune: z.boolean().optional(),
  inflictStatus: StatusConditionSchema.optional(),
  inflictChance: z.number().min(0).max(1).optional(),
  attackElement: ElementTypeSchema.optional(),
  dropItemIds: z.array(z.string()).default([]),
});

/** 預設角色 / 可招募傭兵範本 */
export const CharacterTemplateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  portraitAssetId: z.string().min(1),
  raceId: z.string().min(1),
  classId: z.string().min(1),
  level: z.number().int().min(1),
  stats: StatsSchema,
  skillIds: z.array(z.string()).default([]),
  spellIds: z.array(z.string()).default([]),
  startingItemIds: z.array(z.string()).default([]),
  hireCost: z.number().int().min(0).default(0),
});

/** 商店 / 服務定義 */
export const ShopDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum([
    'blacksmith',
    'tavern',
    'temple',
    'guild',
    'trainer',
    'training',
    'bank',
    'inn',
  ]),
  itemIds: z.array(z.string()).default([]),
  spellIds: z.array(z.string()).default([]),
  skillIds: z.array(z.string()).default([]),
  maxLevel: z.number().int().min(1).optional(),
  requiredItemId: z.string().optional(),
});

/** 裝備材質定義（參考魔法門三 22 種材質） */
export const MaterialDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  acMod: z.number().int(),
  hitMod: z.number().int(),
  dmgMod: z.number().int(),
  priceMultiplier: z.number().min(0.1).default(1),
});

/** 附魔元素系別（火 / 電 / 冷 / 酸毒 / 魔法） */
export const AffixElementTypeSchema = z.enum([
  'fire',
  'electric',
  'cold',
  'acid',
  'magic',
]);

/** 元素詞綴定義（每系 1~5 級） */
export const ElementAffixDefSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  element: AffixElementTypeSchema,
  tier: z.number().int().min(1).max(5),
  damageBonus: z.number().int().min(0),
  resistanceBonus: z.number().int().min(0).max(100),
  priceMultiplier: z.number().min(0.1).default(1),
});

/** 地格類型定義（野外移動時間、技能懲罰倍率、預設 2D 貼圖與預設 2D 圖示） */
export const TerrainDefSchema = z.object({
  id: FloorTypeSchema,
  name: z.string().min(1),
  baseMinutes: z.number().int().min(1).default(15),
  requiredSkillId: z.string().optional(),
  penaltyMultiplier: z.number().min(1).default(2),
  defaultTextureId: z.string().min(1).default('floor_stone'),
  defaultIconId: z.string().optional(),
});

/** 資料庫總表 */
export const DatabaseSchema = z.object({
  races: z.array(RaceDefSchema),
  classes: z.array(ClassDefSchema),
  skills: z.array(SkillDefSchema),
  spells: z.array(SpellDefSchema),
  items: z.array(ItemDefSchema),
  materials: z.array(MaterialDefSchema).default([]),
  elements: z.array(ElementAffixDefSchema).default([]),
  terrains: z.array(TerrainDefSchema).default([]),
  monsters: z.array(MonsterDefSchema),
  hirelings: z.array(CharacterTemplateSchema),
  shops: z.array(ShopDefSchema),
});
