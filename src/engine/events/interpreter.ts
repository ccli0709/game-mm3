import {
  formatItemInstanceName,
  rollRandomDatabaseItem,
  type Action,
  type Condition,
  type Database,
  type EdgeType,
  type EventData,
  type Facing,
  type QuestDef,
  type SaveState,
  type TriggerType,
} from '../../core/index.ts';
import { computeQuestProgress } from '../quests/tracker.ts';

/** 尋找指定座標與觸發器符合的事件（有條件的事件優先於無條件預設對話） */
export function findMatchingEvents(
  events: EventData[],
  save: SaveState,
  trigger: TriggerType,
  x: number,
  y: number,
  facing?: Facing,
  quests: QuestDef[] = [],
): EventData[] {
  const matched = events.filter((evt) => {
    if (evt.mapId !== save.mapId) return false;
    if (evt.x !== x || evt.y !== y) return false;
    if (evt.trigger !== trigger) return false;
    if (evt.facing && facing && evt.facing !== facing) return false;
    if (!evt.repeatable && save.triggeredEventIds.includes(evt.id)) return false;
    return checkConditions(evt.conditions, evt.conditionMode, save, quests);
  });

  if (trigger === 'on_interact' && matched.length > 1) {
    const maxConds = Math.max(...matched.map((e) => e.conditions.length));
    if (maxConds > 0) {
      return matched.filter((e) => e.conditions.length === maxConds);
    }
  }
  return matched;
}

export function checkConditions(
  conditions: Condition[],
  mode: 'all' | 'any',
  save: SaveState,
  quests: QuestDef[] = [],
): boolean {
  if (conditions.length === 0) return true;
  const questProgress =
    conditions.some((c) => c.type === 'quest_stage') && quests.length > 0
      ? computeQuestProgress(quests, save)
      : [];
  const evalOne = (c: Condition): boolean => {
    switch (c.type) {
      case 'flag_equals':
        return save.flags[c.flagKey] === c.value;
      case 'has_item':
        return save.party.some((m) =>
          m.inventory.some((slot) => slot.itemId === c.itemId),
        );
      case 'has_gold':
        return save.gold >= c.amount;
      case 'has_gems':
        return (save.gems ?? 0) >= c.amount;
      case 'has_skill':
        return save.party.some((m) => m.skillIds.includes(c.skillId));
      case 'quest_stage': {
        const entry = questProgress.find((q) => q.quest.id === c.questId);
        return entry ? entry.completedStages >= c.stageIndex : false;
      }
      case 'day_equals':
        return save.day === c.day;
      case 'day_modulo':
        return save.day % c.divisor === c.remainder;
    }
  };
  return mode === 'all' ? conditions.every(evalOne) : conditions.some(evalOne);
}

export interface PendingTeleport {
  mapId: string;
  x: number;
  y: number;
  facing?: Facing;
  confirmText: string;
}

export interface PendingPasswordPrompt {
  eventId: string;
  promptText: string;
  expectedPassword: string;
  successText?: string;
  wrongText?: string;
  onSuccessFlagKey?: string;
  onSuccessOpenEdge?: { mapId: string; x: number; y: number; edge: Facing };
  onSuccessTeleport?: {
    mapId: string;
    x: number;
    y: number;
    facing?: Facing;
  };
}

export interface EdgeUpdate {
  mapId: string;
  x: number;
  y: number;
  edge: Facing;
  edgeType: EdgeType;
}

export interface TileDamageUpdate {
  mapId: string;
  x: number;
  y: number;
  damage: number;
}

export interface EventExecutionEffect {
  dialogQueue: Array<{ speaker?: string; text: string }>;
  systemMessages: string[];
  combatRequest?: { monsterIds: string[]; initialDistance: number };
  edgeUpdates: EdgeUpdate[];
  tileDamageUpdates: TileDamageUpdate[];
  pendingTeleport?: PendingTeleport;
  pendingPassword?: PendingPasswordPrompt;
  openShopId?: string;
  remainingActions: Action[];
  nextSave: SaveState;
}

/** 執行一組 TCA 事件動作並回傳更新後的存檔與 UI 請求 */
export function executeEventActions(
  eventId: string,
  actions: Action[],
  save: SaveState,
  db?: Database,
): EventExecutionEffect {
  let nextSave: SaveState = {
    ...save,
    flags: { ...save.flags },
    triggeredEventIds: save.triggeredEventIds.includes(eventId)
      ? save.triggeredEventIds
      : [...save.triggeredEventIds, eventId],
    party: save.party.map((m) => ({ ...m, inventory: [...m.inventory] })),
  };

  const dialogQueue: Array<{ speaker?: string; text: string }> = [];
  const systemMessages: string[] = [];
  const edgeUpdates: EdgeUpdate[] = [];
  const tileDamageUpdates: TileDamageUpdate[] = [];
  let combatRequest: { monsterIds: string[]; initialDistance: number } | undefined;
  let pendingTeleport: PendingTeleport | undefined;
  let pendingPassword: PendingPasswordPrompt | undefined;
  let openShopId: string | undefined;
  let remainingActions: Action[] = [];

  for (let i = 0; i < actions.length; i++) {
    const action = actions[i];
    switch (action.type) {
      case 'show_dialog':
        dialogQueue.push({ speaker: action.speaker, text: action.text });
        remainingActions = actions.slice(i + 1);
        return {
          dialogQueue,
          systemMessages,
          combatRequest,
          edgeUpdates,
          tileDamageUpdates,
          pendingTeleport,
          pendingPassword,
          openShopId,
          remainingActions,
          nextSave,
        };
      case 'set_flag':
        nextSave.flags[action.flagKey] = action.value;
        break;
      case 'give_item': {
        const receiver = nextSave.party.find((m) => m.inventory.length < 18);
        if (receiver) {
          receiver.inventory.push({ itemId: action.itemId, equipped: false });
        }
        break;
      }
      case 'give_random_items': {
        if (!db) break;
        const min = Math.max(1, action.minCount);
        const max = Math.max(min, action.maxCount);
        const count = min + Math.floor(Math.random() * (max - min + 1));
        const gainedNames: string[] = [];
        for (let k = 0; k < count; k++) {
          const receiver = nextSave.party.find((m) => m.inventory.length < 18);
          if (!receiver) break;
          const rolled = rollRandomDatabaseItem(db, action.rarity);
          if (!rolled) break;
          receiver.inventory.push(rolled.slot);
          gainedNames.push(formatItemInstanceName(rolled.item, rolled.slot, db));
        }
        if (gainedNames.length > 0) {
          systemMessages.push(`獲得隨機物品：${gainedNames.join('、')}！`);
        } else {
          systemMessages.push('隊伍背包已滿，無法拾取更多物品！');
        }
        break;
      }
      case 'remove_item': {
        for (const member of nextSave.party) {
          const idx = member.inventory.findIndex((s) => s.itemId === action.itemId);
          if (idx !== -1) {
            member.inventory.splice(idx, 1);
            break;
          }
        }
        break;
      }
      case 'modify_gold':
        nextSave.gold = Math.max(0, nextSave.gold + action.amount);
        break;
      case 'modify_gems':
        nextSave.gems = Math.max(0, (nextSave.gems ?? 0) + action.amount);
        break;
      case 'teleport':
        if (action.confirmText && action.confirmText.trim().length > 0) {
          pendingTeleport = {
            mapId: action.mapId,
            x: action.x,
            y: action.y,
            facing: action.facing,
            confirmText: action.confirmText.trim(),
          };
        } else {
          nextSave.mapId = action.mapId;
          nextSave.position = {
            x: action.x,
            y: action.y,
            facing: action.facing ?? nextSave.position.facing,
          };
        }
        break;
      case 'open_edge':
        edgeUpdates.push({
          mapId: action.mapId,
          x: action.x,
          y: action.y,
          edge: action.edge,
          edgeType: 'door',
        });
        break;
      case 'toggle_edges':
        for (const t of action.targets) {
          edgeUpdates.push({
            mapId: t.mapId,
            x: t.x,
            y: t.y,
            edge: t.edge,
            edgeType: t.edgeType,
          });
        }
        break;
      case 'set_tile_damage':
        tileDamageUpdates.push({
          mapId: action.mapId,
          x: action.x,
          y: action.y,
          damage: action.damage,
        });
        break;
      case 'start_combat':
        combatRequest = {
          monsterIds: action.monsterIds,
          initialDistance: action.initialDistance,
        };
        break;
      case 'open_shop':
        openShopId = action.shopId;
        break;
      case 'prompt_password':
        pendingPassword = {
          eventId,
          promptText: action.promptText,
          expectedPassword: action.expectedPassword,
          successText: action.successText,
          wrongText: action.wrongText,
          onSuccessFlagKey: action.onSuccessFlagKey,
          onSuccessOpenEdge: action.onSuccessOpenEdge,
          onSuccessTeleport: action.onSuccessTeleport,
        };
        break;
    }
  }

  return {
    dialogQueue,
    systemMessages,
    combatRequest,
    edgeUpdates,
    tileDamageUpdates,
    pendingTeleport,
    pendingPassword,
    openShopId,
    remainingActions,
    nextSave,
  };
}
