import type { QuestDef, QuestStage, SaveState } from '../../core/index.ts';

export interface QuestProgressView {
  quest: QuestDef;
  completedStages: number;
  isCompleted: boolean;
  isUnlocked: boolean;
  currentStage?: QuestStage;
  currentStageText: string;
}

/** 依據目前存檔的 flags 推導所有任務進度與前置解鎖狀態 */
export function computeQuestProgress(
  quests: QuestDef[],
  save: SaveState,
): QuestProgressView[] {
  const completedCountById = new Map<string, number>();
  const completedById = new Map<string, boolean>();

  for (const quest of quests) {
    let completedStages = 0;
    for (const stage of quest.stages) {
      if (save.flags[stage.requiredFlagKey] === stage.requiredFlagValue) {
        completedStages++;
      } else {
        break;
      }
    }
    completedCountById.set(quest.id, completedStages);
    completedById.set(quest.id, completedStages >= quest.stages.length);
  }

  return quests.map((quest) => {
    const completedStages = completedCountById.get(quest.id) ?? 0;
    const isCompleted = completedById.get(quest.id) ?? false;
    const prereqs = quest.prerequisiteQuestIds ?? [];
    const isUnlocked =
      prereqs.length === 0 || prereqs.every((id) => completedById.get(id) === true);
    const currentStage = isCompleted
      ? undefined
      : quest.stages[Math.min(completedStages, quest.stages.length - 1)];

    return {
      quest,
      completedStages,
      isCompleted,
      isUnlocked,
      currentStage,
      currentStageText: isCompleted ? '（已完成）' : currentStage?.description ?? '',
    };
  });
}
