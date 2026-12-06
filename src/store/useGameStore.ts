import { create } from 'zustand';
import type { Facing, ProjectData, SaveState } from '../core/index.ts';
import { createStarterProject, createStarterSaveState } from '../data/index.ts';
import {
  advanceTurn,
  computeExploredTiles,
  createCombatState,
  executeEventActions,
  findMatchingEvents,
  performEnemyTurn,
  performPartyAttack,
  performPartySpell,
  tryMoveInDirection,
  turnLeft,
  turnRight,
  type CombatState,
} from '../engine/index.ts';

export type AppMode = 'play' | 'editor';

interface DialogEntry {
  speaker?: string;
  text: string;
}

interface GameStoreState {
  mode: AppMode;
  project: ProjectData;
  save: SaveState;
  combat: CombatState | null;
  dialogQueue: DialogEntry[];
  defeatedSpawnIds: string[];
  systemMessage: string | null;

  setMode: (mode: AppMode) => void;
  turn: (dir: 'left' | 'right') => void;
  move: (dir: 'forward' | 'backward' | 'strafeLeft' | 'strafeRight') => void;
  interact: () => void;
  restParty: () => void;
  dismissDialog: () => void;
  clearSystemMessage: () => void;

  combatAttack: (targetEnemyId: string, mode: 'melee' | 'ranged') => void;
  combatCastSpell: (spellId: string, targetId?: string) => void;
  combatDefend: () => void;
  combatRetreat: () => void;
  closeCombatResult: () => void;
  resetGame: () => void;
}

const initialProject = createStarterProject();
const initialSave = createStarterSaveState(initialProject);

function resolveMoveFacing(facing: Facing, dir: 'forward' | 'backward' | 'strafeLeft' | 'strafeRight'): Facing {
  switch (dir) {
    case 'forward':
      return facing;
    case 'backward':
      return turnRight(turnRight(facing));
    case 'strafeLeft':
      return turnLeft(facing);
    case 'strafeRight':
      return turnRight(facing);
  }
}

/** 連續結算所有敵人回合直到輪到我方或戰鬥結束 */
function processEnemyTurns(combat: CombatState, save: SaveState): { combat: CombatState; save: SaveState } {
  let currentCombat = combat;
  let currentParty = save.party;

  let guard = 0;
  while (
    currentCombat.result === 'ongoing' &&
    currentCombat.turnQueue[currentCombat.currentTurnIndex]?.kind === 'enemy' &&
    guard < 32
  ) {
    guard++;
    const actor = currentCombat.turnQueue[currentCombat.currentTurnIndex];
    const res = performEnemyTurn(currentCombat, actor.id, currentParty);
    currentCombat = res.combat;
    currentParty = res.party;
    if (currentCombat.result === 'ongoing') {
      currentCombat = advanceTurn(currentCombat, currentParty);
    }
  }

  return {
    combat: currentCombat,
    save: { ...save, party: currentParty },
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  mode: 'play',
  project: initialProject,
  save: initialSave,
  combat: null,
  dialogQueue: [],
  defeatedSpawnIds: [],
  systemMessage: '歡迎來到湧泉鎮！使用 W/Q/S/E 移動轉向、A/D 平移，空白鍵互動。',

  setMode: (mode) => set({ mode }),

  turn: (dir) => {
    const { combat, dialogQueue, save } = get();
    if (combat || dialogQueue.length > 0) return;
    const nextFacing = dir === 'left' ? turnLeft(save.position.facing) : turnRight(save.position.facing);
    const map = get().project.maps.find((m) => m.id === save.mapId);
    const explored = map
      ? computeExploredTiles(map, save.position, nextFacing, save.exploredTiles[save.mapId] ?? [])
      : save.exploredTiles[save.mapId] ?? [];

    set({
      save: {
        ...save,
        position: { ...save.position, facing: nextFacing },
        exploredTiles: { ...save.exploredTiles, [save.mapId]: explored },
      },
      systemMessage: null,
    });
  },

  move: (dir) => {
    const { combat, dialogQueue, project, save, defeatedSpawnIds } = get();
    if (combat || dialogQueue.length > 0) return;

    const map = project.maps.find((m) => m.id === save.mapId);
    if (!map) return;

    const moveFacing = resolveMoveFacing(save.position.facing, dir);
    const result = tryMoveInDirection(map, save.position, moveFacing, save.party);
    if (!result.moved) {
      set({ systemMessage: result.blockedReason ?? '無法前進。' });
      return;
    }

    const explored = computeExploredTiles(
      map,
      result.position,
      save.position.facing,
      save.exploredTiles[save.mapId] ?? [],
    );

    let nextSave: SaveState = {
      ...save,
      position: { ...result.position, facing: save.position.facing },
      exploredTiles: { ...save.exploredTiles, [save.mapId]: explored },
    };

    // 檢查是否踩到怪物生成點（距離 1 格進入遠距階段或同格觸發）
    const spawn = map.spawns.find(
      (s) =>
        !defeatedSpawnIds.includes(s.id) &&
        Math.abs(s.position.x - result.position.x) +
          Math.abs(s.position.y - result.position.y) <=
          1,
    );

    if (spawn) {
      const dist =
        spawn.position.x === result.position.x &&
        spawn.position.y === result.position.y
          ? 0
          : 1;
      const newCombat = createCombatState(
        spawn.monsterIds,
        project.database,
        nextSave.party,
        dist,
        spawn.id,
      );
      const resolved = processEnemyTurns(newCombat, nextSave);
      set({
        save: resolved.save,
        combat: resolved.combat,
        systemMessage: null,
      });
      return;
    }

    // 檢查 on_step 事件
    const matched = findMatchingEvents(
      project.events,
      nextSave,
      'on_step',
      result.position.x,
      result.position.y,
    );

    let nextDialogs: DialogEntry[] = [];
    let nextProject = project;
    let nextCombat: CombatState | null = null;

    for (const evt of matched) {
      const effect = executeEventActions(evt.id, evt.actions, nextSave);
      nextSave = effect.nextSave;
      nextDialogs = [...nextDialogs, ...effect.dialogQueue];
      if (effect.combatRequest) {
        nextCombat = createCombatState(
          effect.combatRequest.monsterIds,
          nextProject.database,
          nextSave.party,
          effect.combatRequest.initialDistance,
        );
      }
    }

    set({
      project: nextProject,
      save: nextSave,
      dialogQueue: nextDialogs,
      combat: nextCombat,
      systemMessage: null,
    });
  },

  interact: () => {
    const { combat, dialogQueue, project, save } = get();
    if (combat) return;
    if (dialogQueue.length > 0) {
      get().dismissDialog();
      return;
    }

    const matched = findMatchingEvents(
      project.events,
      save,
      'on_interact',
      save.position.x,
      save.position.y,
      save.position.facing,
    );

    if (matched.length === 0) {
      set({ systemMessage: '前方沒有特別的機關或人物。' });
      return;
    }

    let nextSave = save;
    let nextDialogs: DialogEntry[] = [];
    let nextMaps = [...project.maps];

    for (const evt of matched) {
      const effect = executeEventActions(evt.id, evt.actions, nextSave);
      nextSave = effect.nextSave;
      nextDialogs = [...nextDialogs, ...effect.dialogQueue];

      for (const edgeChange of effect.openEdges) {
        nextMaps = nextMaps.map((m) => {
          if (m.id !== edgeChange.mapId) return m;
          const tiles = m.tiles.map((row, ry) =>
            row.map((tile, rx) => {
              if (rx !== edgeChange.x || ry !== edgeChange.y) return tile;
              return {
                ...tile,
                edges: { ...tile.edges, [edgeChange.edge]: 'door' as const },
              };
            }),
          );
          return { ...m, tiles };
        });
      }
    }

    // 若傳送至新地圖，更新探索格
    const newMap = nextMaps.find((m) => m.id === nextSave.mapId);
    if (newMap) {
      const explored = computeExploredTiles(
        newMap,
        nextSave.position,
        nextSave.position.facing,
        nextSave.exploredTiles[nextSave.mapId] ?? [],
      );
      nextSave = {
        ...nextSave,
        exploredTiles: { ...nextSave.exploredTiles, [nextSave.mapId]: explored },
      };
    }

    set({
      project: { ...project, maps: nextMaps },
      save: nextSave,
      dialogQueue: nextDialogs,
      systemMessage: null,
    });
  },

  restParty: () => {
    const { combat, project, save } = get();
    if (combat) return;
    if (project.meta.rules.requireFoodOnRest && save.food < 1) {
      set({ systemMessage: '食物不足，無法紮營休息！' });
      return;
    }

    const nextParty = save.party.map((m) => ({
      ...m,
      hp: { ...m.hp, current: m.hp.max },
      sp: { ...m.sp, current: m.sp.max },
      status: m.status === 'dead' ? ('dead' as const) : ('normal' as const),
    }));

    set({
      save: {
        ...save,
        food: project.meta.rules.requireFoodOnRest ? save.food - 1 : save.food,
        day: save.day + 1,
        party: nextParty,
      },
      systemMessage: '隊伍紮營休息了一晚，生命與法力已完全恢復。',
    });
  },

  dismissDialog: () => {
    const { dialogQueue } = get();
    if (dialogQueue.length === 0) return;
    set({ dialogQueue: dialogQueue.slice(1) });
  },

  clearSystemMessage: () => set({ systemMessage: null }),

  combatAttack: (targetEnemyId, mode) => {
    const { combat, project, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    const actor = combat.turnQueue[combat.currentTurnIndex];
    if (!actor || actor.kind !== 'party') return;
    const member = save.party.find((m) => m.id === actor.id);
    if (!member) return;

    let nextCombat = performPartyAttack(
      combat,
      member,
      targetEnemyId,
      mode,
      project.database,
    );
    if (nextCombat.result === 'ongoing') {
      nextCombat = advanceTurn(nextCombat, save.party);
      const resolved = processEnemyTurns(nextCombat, save);
      set({ combat: resolved.combat, save: resolved.save });
    } else {
      set({ combat: nextCombat });
    }
  },

  combatCastSpell: (spellId, targetId) => {
    const { combat, project, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    const actor = combat.turnQueue[combat.currentTurnIndex];
    if (!actor || actor.kind !== 'party') return;
    const member = save.party.find((m) => m.id === actor.id);
    const spell = project.database.spells.find((s) => s.id === spellId);
    if (!member || !spell) return;

    const res = performPartySpell(combat, member, spell, save.party, targetId);
    let nextCombat = res.combat;
    let nextSave = { ...save, party: res.party };

    if (nextCombat.result === 'ongoing') {
      nextCombat = advanceTurn(nextCombat, nextSave.party);
      const resolved = processEnemyTurns(nextCombat, nextSave);
      set({ combat: resolved.combat, save: resolved.save });
    } else {
      set({ combat: nextCombat, save: nextSave });
    }
  },

  combatDefend: () => {
    const { combat, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    const actor = combat.turnQueue[combat.currentTurnIndex];
    if (!actor || actor.kind !== 'party') return;
    const member = save.party.find((m) => m.id === actor.id);
    if (!member) return;

    let nextCombat: CombatState = {
      ...combat,
      defendingPartyIds: [...combat.defendingPartyIds, member.id],
      logs: [...combat.logs, `${member.name} 採取防禦姿態（減免 50% 傷害）。`],
    };
    nextCombat = advanceTurn(nextCombat, save.party);
    const resolved = processEnemyTurns(nextCombat, save);
    set({ combat: resolved.combat, save: resolved.save });
  },

  combatRetreat: () => {
    const { combat, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    if (Math.random() < 0.65) {
      set({
        combat: {
          ...combat,
          result: 'retreated',
          active: false,
          logs: [...combat.logs, '成功撤退！'],
        },
      });
    } else {
      let nextCombat: CombatState = {
        ...combat,
        logs: [...combat.logs, '撤退失敗！'],
      };
      nextCombat = advanceTurn(nextCombat, save.party);
      const resolved = processEnemyTurns(nextCombat, save);
      set({ combat: resolved.combat, save: resolved.save });
    }
  },

  closeCombatResult: () => {
    const { combat, save, defeatedSpawnIds } = get();
    if (!combat) return;

    if (combat.result === 'victory') {
      const totalXp = combat.enemies.reduce((sum, e) => sum + e.xpReward, 0);
      const totalGold = combat.enemies.reduce((sum, e) => sum + e.goldReward, 0);
      const aliveCount = Math.max(1, save.party.filter((m) => m.hp.current > 0).length);
      const xpPerMember = Math.floor(totalXp / aliveCount);

      const nextParty = save.party.map((m) =>
        m.hp.current > 0 ? { ...m, xp: m.xp + xpPerMember } : m,
      );

      set({
        save: {
          ...save,
          gold: save.gold + totalGold,
          party: nextParty,
        },
        defeatedSpawnIds: combat.spawnId
          ? [...defeatedSpawnIds, combat.spawnId]
          : defeatedSpawnIds,
        combat: null,
        systemMessage: `戰鬥勝利！獲得 ${totalXp} 經驗值與 ${totalGold} 金幣。`,
      });
    } else if (combat.result === 'defeat') {
      get().resetGame();
    } else {
      set({ combat: null, systemMessage: '隊伍已撤離戰鬥。' });
    }
  },

  resetGame: () => {
    const freshProject = createStarterProject();
    const freshSave = createStarterSaveState(freshProject);
    set({
      project: freshProject,
      save: freshSave,
      combat: null,
      dialogQueue: [],
      defeatedSpawnIds: [],
      systemMessage: '已重新開始冒險。',
    });
  },
}));
