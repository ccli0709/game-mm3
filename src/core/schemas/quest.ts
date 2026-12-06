import { z } from 'zod';

/** 任務階段定義 */
export const QuestStageSchema = z.object({
  index: z.number().int().min(0),
  description: z.string().min(1),
  requiredFlagKey: z.string().min(1),
  requiredFlagValue: z.union([z.boolean(), z.number(), z.string()]),
});

/** 任務定義 */
export const QuestDefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(['main', 'side']),
  summary: z.string(),
  stages: z.array(QuestStageSchema).min(1),
});
