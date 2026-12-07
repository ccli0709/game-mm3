import { z } from 'zod';
import { FacingSchema } from './common.ts';
import { EdgeTypeSchema } from './map.ts';

/** 事件觸發類型 */
export const TriggerTypeSchema = z.enum([
  'on_step',
  'on_interact',
  'on_facing_wall',
  'on_monster_defeat',
]);

/** 事件條件 */
export const ConditionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('flag_equals'),
    flagKey: z.string().min(1),
    value: z.union([z.boolean(), z.number(), z.string()]),
  }),
  z.object({
    type: z.literal('has_item'),
    itemId: z.string().min(1),
  }),
  z.object({
    type: z.literal('has_gold'),
    amount: z.number().int().min(0),
  }),
  z.object({
    type: z.literal('has_gems'),
    amount: z.number().int().min(0),
  }),
  z.object({
    type: z.literal('has_skill'),
    skillId: z.string().min(1),
  }),
  z.object({
    type: z.literal('quest_stage'),
    questId: z.string().min(1),
    stageIndex: z.number().int().min(0),
  }),
  z.object({
    type: z.literal('day_equals'),
    day: z.number().int().min(1),
  }),
  z.object({
    type: z.literal('day_modulo'),
    divisor: z.number().int().min(1),
    remainder: z.number().int().min(0),
  }),
]);

/** 事件動作 */
export const ActionSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('show_dialog'),
    speaker: z.string().optional(),
    text: z.string().min(1),
  }),
  z.object({
    type: z.literal('set_flag'),
    flagKey: z.string().min(1),
    value: z.union([z.boolean(), z.number(), z.string()]),
  }),
  z.object({
    type: z.literal('give_item'),
    itemId: z.string().min(1),
  }),
  z.object({
    type: z.literal('give_random_items'),
    minCount: z.number().int().min(1).default(1),
    maxCount: z.number().int().min(1).default(3),
    rarity: z.number().int().min(0).max(100).default(30),
  }),
  z.object({
    type: z.literal('remove_item'),
    itemId: z.string().min(1),
  }),
  z.object({
    type: z.literal('modify_gold'),
    amount: z.number().int(),
  }),
  z.object({
    type: z.literal('modify_gems'),
    amount: z.number().int(),
  }),
  z.object({
    type: z.literal('teleport'),
    mapId: z.string().min(1),
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    facing: FacingSchema.optional(),
    confirmText: z.string().optional(),
  }),
  z.object({
    type: z.literal('open_edge'),
    mapId: z.string().min(1),
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    edge: FacingSchema,
  }),
  z.object({
    type: z.literal('start_combat'),
    monsterIds: z.array(z.string().min(1)).min(1),
    initialDistance: z.number().int().min(0).default(1),
  }),
  z.object({
    type: z.literal('open_shop'),
    shopId: z.string().min(1),
  }),
  z.object({
    type: z.literal('prompt_password'),
    promptText: z.string().min(1),
    expectedPassword: z.string().min(1),
    successText: z.string().optional(),
    wrongText: z.string().optional(),
    onSuccessFlagKey: z.string().optional(),
    onSuccessOpenEdge: z
      .object({
        mapId: z.string().min(1),
        x: z.number().int().min(0),
        y: z.number().int().min(0),
        edge: FacingSchema,
      })
      .optional(),
    onSuccessTeleport: z
      .object({
        mapId: z.string().min(1),
        x: z.number().int().min(0),
        y: z.number().int().min(0),
        facing: FacingSchema.optional(),
      })
      .optional(),
  }),
  z.object({
    type: z.literal('toggle_edges'),
    targets: z
      .array(
        z.object({
          mapId: z.string().min(1),
          x: z.number().int().min(0),
          y: z.number().int().min(0),
          edge: FacingSchema,
          edgeType: EdgeTypeSchema,
        }),
      )
      .min(1),
  }),
  z.object({
    type: z.literal('set_tile_damage'),
    mapId: z.string().min(1),
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    damage: z.number().int().min(0),
  }),
]);

/** 地圖事件定義（TCA 模型） */
export const EventDataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  mapId: z.string().min(1),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  facing: FacingSchema.optional(),
  spriteAssetId: z.string().optional(),
  trigger: TriggerTypeSchema,
  repeatable: z.boolean().default(false),
  conditionMode: z.enum(['all', 'any']).default('all'),
  conditions: z.array(ConditionSchema).default([]),
  actions: z.array(ActionSchema).min(1),
});
