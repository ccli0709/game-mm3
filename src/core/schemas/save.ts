import { z } from 'zod';
import {
  FacingSchema,
  ResistancesSchema,
  ResourcePoolSchema,
  StatsSchema,
  StatusConditionSchema,
} from './common.ts';

/** 背包道具實例（上限 18 格） */
export const InventorySlotSchema = z.object({
  itemId: z.string().min(1),
  equipped: z.boolean().default(false),
  durability: z.number().int().min(0).optional(),
  materialId: z.string().optional(),
  elementId: z.string().optional(),
});

/** 隊伍成員實例 */
export const PartyMemberSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  portraitAssetId: z.string().min(1),
  raceId: z.string().min(1),
  classId: z.string().min(1),
  isHireling: z.boolean().default(false),
  level: z.number().int().min(1),
  xp: z.number().int().min(0),
  hp: ResourcePoolSchema,
  sp: ResourcePoolSchema,
  stats: StatsSchema,
  resistances: ResistancesSchema.optional(),
  status: StatusConditionSchema.default('normal'),
  skillIds: z.array(z.string()).default([]),
  spellIds: z.array(z.string()).default([]),
  inventory: z.array(InventorySlotSchema).max(18).default([]),
});

/** 每日天氣狀態（城鎮與野外地圖適用） */
export const WeatherStateSchema = z.object({
  condition: z.enum(['sunny', 'cloudy', 'rainy']).default('sunny'),
  foggy: z.boolean().default(false),
});

/** 遊戲存檔狀態 */
export const SaveStateSchema = z.object({
  mapId: z.string().min(1),
  position: z.object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    facing: FacingSchema,
  }),
  gold: z.number().int().min(0),
  gems: z.number().int().min(0).default(0),
  bank: z
    .object({
      gold: z.number().int().min(0).default(0),
      gems: z.number().int().min(0).default(0),
    })
    .default({ gold: 0, gems: 0 }),
  food: z.number().int().min(0),
  day: z.number().int().min(1),
  timeMinutes: z.number().int().min(0).max(1439).default(480),
  party: z.array(PartyMemberSchema).min(1).max(6),
  flags: z.record(z.string(), z.union([z.boolean(), z.number(), z.string()])),
  triggeredEventIds: z.array(z.string()).default([]),
  exploredTiles: z.record(z.string(), z.array(z.string())).default({}),
  lloydsBeacon: z
    .object({
      mapId: z.string().min(1),
      x: z.number().int().min(0),
      y: z.number().int().min(0),
      facing: FacingSchema,
    })
    .optional(),
  activeBuffs: z
    .object({
      light: z.boolean().default(false),
      levitate: z.boolean().default(false),
      walkOnWater: z.boolean().default(false),
    })
    .optional(),
  weather: WeatherStateSchema.optional(),
});
