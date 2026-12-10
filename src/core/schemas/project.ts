import { z } from 'zod';
import { FacingSchema } from './common.ts';
import { DatabaseSchema } from './database.ts';
import { MapDataSchema } from './map.ts';
import { EventDataSchema } from './event.ts';
import { QuestDefSchema } from './quest.ts';

/** 自訂上傳素材 Metadata（預留擴充） */
export const CustomAssetMetaSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(['wall', 'floor', 'monster', 'portrait', 'item']),
  dataUrl: z.string().min(1),
});

/** 專案中繼資料與規則開關 */
export const ProjectMetaSchema = z.object({
  version: z.string().min(1),
  title: z.string().min(1),
  author: z.string().default('創作者'),
  startMapId: z.string().min(1),
  startPosition: z.object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    facing: FacingSchema,
  }),
  rules: z.object({
    requireFoodOnRest: z.boolean().default(true),
    enableDurability: z.boolean().default(false),
    showComponentTags: z.boolean().default(false),
  }),
});

/** 完整專案檔結構（.mm3proj.json） */
export const ProjectDataSchema = z.object({
  meta: ProjectMetaSchema,
  database: DatabaseSchema,
  maps: z.array(MapDataSchema).min(1),
  events: z.array(EventDataSchema).default([]),
  quests: z.array(QuestDefSchema).default([]),
  assets: z.object({
    customTextures: z.array(CustomAssetMetaSchema).default([]),
  }),
});
