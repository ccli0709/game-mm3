import assert from 'node:assert/strict';
import test from 'node:test';
import type { EventData, QuestDef, SaveState } from '../../core/index.ts';
import { computeQuestProgress } from './tracker.ts';
import { findMatchingEvents } from '../events/interpreter.ts';

function makeSave(flags: Record<string, boolean | number | string> = {}): SaveState {
  return {
    mapId: 'town_1',
    position: { x: 5, y: 5, facing: 'N' },
    gold: 100,
    gems: 0,
    bank: { gold: 0, gems: 0 },
    food: 10,
    day: 1,
    timeMinutes: 480,
    party: [
      {
        id: 'p1',
        name: '亞瑟',
        portraitAssetId: 'portrait_knight',
        raceId: 'human',
        classId: 'knight',
        isHireling: false,
        level: 1,
        xp: 0,
        hp: { current: 20, max: 20 },
        sp: { current: 0, max: 0 },
        stats: {
          might: 12,
          intelligence: 10,
          personality: 10,
          endurance: 12,
          speed: 10,
          accuracy: 10,
          luck: 10,
        },
        status: 'normal',
        skillIds: [],
        spellIds: [],
        inventory: [],
      },
    ],
    flags,
    triggeredEventIds: [],
    exploredTiles: {},
    activeBuffs: { light: false, levitate: false, walkOnWater: false },
    weather: { condition: 'sunny', foggy: false },
  };
}

test('computeQuestProgress 應依 prerequisiteQuestIds 解鎖次子任務', () => {
  const quests: QuestDef[] = [
    {
      id: 'q1',
      title: '主任務',
      category: 'main',
      summary: '第一步',
      prerequisiteQuestIds: [],
      stages: [
        {
          index: 0,
          description: '找到長老',
          requiredFlagKey: 'met_elder',
          requiredFlagValue: true,
        },
      ],
    },
    {
      id: 'q2',
      title: '子任務',
      category: 'main',
      summary: '第二步',
      parentQuestId: 'q1',
      prerequisiteQuestIds: ['q1'],
      stages: [
        {
          index: 0,
          description: '清理地窖',
          requiredFlagKey: 'cellar_clear',
          requiredFlagValue: true,
        },
      ],
    },
  ];

  const before = computeQuestProgress(quests, makeSave({}));
  assert.equal(before[0].isUnlocked, true);
  assert.equal(before[0].isCompleted, false);
  assert.equal(before[1].isUnlocked, false);

  const after = computeQuestProgress(quests, makeSave({ met_elder: true }));
  assert.equal(after[0].isCompleted, true);
  assert.equal(after[1].isUnlocked, true);
  assert.equal(after[1].currentStage?.requiredFlagKey, 'cellar_clear');
});

test('findMatchingEvents 應評估 quest_stage 並優先執行帶條件之 NPC 對話', () => {
  const quests: QuestDef[] = [
    {
      id: 'q1',
      title: '主任務',
      category: 'main',
      summary: '測試',
      prerequisiteQuestIds: [],
      stages: [
        {
          index: 0,
          description: '對話',
          requiredFlagKey: 'q1_done',
          requiredFlagValue: true,
        },
      ],
    },
  ];

  const events: EventData[] = [
    {
      id: 'evt_default',
      name: '預設對話',
      mapId: 'town_1',
      x: 5,
      y: 5,
      trigger: 'on_interact',
      repeatable: true,
      conditionMode: 'all',
      conditions: [],
      actions: [{ type: 'show_dialog', speaker: '長老', text: '快去完成任務。' }],
    },
    {
      id: 'evt_done',
      name: '完成後對話',
      mapId: 'town_1',
      x: 5,
      y: 5,
      trigger: 'on_interact',
      repeatable: true,
      conditionMode: 'all',
      conditions: [{ type: 'quest_stage', questId: 'q1', stageIndex: 1 }],
      actions: [{ type: 'show_dialog', speaker: '長老', text: '幹得好！' }],
    },
  ];

  const m1 = findMatchingEvents(events, makeSave({}), 'on_interact', 5, 5, 'N', quests);
  assert.deepEqual(m1.map((e) => e.id), ['evt_default']);

  const m2 = findMatchingEvents(
    events,
    makeSave({ q1_done: true }),
    'on_interact',
    5,
    5,
    'N',
    quests,
  );
  assert.deepEqual(m2.map((e) => e.id), ['evt_done']);
});
