import type { z } from 'zod';
import type {
  ActionSchema,
  AffixElementTypeSchema,
  CharacterTemplateSchema,
  ClassDefSchema,
  ConditionSchema,
  CustomAssetMetaSchema,
  DatabaseSchema,
  EdgeTypeSchema,
  ElementAffixDefSchema,
  ElementTypeSchema,
  EventDataSchema,
  FacingSchema,
  FloorTypeSchema,
  InventorySlotSchema,
  ItemDefSchema,
  MapDataSchema,
  MaterialDefSchema,
  MonsterDefSchema,
  MonsterSpawnSchema,
  PartyMemberSchema,
  PositionSchema,
  ProjectDataSchema,
  QuestDefSchema,
  QuestStageSchema,
  RaceDefSchema,
  SaveStateSchema,
  ShopDefSchema,
  SkillDefSchema,
  SpellDefSchema,
  StatsSchema,
  StatusConditionSchema,
  TerrainDefSchema,
  TileDataSchema,
  TriggerTypeSchema,
  WeatherStateSchema,
} from '../schemas/index.ts';

export type Facing = z.infer<typeof FacingSchema>;
export type Position = z.infer<typeof PositionSchema>;
export type Stats = z.infer<typeof StatsSchema>;
export type StatusCondition = z.infer<typeof StatusConditionSchema>;
export type ElementType = z.infer<typeof ElementTypeSchema>;
export type AffixElementType = z.infer<typeof AffixElementTypeSchema>;

export type RaceDef = z.infer<typeof RaceDefSchema>;
export type ClassDef = z.infer<typeof ClassDefSchema>;
export type SkillDef = z.infer<typeof SkillDefSchema>;
export type SpellDef = z.infer<typeof SpellDefSchema>;
export type ItemDef = z.infer<typeof ItemDefSchema>;
export type MaterialDef = z.infer<typeof MaterialDefSchema>;
export type ElementAffixDef = z.infer<typeof ElementAffixDefSchema>;
export type TerrainDef = z.infer<typeof TerrainDefSchema>;
export type MonsterDef = z.infer<typeof MonsterDefSchema>;
export type CharacterTemplate = z.infer<typeof CharacterTemplateSchema>;
export type ShopDef = z.infer<typeof ShopDefSchema>;
export type Database = z.infer<typeof DatabaseSchema>;

export type EdgeType = z.infer<typeof EdgeTypeSchema>;
export type FloorType = z.infer<typeof FloorTypeSchema>;
export type TileData = z.infer<typeof TileDataSchema>;
export type MonsterSpawn = z.infer<typeof MonsterSpawnSchema>;
export type MapData = z.infer<typeof MapDataSchema>;

export type TriggerType = z.infer<typeof TriggerTypeSchema>;
export type Condition = z.infer<typeof ConditionSchema>;
export type Action = z.infer<typeof ActionSchema>;
export type EventData = z.infer<typeof EventDataSchema>;

export type QuestStage = z.infer<typeof QuestStageSchema>;
export type QuestDef = z.infer<typeof QuestDefSchema>;

export type CustomAssetMeta = z.infer<typeof CustomAssetMetaSchema>;
export type ProjectData = z.infer<typeof ProjectDataSchema>;

export type InventorySlot = z.infer<typeof InventorySlotSchema>;
export type PartyMember = z.infer<typeof PartyMemberSchema>;
export type WeatherState = z.infer<typeof WeatherStateSchema>;
export type SaveState = z.infer<typeof SaveStateSchema>;
