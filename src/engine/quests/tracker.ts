import type { QuestDef, SaveState } from '../../core/index.ts';

export interface QuestProgressView {
  quest: QuestDef;
  completedStages: number;
  isCompleted: boolean;
  currentStageText: string;
}

/** 依據目前存檔的 flags 推導所有任務進度 */
export function computeQuestProgress(
  quests: QuestDef[],
  save: SaveState,
): QuestProgressView[] {
  return quests.map((quest) => {
    let completedStages = 0;
    for (const stage of quest.stages) {
      if (save.flags[stage.requiredFlagKey] === stage.requiredFlagValue) {
        completedStages++;
      } else {
        break;
      }
    }
    const isCompleted = completedStages >= quest.stages.length;
    const currentStage =
      quest.stages[Math.min(completedStages, quest.stages.length - 1)];

    return {
      quest,
      completedStages,
      isCompleted,
      currentStageText: isCompleted ? '（已完成）' : currentStage.description,
    };
  });
}
