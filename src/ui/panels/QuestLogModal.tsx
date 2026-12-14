import type { QuestDef, SaveState } from '../../core/index.ts';
import { computeQuestProgress } from '../../engine/index.ts';
import { DevComponentTag } from '../DevComponentTag.tsx';

interface QuestLogModalProps {
  quests: QuestDef[];
  save: SaveState;
  onClose: () => void;
}

export function QuestLogModal({ quests, save, onClose }: QuestLogModalProps) {
  const progressList = computeQuestProgress(quests, save).filter(
    (entry) => entry.isUnlocked,
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <DevComponentTag name="QuestLogModal.tsx" corner="bottom-left" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0, color: '#d4af37' }}>任務日誌</h3>
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>

        {progressList.length === 0 ? (
          <p style={{ color: '#9aa3b2' }}>目前沒有任何已解鎖的任務紀錄。</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {progressList.map(
              ({
                quest,
                completedStages,
                isCompleted,
                currentStage,
                currentStageText,
              }) => (
                <div
                  key={quest.id}
                  className="panel-box"
                  style={{ marginLeft: quest.parentQuestId ? 18 : 0 }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 700,
                    }}
                  >
                    <span>
                      {quest.parentQuestId ? '↳ ' : ''}[
                      {quest.category === 'main' ? '主線' : '支線'}] {quest.title}
                    </span>
                    <span style={{ color: isCompleted ? '#4ade80' : '#d4af37' }}>
                      {completedStages} / {quest.stages.length}
                    </span>
                  </div>
                  <p style={{ fontSize: 12, color: '#9aa3b2', margin: '6px 0' }}>
                    {quest.summary}
                  </p>
                  <div style={{ fontSize: 13, color: '#e6e2d8' }}>
                    目前目標：{currentStageText}
                  </div>
                  {!isCompleted && currentStage?.mapId && currentStage.targetPos && (
                    <div style={{ fontSize: 11, color: '#fbbf24', marginTop: 4 }}>
                      ★ 目標座標：{currentStage.mapId} ({currentStage.targetPos.x},{' '}
                      {currentStage.targetPos.y})
                    </div>
                  )}
                </div>
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}
