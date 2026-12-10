import { z } from 'zod';
import { PositionSchema } from './common.ts';

/** 地格邊界類型（牆面 / 門 / 暗門） */
export const EdgeTypeSchema = z.enum([
  'none',
  'wall',
  'door',
  'locked_door',
  'secret_door',
]);

/** 地板類型 */
export const FloorTypeSchema = z.enum([
  'grass',
  'stone',
  'desert',
  'water',
  'lava',
  'forest',
  'mountain',
  'pit',
  'spinner',
  'teleporter',
]);

/** 地圖類型 */
export const MapTypeSchema = z.enum(['outdoor', 'town', 'dungeon']);

/** 傳送目標 */
export const TeleportTargetSchema = z.object({
  mapId: z.string().min(1),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

/** 單一地格資料 */
export const TileDataSchema = z.object({
  floorType: FloorTypeSchema,
  floorTextureId: z.string().min(1),
  wallTextureId: z.string().min(1),
  edges: z.object({
    N: EdgeTypeSchema,
    E: EdgeTypeSchema,
    S: EdgeTypeSchema,
    W: EdgeTypeSchema,
  }),
  requiredSkillId: z.string().optional(),
  damageOnStep: z.number().int().min(0).optional(),
  impassable: z.boolean().optional(),
  teleportTarget: TeleportTargetSchema.optional(),
});

/** 怪物生成點 */
export const MonsterSpawnSchema = z.object({
  id: z.string().min(1),
  position: PositionSchema,
  monsterIds: z.array(z.string().min(1)).min(1),
  respawnable: z.boolean().default(false),
});

/** 地圖資料 */
export const MapDataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: MapTypeSchema,
  width: z.number().int().min(1).max(64),
  height: z.number().int().min(1).max(64),
  ambientLight: z.number().min(0).max(1).default(1),
  worldCoord: z
    .object({
      gx: z.number().int(),
      gy: z.number().int(),
    })
    .optional(),
  tiles: z.array(z.array(TileDataSchema)),
  spawns: z.array(MonsterSpawnSchema).default([]),
});
