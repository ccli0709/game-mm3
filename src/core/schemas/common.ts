import { z } from 'zod';

/** 方位：北 / 東 / 南 / 西 */
export const FacingSchema = z.enum(['N', 'E', 'S', 'W']);

/** 地圖座標 */
export const PositionSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

/** 遊戲七大主屬性 */
export const StatsSchema = z.object({
  might: z.number().int().min(1),
  intelligence: z.number().int().min(1),
  personality: z.number().int().min(1),
  endurance: z.number().int().min(1),
  speed: z.number().int().min(1),
  accuracy: z.number().int().min(1),
  luck: z.number().int().min(1),
});

/** 資源池（HP / SP 等） */
export const ResourcePoolSchema = z.object({
  current: z.number().int().min(0),
  max: z.number().int().min(0),
});

/** 異常狀態 */
export const StatusConditionSchema = z.enum([
  'normal',
  'poisoned',
  'asleep',
  'paralyzed',
  'unconscious',
  'dead',
]);
