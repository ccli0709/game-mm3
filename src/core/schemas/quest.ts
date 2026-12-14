import { z } from 'zod';

const QuestCoordSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
});

/** 任務階段定義 */
export const QuestStageSchema = z.object({
  index: z.number().int().min(0),
  description: z.string().min(1),
  requiredFlagKey: z.string().min(1),
  requiredFlagValue: z.union([z.boolean(), z.number(), z.string()]),
  mapId: z.string().optional(),
  targetPos: QuestCoordSchema.optional(),
});

/** 任務定義（支援子任務樹狀階層、前置任務鏈與地圖發起座標） */
export const QuestDefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(['main', 'side']),
  summary: z.string(),
  parentQuestId: z.string().optional(),
  prerequisiteQuestIds: z.array(z.string()).default([]),
  giverMapId: z.string().optional(),
  giverPos: QuestCoordSchema.optional(),
  stages: z.array(QuestStageSchema).min(1),
});
