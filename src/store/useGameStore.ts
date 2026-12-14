import { create } from 'zustand';
import { assetResolver } from '../assets/index.ts';
import {
  advanceGameTime,
  calculateMaxHp,
  calculateMaxSp,
  calculateMoveMinutes,
  formatItemInstanceName,
  getEffectiveVisibility,
  getItemMaxDurability,
  getRepairCost,
  getRequiredXpForNextLevel,
  getSlotDurability,
  getTrainingCostForNextLevel,
  getWeatherLabel,
  isDurableEquipment,
  isSlotBroken,
  resolveElementAffix,
  rollDailyWeather,
  rollItemAffixes,
  type Action,
  type Database,
  type Facing,
  type ItemDef,
  type PartyMember,
  type ProjectData,
  type SaveState,
} from '../core/index.ts';
import { createStarterProject, createStarterSaveState } from '../data/index.ts';
import {
  loadProjectFromIndexedDb,
  saveProjectToIndexedDb,
} from '../storage/index.ts';
import {
  advanceTurn,
  buildTurnQueue,
  calculateRetreatChance,
  computeExploredTiles,
  createCombatState,
  executeEventActions,
  findMatchingEvents,
  getForwardDelta,
  hasLineOfSight,
  isFacingTarget,
  performEnemyTurn,
  performPartyAttack,
  performPartySpell,
  tryBashDoor,
  tryMoveInDirection,
  trySeamlessOutdoorTransition,
  turnLeft,
  turnRight,
  type CombatState,
  type EdgeUpdate,
  type PendingPasswordPrompt,
  type PendingTeleport,
  type TileDamageUpdate,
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
  pendingEventActions: Array<{ eventId: string; actions: Action[] }>;
  pendingTeleport: PendingTeleport | null;
  pendingPassword: PendingPasswordPrompt | null;
  activeShopId: string | null;
  defeatedSpawnIds: string[];
  systemMessage: string | null;
  bumpEvent: { id: number; dir: Facing } | null;
  lastSavedAt: number | null;
  wizardEyeActive: boolean;

  initStorage: () => Promise<void>;
  updateProject: (updater: (prev: ProjectData) => ProjectData) => void;
  loadProject: (project: ProjectData) => void;
  restoreDefaultProject: () => void;
  playtestFromTile: (mapId: string, x: number, y: number) => void;

  toggleEquipItem: (memberId: string, slotIndex: number) => void;
  useInventoryItem: (memberId: string, slotIndex: number) => void;
  dropInventoryItem: (memberId: string, slotIndex: number) => void;
  transferInventoryItem: (
    fromMemberId: string,
    slotIndex: number,
    toMemberId: string,
  ) => void;
  castOutOfCombatSpell: (
    memberId: string,
    spellId: string,
    beaconAction?: 'set' | 'recall',
  ) => void;
  recruitHireling: (templateId: string) => void;
  dismissHireling: (memberId: string) => void;

  setMode: (mode: AppMode) => void;
  turn: (dir: 'left' | 'right') => void;
  move: (dir: 'forward' | 'backward' | 'strafeLeft' | 'strafeRight') => void;
  interact: () => void;
  bashFrontDoor: () => void;
  restParty: () => void;
  dismissDialog: () => void;
  resolvePendingTeleport: (confirmed: boolean) => void;
  submitPasswordPrompt: (input: string) => void;
  cancelPasswordPrompt: () => void;
  openShop: (shopId: string) => void;
  closeShop: () => void;
  buyShopItem: (memberId: string, itemId: string) => void;
  sellShopItem: (memberId: string, slotIndex: number) => void;
  repairShopItem: (memberId: string, slotIndex: number) => void;
  templeHealMember: (memberId: string) => void;
  templeDonate: () => void;
  trainPartyMember: (memberId: string, maxLevel?: number) => void;
  learnGuildSpell: (memberId: string, spellId: string, shopId: string) => void;
  learnTrainerSkill: (memberId: string, skillId: string) => void;
  bankDeposit: (currency: 'gold' | 'gems', amount: number) => void;
  bankWithdraw: (currency: 'gold' | 'gems', amount: number) => void;
  createCustomPartyMember: (params: {
    name: string;
    raceId: string;
    classId: string;
    portraitAssetId: string;
  }) => void;
  removeCustomPartyMember: (memberId: string) => void;
  clearSystemMessage: () => void;

  combatAttack: (mode: 'melee' | 'ranged') => void;
  combatCastSpell: (spellId: string) => void;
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

/** 計算敵人生成點朝向玩家移動一格後的新座標 */
function stepSpawnTowardPlayer(
  from: { x: number; y: number },
  playerPos: { x: number; y: number },
): { x: number; y: number } {
  const dx = playerPos.x - from.x;
  const dy = playerPos.y - from.y;
  if (dx === 0 && dy === 0) return from;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return { x: from.x + Math.sign(dx), y: from.y };
  }
  return { x: from.x, y: from.y + Math.sign(dy) };
}

/** 戰鬥中裝備損耗檢定（25% 機率扣減 1 點耐久；歸零時自動卸下並回傳提示） */
function applyDurabilityWear(
  member: PartyMember,
  db: Database,
  targetTypes: ItemDef['type'][],
): { member: PartyMember; log: string | null } {
  const candidates: Array<{ idx: number; item: ItemDef; cur: number }> = [];
  member.inventory.forEach((slot, idx) => {
    if (!slot.equipped) return;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (!item || !targetTypes.includes(item.type) || !isDurableEquipment(item)) {
      return;
    }
    const cur = getSlotDurability(slot, item);
    if (cur > 0) candidates.push({ idx, item, cur });
  });

  if (candidates.length === 0 || Math.random() >= 0.25) {
    return { member, log: null };
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const nextDur = chosen.cur - 1;
  const nextInv = member.inventory.map((s, idx) =>
    idx === chosen.idx
      ? { ...s, durability: nextDur, equipped: nextDur > 0 ? s.equipped : false }
      : s,
  );
  return {
    member: { ...member, inventory: nextInv },
    log:
      nextDur === 0
        ? `${member.name} 的「${formatItemInstanceName(chosen.item, member.inventory[chosen.idx], db)}」耐久度歸零損壞了！`
        : null,
  };
}

/** 執行單一敵人行動（包含遠距無遠攻怪朝我方推進 1 格的地圖座標同步） */
function resolveSingleEnemyAction(
  enemyId: string,
  combat: CombatState,
  party: PartyMember[],
  save: SaveState,
  project: ProjectData,
  spawnMovedThisBatch: boolean,
): {
  combat: CombatState;
  party: PartyMember[];
  project: ProjectData;
  spawnMoved: boolean;
} {
  const enableDurability = project.meta.rules.enableDurability;
  if (combat.spawnId) {
    const map = project.maps.find((m) => m.id === save.mapId);
    const spawn = map?.spawns.find((s) => s.id === combat.spawnId);
    if (map && spawn && !hasLineOfSight(map, spawn.position, save.position).clear) {
      const enemyName =
        combat.enemies.find((e) => e.instanceId === enemyId)?.name ?? '敵人';
      return {
        combat: {
          ...combat,
          logs: [...combat.logs, `${enemyName} 視線受阻，無法攻擊！`],
        },
        party,
        project,
        spawnMoved: spawnMovedThisBatch,
      };
    }
  }
  const currentMapType =
    project.maps.find((m) => m.id === save.mapId)?.type ?? 'dungeon';
  const visibility = getEffectiveVisibility(
    currentMapType,
    save.weather,
    save.timeMinutes,
  );
  const res = performEnemyTurn(combat, enemyId, party, {
    db: project.database,
    enableDurability,
    visibility,
  });
  let currentCombat = res.combat;
  let currentParty = res.party;
  let currentProject = project;
  let moved = spawnMovedThisBatch;

  if (enableDurability && !res.shouldAdvanceOneTile && res.targetMemberId) {
    const targetMember = currentParty.find((m) => m.id === res.targetMemberId);
    if (targetMember) {
      const wear = applyDurabilityWear(targetMember, project.database, [
        'armor',
        'shield',
      ]);
      if (wear.member !== targetMember) {
        currentParty = currentParty.map((m) =>
          m.id === targetMember.id ? wear.member : m,
        );
      }
      if (wear.log) {
        currentCombat = {
          ...currentCombat,
          logs: [...currentCombat.logs, wear.log],
        };
      }
    }
  }

  if (res.shouldAdvanceOneTile && !moved && currentCombat.spawnId) {
    moved = true;
    const map = currentProject.maps.find((m) => m.id === save.mapId);
    const spawn = map?.spawns.find((s) => s.id === currentCombat.spawnId);
    if (map && spawn) {
      const nextPos = stepSpawnTowardPlayer(spawn.position, save.position);
      const newDist =
        Math.abs(nextPos.x - save.position.x) +
        Math.abs(nextPos.y - save.position.y);
      currentProject = {
        ...currentProject,
        maps: currentProject.maps.map((m) =>
          m.id !== map.id
            ? m
            : {
                ...m,
                spawns: m.spawns.map((s) =>
                  s.id === spawn.id ? { ...s, position: nextPos } : s,
                ),
              },
        ),
      };
      const enemyName =
        currentCombat.enemies.find((e) => e.instanceId === enemyId)?.name ??
        '敵人';
      const moveLog =
        newDist <= 1
          ? `${enemyName} 朝我方移動一格，進入近戰階段（無法移動）！`
          : `${enemyName} 朝我方移動一格（目前距離 ${newDist} 格）。`;
      currentCombat = {
        ...currentCombat,
        distance: newDist,
        logs: [...currentCombat.logs, moveLog],
      };
    }
  } else if (res.shouldAdvanceOneTile) {
    const enemyName =
      currentCombat.enemies.find((e) => e.instanceId === enemyId)?.name ??
      '敵人';
    currentCombat = {
      ...currentCombat,
      logs: [...currentCombat.logs, `${enemyName} 跟隨隊形逼近中。`],
    };
  }

  return {
    combat: currentCombat,
    party: currentParty,
    project: currentProject,
    spawnMoved: moved,
  };
}

/** 將事件產生的多點邊界切換與地格傷害更新套用至地圖陣列 */
function applyMapEffects(
  maps: ProjectData['maps'],
  edgeUpdates: EdgeUpdate[],
  tileDamageUpdates: TileDamageUpdate[],
): ProjectData['maps'] {
  if (edgeUpdates.length === 0 && tileDamageUpdates.length === 0) return maps;
  return maps.map((m) => {
    const mapEdges = edgeUpdates.filter((e) => e.mapId === m.id);
    const mapDmgs = tileDamageUpdates.filter((d) => d.mapId === m.id);
    if (mapEdges.length === 0 && mapDmgs.length === 0) return m;
    const tiles = m.tiles.map((row, ry) =>
      row.map((tile, rx) => {
        let nextTile = tile;
        for (const e of mapEdges) {
          if (e.x === rx && e.y === ry) {
            nextTile = {
              ...nextTile,
              edges: { ...nextTile.edges, [e.edge]: e.edgeType },
            };
          }
        }
        for (const d of mapDmgs) {
          if (d.x === rx && d.y === ry) {
            nextTile = { ...nextTile, damageOnStep: d.damage };
          }
        }
        return nextTile;
      }),
    );
    return { ...m, tiles };
  });
}

/** 依序執行事件動作佇列，遇到 show_dialog 時立即暫停並保留後續動作 */
function runEventQueue(
  queue: Array<{ eventId: string; actions: Action[] }>,
  initialSave: SaveState,
  initialProject: ProjectData,
): {
  save: SaveState;
  project: ProjectData;
  dialogQueue: DialogEntry[];
  pendingEventActions: Array<{ eventId: string; actions: Action[] }>;
  pendingTeleport: PendingTeleport | null;
  pendingPassword: PendingPasswordPrompt | null;
  openShopId: string | null;
  combat: CombatState | null;
  systemMessage: string | null;
} {
  let nextSave = initialSave;
  let nextMaps = [...initialProject.maps];
  let pendingTeleport: PendingTeleport | null = null;
  let pendingPassword: PendingPasswordPrompt | null = null;
  let openShopId: string | null = null;
  let combat: CombatState | null = null;
  const messages: string[] = [];

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    const effect = executeEventActions(
      item.eventId,
      item.actions,
      nextSave,
      initialProject.database,
    );
    nextSave = effect.nextSave;
    if (effect.systemMessages.length > 0) {
      messages.push(...effect.systemMessages);
    }
    nextMaps = applyMapEffects(
      nextMaps,
      effect.edgeUpdates,
      effect.tileDamageUpdates,
    );
    if (effect.pendingTeleport) pendingTeleport = effect.pendingTeleport;
    if (effect.pendingPassword) pendingPassword = effect.pendingPassword;
    if (effect.openShopId) openShopId = effect.openShopId;
    if (effect.combatRequest) {
      combat = createCombatState(
        effect.combatRequest.monsterIds,
        initialProject.database,
        nextSave.party,
        effect.combatRequest.initialDistance,
      );
    }

    if (effect.dialogQueue.length > 0) {
      const remaining: Array<{ eventId: string; actions: Action[] }> = [];
      if (effect.remainingActions.length > 0) {
        remaining.push({
          eventId: item.eventId,
          actions: effect.remainingActions,
        });
      }
      remaining.push(...queue.slice(i + 1));
      return {
        save: nextSave,
        project: { ...initialProject, maps: nextMaps },
        dialogQueue: effect.dialogQueue,
        pendingEventActions: remaining,
        pendingTeleport,
        pendingPassword,
        openShopId,
        combat,
        systemMessage: messages.length > 0 ? messages.join(' ') : null,
      };
    }
  }

  return {
    save: nextSave,
    project: { ...initialProject, maps: nextMaps },
    dialogQueue: [],
    pendingEventActions: [],
    pendingTeleport,
    pendingPassword,
    openShopId,
    combat,
    systemMessage: messages.length > 0 ? messages.join(' ') : null,
  };
}

/** 連續結算所有敵人回合直到輪到我方或戰鬥結束 */
function processEnemyTurns(
  combat: CombatState,
  save: SaveState,
  project: ProjectData,
): { combat: CombatState; save: SaveState; project: ProjectData } {
  let currentCombat = combat;
  let currentParty = save.party;
  let currentProject = project;
  let spawnMovedThisBatch = false;

  let guard = 0;
  while (
    currentCombat.result === 'ongoing' &&
    currentCombat.turnQueue[currentCombat.currentTurnIndex]?.kind === 'enemy' &&
    guard < 32
  ) {
    guard++;
    const actor = currentCombat.turnQueue[currentCombat.currentTurnIndex];
    const step = resolveSingleEnemyAction(
      actor.id,
      currentCombat,
      currentParty,
      save,
      currentProject,
      spawnMovedThisBatch,
    );
    currentCombat = step.combat;
    currentParty = step.party;
    currentProject = step.project;
    spawnMovedThisBatch = step.spawnMoved;

    if (currentCombat.result === 'ongoing') {
      currentCombat = advanceTurn(currentCombat, currentParty);
    }
  }

  return {
    combat: currentCombat,
    save: { ...save, party: currentParty },
    project: currentProject,
  };
}

/** 我方移動結束回合後，讓所有存活敵人各自執行一回合行動，並開啟我方新回合 */
function runAllEnemyTurnsOnce(
  combat: CombatState,
  save: SaveState,
  project: ProjectData,
): { combat: CombatState; save: SaveState; project: ProjectData } {
  let currentCombat = combat;
  let currentParty = save.party;
  let currentProject = project;
  let spawnMovedThisBatch = false;

  for (const enemy of combat.enemies) {
    if (currentCombat.result !== 'ongoing') break;
    if (enemy.hp <= 0) continue;
    const step = resolveSingleEnemyAction(
      enemy.instanceId,
      currentCombat,
      currentParty,
      save,
      currentProject,
      spawnMovedThisBatch,
    );
    currentCombat = step.combat;
    currentParty = step.party;
    currentProject = step.project;
    spawnMovedThisBatch = step.spawnMoved;
  }

  if (currentCombat.result === 'ongoing') {
    const rawQueue = buildTurnQueue(currentParty, currentCombat.enemies);
    const partyFirstQueue = [
      ...rawQueue.filter((a) => a.kind === 'party'),
      ...rawQueue.filter((a) => a.kind === 'enemy'),
    ];
    currentCombat = {
      ...currentCombat,
      turnQueue: partyFirstQueue,
      currentTurnIndex: 0,
      defendingPartyIds: [],
    };
  }

  return {
    combat: currentCombat,
    save: { ...save, party: currentParty },
    project: currentProject,
  };
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  mode: 'play',
  project: initialProject,
  save: initialSave,
  combat: null,
  dialogQueue: [],
  pendingEventActions: [],
  pendingTeleport: null,
  pendingPassword: null,
  activeShopId: null,
  defeatedSpawnIds: [],
  systemMessage: '歡迎來到泉頂鎮！使用 W/Q/S/E 移動轉向、A/D 平移，空白鍵互動。',
  bumpEvent: null,
  lastSavedAt: null,
  wizardEyeActive: false,

  initStorage: async () => {
    try {
      const saved = await loadProjectFromIndexedDb();
      if (saved) {
        assetResolver.setCustomAssets(saved.assets.customTextures);
        set({
          project: saved,
          save: createStarterSaveState(saved),
          lastSavedAt: Date.now(),
        });
      }
    } catch {
      // 若 IndexedDB 不可用則沿用預設專案
    }
  },

  updateProject: (updater) => {
    const nextProject = updater(get().project);
    assetResolver.setCustomAssets(nextProject.assets.customTextures);
    set({ project: nextProject, lastSavedAt: Date.now() });
    void saveProjectToIndexedDb(nextProject);
  },

  loadProject: (nextProject) => {
    assetResolver.setCustomAssets(nextProject.assets.customTextures);
    set({
      project: nextProject,
      save: createStarterSaveState(nextProject),
      combat: null,
      dialogQueue: [],
      defeatedSpawnIds: [],
      wizardEyeActive: false,
      lastSavedAt: Date.now(),
      systemMessage: `已載入專案「${nextProject.meta.title}」。`,
    });
    void saveProjectToIndexedDb(nextProject);
  },

  restoreDefaultProject: () => {
    const freshProject = createStarterProject();
    get().loadProject(freshProject);
  },

  playtestFromTile: (mapId, x, y) => {
    const { project } = get();
    const targetMap = project.maps.find((m) => m.id === mapId);
    if (!targetMap) return;
    const baseSave = createStarterSaveState(project);
    const explored = computeExploredTiles(
      targetMap,
      { x, y },
      'N',
      baseSave.exploredTiles[mapId] ?? [],
    );
    set({
      mode: 'play',
      save: {
        ...baseSave,
        mapId,
        position: { x, y, facing: 'N' },
        exploredTiles: { ...baseSave.exploredTiles, [mapId]: explored },
      },
      combat: null,
      dialogQueue: [],
      defeatedSpawnIds: [],
      systemMessage: `已從「${targetMap.name}」(${x}, ${y}) 開始試玩。`,
    });
  },

  setMode: (mode) => set({ mode }),

  turn: (dir) => {
    const { dialogQueue, pendingTeleport, pendingPassword, activeShopId, save } = get();
    if (
      dialogQueue.length > 0 ||
      pendingTeleport ||
      pendingPassword ||
      activeShopId
    ) {
      return;
    }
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
    const {
      combat,
      dialogQueue,
      pendingTeleport,
      pendingPassword,
      activeShopId,
      project,
      save,
      defeatedSpawnIds,
    } = get();
    if (
      (combat && combat.distance <= 1) ||
      dialogQueue.length > 0 ||
      pendingTeleport ||
      pendingPassword ||
      activeShopId
    ) {
      return;
    }

    const map = project.maps.find((m) => m.id === save.mapId);
    if (!map) return;

    const moveFacing = resolveMoveFacing(save.position.facing, dir);
    const result = tryMoveInDirection(map, save.position, moveFacing, save.party, {
      walkOnWater: Boolean(save.activeBuffs?.walkOnWater),
    });
    if (!result.moved) {
      const seamless = trySeamlessOutdoorTransition(
        project.maps,
        map,
        save.position,
        moveFacing,
        save.party,
        { walkOnWater: Boolean(save.activeBuffs?.walkOnWater) },
      );
      if (seamless.transitioned && seamless.targetMap && seamless.position) {
        const targetMap = seamless.targetMap;
        const targetFloor =
          targetMap.tiles[seamless.position.y][seamless.position.x].floorType;
        const moveMin = calculateMoveMinutes(
          targetMap.type,
          targetFloor,
          save.party,
          project.database,
        );
        const timeStep = advanceGameTime(
          save.day,
          save.timeMinutes ?? 480,
          moveMin,
        );
        const exploredTarget = computeExploredTiles(
          targetMap,
          seamless.position,
          save.position.facing,
          save.exploredTiles[targetMap.id] ?? [],
        );
        set({
          save: {
            ...save,
            day: timeStep.day,
            timeMinutes: timeStep.timeMinutes,
            weather:
              timeStep.crossedDays > 0 ? rollDailyWeather() : save.weather,
            mapId: targetMap.id,
            position: { ...seamless.position, facing: save.position.facing },
            exploredTiles: {
              ...save.exploredTiles,
              [targetMap.id]: exploredTarget,
            },
          },
          combat: null,
          systemMessage: `進入「${targetMap.name}」`,
        });
        return;
      }

      set({
        systemMessage: seamless.blockedReason ?? result.blockedReason ?? '無法前進。',
        bumpEvent: { id: Date.now(), dir: moveFacing },
      });
      return;
    }

    const stepFloor = map.tiles[result.position.y][result.position.x].floorType;
    const stepMinutes = calculateMoveMinutes(
      map.type,
      stepFloor,
      save.party,
      project.database,
    );
    const timeStep = advanceGameTime(
      save.day,
      save.timeMinutes ?? 480,
      stepMinutes,
    );
    const explored = computeExploredTiles(
      map,
      result.position,
      save.position.facing,
      save.exploredTiles[save.mapId] ?? [],
    );

    let nextSave: SaveState = {
      ...save,
      day: timeStep.day,
      timeMinutes: timeStep.timeMinutes,
      weather: timeStep.crossedDays > 0 ? rollDailyWeather() : save.weather,
      position: { ...result.position, facing: save.position.facing },
      exploredTiles: { ...save.exploredTiles, [save.mapId]: explored },
    };

    // 若已在遠距戰鬥中，移動會即時更新距離或脫離戰鬥
    if (combat && combat.distance > 0) {
      const activeSpawn = map.spawns.find((s) => s.id === combat.spawnId);
      const newDist = activeSpawn
        ? Math.abs(activeSpawn.position.x - result.position.x) +
          Math.abs(activeSpawn.position.y - result.position.y)
        : combat.distance;

      const losClear = activeSpawn
        ? hasLineOfSight(map, result.position, activeSpawn.position).clear
        : true;

      if (newDist > 3 || !losClear) {
        set({
          save: nextSave,
          combat: null,
          systemMessage:
            newDist > 3
              ? '隊伍已脫離敵人射程範圍。'
              : '隊伍退入遮蔽物後方，已脫離敵人視線。',
        });
        return;
      }

      const distMsg =
        newDist <= 1
          ? `隊伍移動至距離 ${newDist} 格，戰鬥進入近戰階段（無法移動）！`
          : `隊伍移動（目前距離 ${newDist} 格），結束我方回合。`;

      const movedCombat: CombatState = {
        ...combat,
        distance: newDist,
        logs: [...combat.logs, distMsg],
      };
      const resolved = runAllEnemyTurnsOnce(movedCombat, nextSave, project);
      set({
        project: resolved.project,
        save: resolved.save,
        combat: resolved.combat,
        systemMessage: null,
      });
      return;
    }

    // 檢查是否進入怪物警戒範圍（距離 <= 3 格且視線無牆壁/森林/山脈阻擋）
    const spawn = map.spawns.find(
      (s) =>
        !defeatedSpawnIds.includes(s.id) &&
        Math.abs(s.position.x - result.position.x) +
          Math.abs(s.position.y - result.position.y) <=
          3 &&
        hasLineOfSight(map, result.position, s.position).clear,
    );

    if (spawn) {
      const dist =
        Math.abs(spawn.position.x - result.position.x) +
        Math.abs(spawn.position.y - result.position.y);
      const newCombat = createCombatState(
        spawn.monsterIds,
        project.database,
        nextSave.party,
        dist,
        spawn.id,
      );
      const resolved = processEnemyTurns(newCombat, nextSave, project);
      set({
        project: resolved.project,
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
      undefined,
      project.quests,
    );

    // 檢查踩入陷阱地格傷害（飄浮術可免疫）
    let trapMsg: string | null = null;
    const steppedTile = map.tiles[result.position.y]?.[result.position.x];
    if (steppedTile?.damageOnStep && steppedTile.damageOnStep > 0) {
      if (save.activeBuffs?.levitate) {
        trapMsg = '飄浮術讓你安全飛越了地面陷阱！';
      } else {
        const dmg = steppedTile.damageOnStep;
        nextSave = {
          ...nextSave,
          party: nextSave.party.map((m) => {
            if (m.hp.current <= 0) return m;
            const hp = Math.max(0, m.hp.current - dmg);
            return {
              ...m,
              hp: { ...m.hp, current: hp },
              status: hp === 0 ? ('unconscious' as const) : m.status,
            };
          }),
        };
        trapMsg = `踩中陷阱！全隊受到 ${dmg} 點傷害！`;
      }
    }

    const res = runEventQueue(
      matched.map((e) => ({ eventId: e.id, actions: e.actions })),
      nextSave,
      project,
    );

    set({
      project: res.project,
      save: res.save,
      dialogQueue: res.dialogQueue,
      pendingEventActions: res.pendingEventActions,
      pendingTeleport: res.pendingTeleport,
      pendingPassword: res.pendingPassword,
      activeShopId: res.openShopId,
      combat: res.combat,
      systemMessage: trapMsg ?? res.systemMessage,
    });
  },

  interact: () => {
    const {
      combat,
      dialogQueue,
      pendingTeleport,
      pendingPassword,
      activeShopId,
      project,
      save,
    } = get();
    if (combat || pendingTeleport || pendingPassword || activeShopId) return;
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
      project.quests,
    );

    if (matched.length === 0) {
      set({ systemMessage: '前方沒有特別的機關或人物。' });
      return;
    }

    const res = runEventQueue(
      matched.map((e) => ({ eventId: e.id, actions: e.actions })),
      save,
      project,
    );

    let nextSave = res.save;
    const newMap = res.project.maps.find((m) => m.id === nextSave.mapId);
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
      project: res.project,
      save: nextSave,
      dialogQueue: res.dialogQueue,
      pendingEventActions: res.pendingEventActions,
      pendingTeleport: res.pendingTeleport,
      pendingPassword: res.pendingPassword,
      activeShopId: res.openShopId,
      combat: res.combat,
      systemMessage: res.systemMessage,
    });
  },

  bashFrontDoor: () => {
    const {
      combat,
      dialogQueue,
      pendingTeleport,
      pendingPassword,
      activeShopId,
      project,
      save,
    } = get();
    if (
      combat ||
      dialogQueue.length > 0 ||
      pendingTeleport ||
      pendingPassword ||
      activeShopId
    ) {
      return;
    }

    const map = project.maps.find((m) => m.id === save.mapId);
    if (!map) return;

    const bash = tryBashDoor(map, save.position, save.party);
    if (bash.success && bash.openedEdge) {
      const nextMaps = applyMapEffects(
        project.maps,
        [{ mapId: map.id, ...bash.openedEdge, edgeType: 'door' }],
        [],
      );
      set({
        project: { ...project, maps: nextMaps },
        systemMessage: bash.message,
      });
      return;
    }

    const nextParty =
      bash.damageToParty > 0
        ? save.party.map((m) => {
            if (m.hp.current <= 0) return m;
            const hp = Math.max(0, m.hp.current - bash.damageToParty);
            return {
              ...m,
              hp: { ...m.hp, current: hp },
              status: hp === 0 ? ('unconscious' as const) : m.status,
            };
          })
        : save.party;

    set({
      save: { ...save, party: nextParty },
      bumpEvent:
        bash.damageToParty > 0
          ? { id: Date.now(), dir: save.position.facing }
          : null,
      systemMessage: bash.message,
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

    const bank = save.bank ?? { gold: 0, gems: 0 };
    const goldInterest = bank.gold > 0 ? Math.max(1, Math.floor(bank.gold * 0.05)) : 0;
    const gemInterest = bank.gems > 0 ? Math.max(1, Math.floor(bank.gems * 0.05)) : 0;

    const nextWeather = rollDailyWeather();
    const nextVisPct = Math.round(
      getEffectiveVisibility(
        project.maps.find((m) => m.id === save.mapId)?.type ?? 'town',
        nextWeather,
        480,
      ) * 100,
    );

    set({
      save: {
        ...save,
        food: project.meta.rules.requireFoodOnRest ? save.food - 1 : save.food,
        day: save.day + 1,
        timeMinutes: 480,
        weather: nextWeather,
        bank: {
          gold: bank.gold + goldInterest,
          gems: bank.gems + gemInterest,
        },
        party: nextParty,
      },
      systemMessage:
        goldInterest > 0 || gemInterest > 0
          ? `隊伍紮營休息了一晚（今日天氣：${getWeatherLabel(nextWeather)}，能見度 ${nextVisPct}%；銀行利息 +${goldInterest} 金幣、+${gemInterest} 寶石）。`
          : `隊伍紮營休息了一晚（今日天氣：${getWeatherLabel(nextWeather)}，能見度 ${nextVisPct}%）。`,
    });
  },

  dismissDialog: () => {
    const { dialogQueue, pendingEventActions, project, save } = get();
    if (dialogQueue.length === 0) return;

    const restDialogs = dialogQueue.slice(1);
    if (restDialogs.length > 0 || pendingEventActions.length === 0) {
      set({ dialogQueue: restDialogs });
      return;
    }

    // 對話確認完畢，繼續執行暫停中的後續事件動作
    const res = runEventQueue(pendingEventActions, save, project);
    let nextSave = res.save;
    const newMap = res.project.maps.find((m) => m.id === nextSave.mapId);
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
      project: res.project,
      save: nextSave,
      dialogQueue: res.dialogQueue,
      pendingEventActions: res.pendingEventActions,
      pendingTeleport: res.pendingTeleport,
      pendingPassword: res.pendingPassword,
      activeShopId: res.openShopId,
      combat: res.combat,
      systemMessage: res.systemMessage,
    });
  },

  resolvePendingTeleport: (confirmed) => {
    const { pendingTeleport, project, save } = get();
    if (!pendingTeleport) return;
    if (!confirmed) {
      set({ pendingTeleport: null });
      return;
    }

    const targetMap = project.maps.find((m) => m.id === pendingTeleport.mapId);
    const nextPos = {
      x: pendingTeleport.x,
      y: pendingTeleport.y,
      facing: pendingTeleport.facing ?? save.position.facing,
    };
    const explored = targetMap
      ? computeExploredTiles(
          targetMap,
          nextPos,
          nextPos.facing,
          save.exploredTiles[pendingTeleport.mapId] ?? [],
        )
      : save.exploredTiles[pendingTeleport.mapId] ?? [];

    set({
      save: {
        ...save,
        mapId: pendingTeleport.mapId,
        position: nextPos,
        exploredTiles: {
          ...save.exploredTiles,
          [pendingTeleport.mapId]: explored,
        },
      },
      pendingTeleport: null,
      systemMessage: targetMap ? `已進入「${targetMap.name}」。` : null,
    });
  },

  submitPasswordPrompt: (input) => {
    const { pendingPassword, project, save } = get();
    if (!pendingPassword) return;
    const isMatch = input.trim() === pendingPassword.expectedPassword.trim();

    if (!isMatch) {
      set({
        save: {
          ...save,
          triggeredEventIds: save.triggeredEventIds.filter(
            (id) => id !== pendingPassword.eventId,
          ),
        },
        pendingPassword: null,
        dialogQueue: [
          {
            speaker: '系統',
            text: pendingPassword.wrongText || '密碼錯誤，沒有任何反應。',
          },
        ],
      });
      return;
    }

    let nextSave: SaveState = {
      ...save,
      flags: { ...save.flags },
    };
    if (pendingPassword.onSuccessFlagKey) {
      nextSave.flags[pendingPassword.onSuccessFlagKey] = true;
    }

    let nextMaps = project.maps;
    if (pendingPassword.onSuccessOpenEdge) {
      const e = pendingPassword.onSuccessOpenEdge;
      nextMaps = project.maps.map((m) => {
        if (m.id !== e.mapId) return m;
        return {
          ...m,
          tiles: m.tiles.map((row, ry) =>
            row.map((tile, rx) =>
              rx === e.x && ry === e.y
                ? { ...tile, edges: { ...tile.edges, [e.edge]: 'door' as const } }
                : tile,
            ),
          ),
        };
      });
    }

    if (pendingPassword.onSuccessTeleport) {
      const tp = pendingPassword.onSuccessTeleport;
      const targetMap = nextMaps.find((m) => m.id === tp.mapId);
      const nextPos = {
        x: tp.x,
        y: tp.y,
        facing: tp.facing ?? nextSave.position.facing,
      };
      const explored = targetMap
        ? computeExploredTiles(
            targetMap,
            nextPos,
            nextPos.facing,
            nextSave.exploredTiles[tp.mapId] ?? [],
          )
        : nextSave.exploredTiles[tp.mapId] ?? [];
      nextSave = {
        ...nextSave,
        mapId: tp.mapId,
        position: nextPos,
        exploredTiles: { ...nextSave.exploredTiles, [tp.mapId]: explored },
      };
    }

    set({
      project: { ...project, maps: nextMaps },
      save: nextSave,
      pendingPassword: null,
      dialogQueue: pendingPassword.successText
        ? [{ speaker: '系統', text: pendingPassword.successText }]
        : [],
      systemMessage: '機關已啟動！',
    });
  },

  cancelPasswordPrompt: () => {
    const { pendingPassword, save } = get();
    if (!pendingPassword) return;
    set({
      save: {
        ...save,
        triggeredEventIds: save.triggeredEventIds.filter(
          (id) => id !== pendingPassword.eventId,
        ),
      },
      pendingPassword: null,
    });
  },

  openShop: (shopId) => set({ activeShopId: shopId }),
  closeShop: () => set({ activeShopId: null }),

  buyShopItem: (memberId, itemId) => {
    const { project, save } = get();
    const item = project.database.items.find((i) => i.id === itemId);
    const member = save.party.find((m) => m.id === memberId);
    if (!item || !member) return;
    if (save.gold < item.price) {
      set({ systemMessage: `金幣不足（需要 ${item.price} 金幣）！` });
      return;
    }
    if (member.inventory.length >= 18) {
      set({ systemMessage: `${member.name} 的背包已滿（18 格）！` });
      return;
    }
    const affixes = rollItemAffixes(item, project.database);
    const newSlot = {
      itemId: item.id,
      equipped: false,
      durability: isDurableEquipment(item) ? getItemMaxDurability(item) : undefined,
      ...affixes,
    };
    set({
      save: {
        ...save,
        gold: save.gold - item.price,
        party: save.party.map((m) =>
          m.id === memberId
            ? {
                ...m,
                inventory: [...m.inventory, newSlot],
              }
            : m,
        ),
      },
      systemMessage: `${member.name} 購買了「${formatItemInstanceName(item, newSlot, project.database)}」。`,
    });
  },

  sellShopItem: (memberId, slotIndex) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const slot = member?.inventory[slotIndex];
    if (!member || !slot) return;
    const item = project.database.items.find((i) => i.id === slot.itemId);
    if (!item || item.type === 'quest_key') {
      set({ systemMessage: '任務關鍵道具無法販售！' });
      return;
    }
    const sellPrice = Math.max(1, Math.floor(item.price / 2));
    set({
      save: {
        ...save,
        gold: save.gold + sellPrice,
        party: save.party.map((m) =>
          m.id === memberId
            ? {
                ...m,
                inventory: m.inventory.filter((_, idx) => idx !== slotIndex),
              }
            : m,
        ),
      },
      systemMessage: `售出「${item.name}」獲得 ${sellPrice} 金幣。`,
    });
  },

  repairShopItem: (memberId, slotIndex) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const slot = member?.inventory[slotIndex];
    if (!member || !slot) return;
    const item = project.database.items.find((i) => i.id === slot.itemId);
    if (!item || !isDurableEquipment(item)) {
      set({ systemMessage: '此物品不需要修理。' });
      return;
    }
    const maxDur = getItemMaxDurability(item);
    const cost = getRepairCost(slot, item);
    if (cost <= 0) {
      set({ systemMessage: `「${item.name}」狀況良好，無需修理。` });
      return;
    }
    if (save.gold < cost) {
      set({ systemMessage: `金幣不足（修裝需要 ${cost} 金幣）！` });
      return;
    }
    set({
      save: {
        ...save,
        gold: save.gold - cost,
        party: save.party.map((m) =>
          m.id === memberId
            ? {
                ...m,
                inventory: m.inventory.map((s, idx) =>
                  idx === slotIndex ? { ...s, durability: maxDur } : s,
                ),
              }
            : m,
        ),
      },
      systemMessage: `花費 ${cost} 金幣修好了 ${member.name} 的「${item.name}」（耐久 ${maxDur}/${maxDur}）。`,
    });
  },

  templeHealMember: (memberId) => {
    const { save } = get();
    const member = save.party.find((m) => m.id === memberId);
    if (!member) return;
    const cost = 30;
    if (save.gold < cost) {
      set({ systemMessage: `金幣不足（神殿治療需要 ${cost} 金幣）！` });
      return;
    }
    set({
      save: {
        ...save,
        gold: save.gold - cost,
        party: save.party.map((m) =>
          m.id === memberId
            ? {
                ...m,
                hp: { ...m.hp, current: m.hp.max },
                sp: { ...m.sp, current: m.sp.max },
                status: 'normal',
              }
            : m,
        ),
      },
      systemMessage: `神殿牧師已完全治癒 ${member.name}！`,
    });
  },

  templeDonate: () => {
    const { save } = get();
    const cost = 50;
    if (save.gold < cost) {
      set({ systemMessage: `金幣不足（捐獻需要 ${cost} 金幣）！` });
      return;
    }
    set({
      save: {
        ...save,
        gold: save.gold - cost,
        flags: { ...save.flags, temple_donated: true },
        party: save.party.map((m) =>
          m.hp.current > 0
            ? {
                ...m,
                hp: { ...m.hp, current: Math.min(m.hp.max, m.hp.current + 5) },
              }
            : m,
        ),
      },
      systemMessage: '感謝你的虔誠捐獻！神殿賜福使隊伍精神振奮。',
    });
  },

  trainPartyMember: (memberId, maxLevel = 15) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    if (!member) return;
    if (member.level >= maxLevel) {
      set({ systemMessage: `此訓練場最高僅能訓練至 Lv.${maxLevel}！` });
      return;
    }
    const reqXp = getRequiredXpForNextLevel(member.level);
    if (member.xp < reqXp) {
      set({
        systemMessage: `${member.name} 經驗值不足（需要 ${reqXp} XP，目前 ${member.xp} XP）。`,
      });
      return;
    }
    const cost = getTrainingCostForNextLevel(member.level);
    if (save.gold < cost) {
      set({ systemMessage: `金幣不足（升級訓練費需要 ${cost} 金幣）！` });
      return;
    }
    const classDef = project.database.classes.find((c) => c.id === member.classId);
    if (!classDef) return;

    const nextLevel = member.level + 1;
    // 依職業優勢主屬性提升 1 點基本屬性（偶數等級額外 +1 體質）
    const primaryStatOrder = Object.entries(classDef.baseStats ?? {})
      .filter(([, v]) => (v ?? 0) > 0)
      .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
      .map(([k]) => k as keyof typeof member.stats);
    const mainStat = primaryStatOrder[0] ?? 'might';
    const nextStats = { ...member.stats };
    nextStats[mainStat] += 1;
    if (nextLevel % 2 === 0) {
      nextStats.endurance += 1;
    }
    const nextMaxHp = calculateMaxHp(nextLevel, nextStats.endurance, classDef);
    const nextMaxSp = classDef.canUseMagic
      ? calculateMaxSp(nextLevel, nextStats.intelligence, nextStats.personality, classDef)
      : 0;
    const hpGain = Math.max(0, nextMaxHp - member.hp.max);
    const spGain = Math.max(0, nextMaxSp - member.sp.max);

    set({
      save: {
        ...save,
        gold: save.gold - cost,
        party: save.party.map((m) =>
          m.id === memberId
            ? {
                ...m,
                level: nextLevel,
                xp: m.xp - reqXp,
                stats: nextStats,
                hp: { current: nextMaxHp, max: nextMaxHp },
                sp: { current: nextMaxSp, max: nextMaxSp },
              }
            : m,
        ),
      },
      systemMessage: `恭喜！${member.name} 晉升至 Lv.${nextLevel}！（HP +${hpGain}${spGain > 0 ? `、SP +${spGain}` : ''}、主屬性提升）`,
    });
  },

  learnGuildSpell: (memberId, spellId, shopId) => {
    const { project, save } = get();
    const shop = project.database.shops.find((s) => s.id === shopId);
    const member = save.party.find((m) => m.id === memberId);
    const spell = project.database.spells.find((s) => s.id === spellId);
    const classDef = member
      ? project.database.classes.find((c) => c.id === member.classId)
      : undefined;
    if (!shop || !member || !spell || !classDef) return;

    if (shop.requiredItemId) {
      const hasPass = save.party.some((m) =>
        m.inventory.some((slot) => slot.itemId === shop.requiredItemId),
      );
      if (!hasPass) {
        const passName =
          project.database.items.find((i) => i.id === shop.requiredItemId)
            ?.name ?? shop.requiredItemId;
        set({ systemMessage: `需要持有「${passName}」才能學習公會法術！` });
        return;
      }
    }

    if (!classDef.canUseMagic || classDef.magicSchool !== spell.school) {
      set({
        systemMessage: `${classDef.name} 無法學習此學派法術！`,
      });
      return;
    }

    if (member.spellIds.includes(spellId)) {
      set({ systemMessage: `${member.name} 已經學會「${spell.name}」了。` });
      return;
    }

    const cost = spell.level * 100;
    if (save.gold < cost) {
      set({ systemMessage: `金幣不足（需要 ${cost} 金幣）！` });
      return;
    }

    set({
      save: {
        ...save,
        gold: save.gold - cost,
        party: save.party.map((m) =>
          m.id === memberId
            ? { ...m, spellIds: [...m.spellIds, spellId] }
            : m,
        ),
      },
      systemMessage: `${member.name} 學會了「${spell.name}」！`,
    });
  },

  learnTrainerSkill: (memberId, skillId) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const skill = project.database.skills.find((s) => s.id === skillId);
    if (!member || !skill) return;

    if (member.skillIds.includes(skillId)) {
      set({ systemMessage: `${member.name} 已經學會「${skill.name}」了。` });
      return;
    }

    if (save.gold < skill.learnCost) {
      set({ systemMessage: `金幣不足（需要 ${skill.learnCost} 金幣）！` });
      return;
    }

    set({
      save: {
        ...save,
        gold: save.gold - skill.learnCost,
        party: save.party.map((m) =>
          m.id === memberId
            ? { ...m, skillIds: [...m.skillIds, skillId] }
            : m,
        ),
      },
      systemMessage: `${member.name} 習得技能「${skill.name}」！`,
    });
  },

  bankDeposit: (currency, amount) => {
    const { save } = get();
    const val = Math.floor(amount);
    if (val <= 0) return;
    const bank = save.bank ?? { gold: 0, gems: 0 };
    const wallet = currency === 'gold' ? save.gold : (save.gems ?? 0);
    if (wallet < val) {
      set({
        systemMessage: `${currency === 'gold' ? '金幣' : '寶石'}不足！`,
      });
      return;
    }
    set({
      save: {
        ...save,
        gold: currency === 'gold' ? save.gold - val : save.gold,
        gems: currency === 'gems' ? (save.gems ?? 0) - val : (save.gems ?? 0),
        bank: {
          gold: currency === 'gold' ? bank.gold + val : bank.gold,
          gems: currency === 'gems' ? bank.gems + val : bank.gems,
        },
      },
      systemMessage: `已存入 ${val} ${currency === 'gold' ? '金幣' : '寶石'}至銀行帳戶。`,
    });
  },

  bankWithdraw: (currency, amount) => {
    const { save } = get();
    const val = Math.floor(amount);
    if (val <= 0) return;
    const bank = save.bank ?? { gold: 0, gems: 0 };
    const stored = currency === 'gold' ? bank.gold : bank.gems;
    if (stored < val) {
      set({
        systemMessage: `銀行內${currency === 'gold' ? '金幣' : '寶石'}餘額不足！`,
      });
      return;
    }
    set({
      save: {
        ...save,
        gold: currency === 'gold' ? save.gold + val : save.gold,
        gems: currency === 'gems' ? (save.gems ?? 0) + val : (save.gems ?? 0),
        bank: {
          gold: currency === 'gold' ? bank.gold - val : bank.gold,
          gems: currency === 'gems' ? bank.gems - val : bank.gems,
        },
      },
      systemMessage: `已從銀行提領 ${val} ${currency === 'gold' ? '金幣' : '寶石'}。`,
    });
  },

  createCustomPartyMember: ({ name, raceId, classId, portraitAssetId }) => {
    const { project, save } = get();
    if (save.party.length >= 6) {
      set({ systemMessage: '隊伍已滿 6 人，請先移除成員再建立新角色！' });
      return;
    }
    const race = project.database.races.find((r) => r.id === raceId);
    const cls = project.database.classes.find((c) => c.id === classId);
    if (!race || !cls) return;

    const baseStats = {
      might: Math.max(1, 10 + (race.statModifiers.might ?? 0) + (cls.baseStats?.might ?? 0)),
      intelligence: Math.max(
        1,
        10 + (race.statModifiers.intelligence ?? 0) + (cls.baseStats?.intelligence ?? 0),
      ),
      personality: Math.max(
        1,
        10 + (race.statModifiers.personality ?? 0) + (cls.baseStats?.personality ?? 0),
      ),
      endurance: Math.max(
        1,
        10 + (race.statModifiers.endurance ?? 0) + (cls.baseStats?.endurance ?? 0),
      ),
      speed: Math.max(1, 10 + (race.statModifiers.speed ?? 0) + (cls.baseStats?.speed ?? 0)),
      accuracy: Math.max(
        1,
        10 + (race.statModifiers.accuracy ?? 0) + (cls.baseStats?.accuracy ?? 0),
      ),
      luck: Math.max(1, 10 + (race.statModifiers.luck ?? 0) + (cls.baseStats?.luck ?? 0)),
    };

    const baseResistances = {
      fire: cls.baseResistances?.fire ?? 0,
      electric: cls.baseResistances?.electric ?? 0,
      cold: cls.baseResistances?.cold ?? 0,
      acid: cls.baseResistances?.acid ?? 0,
      magic: cls.baseResistances?.magic ?? 0,
    };

    const maxHp = calculateMaxHp(1, baseStats.endurance, cls);
    const maxSp = cls.canUseMagic
      ? calculateMaxSp(1, baseStats.intelligence, baseStats.personality, cls)
      : 0;

    const startingWeapon =
      cls.id === 'archer' || cls.id === 'ranger'
        ? 'oak_bow'
        : cls.id === 'knight' || cls.id === 'paladin' || cls.id === 'barbarian'
          ? 'iron_sword'
          : 'oak_staff';

    const startingSpells = cls.canUseMagic
      ? [...(cls.startingSpellIds ?? [])]
      : [];
    const startingSkills = [...(cls.startingSkillIds ?? [])];

    const newMember: PartyMember = {
      id: `custom_${Date.now()}`,
      name: name.trim() || '無名冒險者',
      portraitAssetId,
      raceId: race.id,
      classId: cls.id,
      isHireling: false,
      level: 1,
      xp: 0,
      hp: { current: maxHp, max: maxHp },
      sp: { current: maxSp, max: maxSp },
      stats: baseStats,
      resistances: baseResistances,
      status: 'normal',
      skillIds: startingSkills,
      spellIds: startingSpells,
      inventory: [{ itemId: startingWeapon, equipped: true }],
    };

    set({
      save: { ...save, party: [...save.party, newMember] },
      systemMessage: `自創冒險者「${newMember.name}」已加入隊伍！`,
    });
  },

  removeCustomPartyMember: (memberId) => {
    const { save } = get();
    if (save.party.length <= 1) {
      set({ systemMessage: '隊伍至少須保留一名成員！' });
      return;
    }
    const target = save.party.find((m) => m.id === memberId);
    if (!target) return;
    set({
      save: {
        ...save,
        party: save.party.filter((m) => m.id !== memberId),
      },
      systemMessage: `${target.name} 已留在旅館休息並離開隊伍。`,
    });
  },

  clearSystemMessage: () => set({ systemMessage: null }),

  combatAttack: (mode) => {
    const { combat, project, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    const actor = combat.turnQueue[combat.currentTurnIndex];
    if (!actor || actor.kind !== 'party') return;
    const member = save.party.find((m) => m.id === actor.id);
    if (!member) return;

    if (combat.spawnId) {
      const map = project.maps.find((m) => m.id === save.mapId);
      const spawn = map?.spawns.find((s) => s.id === combat.spawnId);
      if (map && spawn) {
        const los = hasLineOfSight(map, save.position, spawn.position);
        if (!los.clear) {
          const blockLabel =
            los.blockedBy === 'forest'
              ? '森林'
              : los.blockedBy === 'mountain'
                ? '山脈'
                : '牆壁';
          set({
            combat: {
              ...combat,
              logs: [
                ...combat.logs,
                `與敵人之間有${blockLabel}阻擋視線，無法進行攻擊！`,
              ],
            },
          });
          return;
        }
        if (mode === 'ranged' && !isFacingTarget(save.position, spawn.position)) {
          set({
            combat: {
              ...combat,
              logs: [
                ...combat.logs,
                '未面向敵人，無法進行遠距射擊！請先轉向（Q/E）。',
              ],
            },
          });
          return;
        }
      }
    }

    const currentMap = project.maps.find((m) => m.id === save.mapId);
    const visibility = getEffectiveVisibility(
      currentMap?.type ?? 'dungeon',
      save.weather,
      save.timeMinutes,
    );
    const enableDurability = project.meta.rules.enableDurability;
    let nextCombat = performPartyAttack(
      combat,
      member,
      mode,
      project.database,
      enableDurability,
      visibility,
    );
    let nextSave = save;
    if (enableDurability) {
      const wearType = mode === 'ranged' ? 'weapon_ranged' : 'weapon_melee';
      const wear = applyDurabilityWear(member, project.database, [wearType]);
      if (wear.member !== member) {
        nextSave = {
          ...save,
          party: save.party.map((m) => (m.id === member.id ? wear.member : m)),
        };
      }
      if (wear.log) {
        nextCombat = {
          ...nextCombat,
          logs: [...nextCombat.logs, wear.log],
        };
      }
    }
    if (nextCombat.result === 'ongoing') {
      nextCombat = advanceTurn(nextCombat, nextSave.party);
      const resolved = processEnemyTurns(nextCombat, nextSave, project);
      set({
        project: resolved.project,
        combat: resolved.combat,
        save: resolved.save,
      });
    } else {
      set({ combat: nextCombat, save: nextSave });
    }
  },

  combatCastSpell: (spellId) => {
    const { combat, project, save } = get();
    if (!combat || combat.result !== 'ongoing') return;
    const actor = combat.turnQueue[combat.currentTurnIndex];
    if (!actor || actor.kind !== 'party') return;
    const member = save.party.find((m) => m.id === actor.id);
    const spell = project.database.spells.find((s) => s.id === spellId);
    if (!member || !spell) return;

    if (spell.effectType === 'damage' && combat.spawnId) {
      const map = project.maps.find((m) => m.id === save.mapId);
      const spawn = map?.spawns.find((s) => s.id === combat.spawnId);
      if (map && spawn) {
        const los = hasLineOfSight(map, save.position, spawn.position);
        if (!los.clear) {
          const blockLabel =
            los.blockedBy === 'forest'
              ? '森林'
              : los.blockedBy === 'mountain'
                ? '山脈'
                : '牆壁';
          set({
            combat: {
              ...combat,
              logs: [
                ...combat.logs,
                `與敵人之間有${blockLabel}阻擋視線，無法施放攻擊法術！`,
              ],
            },
          });
          return;
        }
        if (!isFacingTarget(save.position, spawn.position)) {
          set({
            combat: {
              ...combat,
              logs: [
                ...combat.logs,
                '未面向敵人，無法施放攻擊法術！請先轉向（Q/E）。',
              ],
            },
          });
          return;
        }
      }
    }

    const currentMap = project.maps.find((m) => m.id === save.mapId);
    const visibility = getEffectiveVisibility(
      currentMap?.type ?? 'dungeon',
      save.weather,
      save.timeMinutes,
    );
    const res = performPartySpell(
      combat,
      member,
      spell,
      save.party,
      project.database,
      visibility,
    );
    let nextCombat = res.combat;
    let nextSave = { ...save, party: res.party };

    if (nextCombat.result === 'ongoing') {
      nextCombat = advanceTurn(nextCombat, nextSave.party);
      const resolved = processEnemyTurns(nextCombat, nextSave, project);
      set({
        project: resolved.project,
        combat: resolved.combat,
        save: resolved.save,
      });
    } else {
      set({ combat: nextCombat, save: nextSave });
    }
  },

  combatDefend: () => {
    const { combat, project, save } = get();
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
    const resolved = processEnemyTurns(nextCombat, save, project);
    set({
      project: resolved.project,
      combat: resolved.combat,
      save: resolved.save,
    });
  },

  combatRetreat: () => {
    const { combat, project, save } = get();
    if (!combat || combat.result !== 'ongoing' || combat.distance > 1) return;
    const chance = calculateRetreatChance(combat, save.party);
    if (Math.random() < chance) {
      set({
        combat: {
          ...combat,
          result: 'retreated',
          active: false,
          logs: [...combat.logs, `成功撤退！（成功率 ${Math.round(chance * 100)}%）`],
        },
      });
    } else {
      let nextCombat: CombatState = {
        ...combat,
        logs: [...combat.logs, `撤退失敗！（成功率 ${Math.round(chance * 100)}%）`],
      };
      nextCombat = advanceTurn(nextCombat, save.party);
      const resolved = processEnemyTurns(nextCombat, save, project);
      set({
        project: resolved.project,
        combat: resolved.combat,
        save: resolved.save,
      });
    }
  },

  closeCombatResult: () => {
    const { combat, save, project, defeatedSpawnIds } = get();
    if (!combat) return;

    if (combat.result === 'victory') {
      const totalXp = combat.enemies.reduce((sum, e) => sum + e.xpReward, 0);
      const totalGold = combat.enemies.reduce((sum, e) => sum + e.goldReward, 0);
      const totalGems = combat.enemies.reduce((sum, e) => sum + e.gemsReward, 0);
      const aliveCount = Math.max(1, save.party.filter((m) => m.hp.current > 0).length);
      const xpPerMember = Math.floor(totalXp / aliveCount);

      let nextParty = save.party.map((m) =>
        m.hp.current > 0 ? { ...m, xp: m.xp + xpPerMember } : m,
      );

      const droppedNames: string[] = [];
      for (const enemy of combat.enemies) {
        const def = project.database.monsters.find((m) => m.id === enemy.defId);
        if (!def) continue;
        for (const dropId of def.dropItemIds) {
          const itemDef = project.database.items.find((i) => i.id === dropId);
          if (!itemDef) continue;
          if (itemDef.type !== 'quest_key' && Math.random() >= 0.6) continue;
          const receiverIdx = nextParty.findIndex((m) => m.inventory.length < 18);
          if (receiverIdx === -1) break;
          const affixes = rollItemAffixes(itemDef, project.database);
          const newSlot = {
            itemId: itemDef.id,
            equipped: false,
            durability: isDurableEquipment(itemDef)
              ? getItemMaxDurability(itemDef)
              : undefined,
            ...affixes,
          };
          nextParty = nextParty.map((m, idx) =>
            idx === receiverIdx
              ? { ...m, inventory: [...m.inventory, newSlot] }
              : m,
          );
          droppedNames.push(
            formatItemInstanceName(itemDef, newSlot, project.database),
          );
        }
      }

      const lootNote =
        droppedNames.length > 0 ? `，戰利品：${droppedNames.join('、')}` : '';

      set({
        save: {
          ...save,
          gold: save.gold + totalGold,
          gems: (save.gems ?? 0) + totalGems,
          party: nextParty,
        },
        defeatedSpawnIds: combat.spawnId
          ? [...defeatedSpawnIds, combat.spawnId]
          : defeatedSpawnIds,
        combat: null,
        systemMessage: `戰鬥勝利！獲得 ${totalXp} 經驗值、${totalGold} 金幣${totalGems > 0 ? `與 ${totalGems} 寶石` : ''}${lootNote}。`,
      });
    } else if (combat.result === 'defeat') {
      get().resetGame();
    } else {
      set({ combat: null, systemMessage: '隊伍已撤離戰鬥。' });
    }
  },

  resetGame: () => {
    const currentProject = get().project;
    const freshSave = createStarterSaveState(currentProject);
    set({
      save: freshSave,
      combat: null,
      dialogQueue: [],
      defeatedSpawnIds: [],
      wizardEyeActive: false,
      systemMessage: '已重新開始冒險。',
    });
  },

  toggleEquipItem: (memberId, slotIndex) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const slot = member?.inventory[slotIndex];
    if (!member || !slot) return;
    const itemDef = project.database.items.find((i) => i.id === slot.itemId);
    const classDef = project.database.classes.find((c) => c.id === member.classId);
    if (!itemDef || !classDef) return;

    if (itemDef.type === 'consumable' || itemDef.type === 'quest_key' || itemDef.type === 'scroll') {
      set({ systemMessage: `「${itemDef.name}」無法裝備。` });
      return;
    }
    if (
      !slot.equipped &&
      isSlotBroken(slot, itemDef, project.meta.rules.enableDurability)
    ) {
      set({
        systemMessage: `「${itemDef.name}」已損壞（耐久 0），請先前往鐵匠鋪修理！`,
      });
      return;
    }
    if (
      !slot.equipped &&
      ((itemDef.type === 'shield' && !classDef.canUseShield) ||
        !classDef.canEquipTypes.includes(itemDef.type))
    ) {
      set({ systemMessage: `${classDef.name} 無法裝備此類物品。` });
      return;
    }

    const equipLimits: Partial<Record<ItemDef['type'], number>> = {
      weapon_melee: 1,
      weapon_ranged: 1,
      armor: 1,
      shield: 1,
      accessory: 3,
    };
    const limit = equipLimits[itemDef.type] ?? 1;
    const sameTypeEquippedIdxs = member.inventory
      .map((s, idx) => {
        if (!s.equipped) return -1;
        const def = project.database.items.find((i) => i.id === s.itemId);
        return def?.type === itemDef.type ? idx : -1;
      })
      .filter((idx) => idx !== -1);

    if (!slot.equipped && limit > 1 && sameTypeEquippedIdxs.length >= limit) {
      set({
        systemMessage: `${member.name} 的此類裝備已達上限（最多同時裝備 ${limit} 項），請先卸下其中一項！`,
      });
      return;
    }

    const autoUnequipSet =
      !slot.equipped && limit === 1 && sameTypeEquippedIdxs.length >= 1
        ? new Set(sameTypeEquippedIdxs)
        : null;

    const nextParty = save.party.map((m) => {
      if (m.id !== memberId) return m;
      const nextInv = m.inventory.map((s, idx) => {
        if (idx === slotIndex) return { ...s, equipped: !s.equipped };
        if (autoUnequipSet?.has(idx)) return { ...s, equipped: false };
        return s;
      });
      return { ...m, inventory: nextInv };
    });

    set({
      save: { ...save, party: nextParty },
      systemMessage: `${member.name} ${slot.equipped ? '卸下了' : autoUnequipSet ? '替換裝備了' : '裝備了'}「${formatItemInstanceName(itemDef, slot, project.database)}」。`,
    });
  },

  useInventoryItem: (memberId, slotIndex) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const slot = member?.inventory[slotIndex];
    if (!member || !slot) return;
    const itemDef = project.database.items.find((i) => i.id === slot.itemId);
    if (!itemDef) return;

    if (itemDef.type === 'scroll' && itemDef.scrollSpellId) {
      const spellId = itemDef.scrollSpellId;
      // 消耗卷軸並免費施放一次對應法術
      const nextParty = save.party.map((m) =>
        m.id === memberId
          ? {
              ...m,
              inventory: m.inventory.filter((_, idx) => idx !== slotIndex),
              sp: { ...m.sp, current: m.sp.current + 99 },
            }
          : m,
      );
      set({ save: { ...save, party: nextParty } });
      get().castOutOfCombatSpell(memberId, spellId);
      const after = get().save;
      set({
        save: {
          ...after,
          party: after.party.map((m) =>
            m.id === memberId
              ? { ...m, sp: { ...m.sp, current: Math.min(m.sp.max, member.sp.current) } }
              : m,
          ),
        },
      });
      return;
    }

    if (itemDef.type !== 'consumable') return;

    const healHp = itemDef.healHp ?? 0;
    const healSp = itemDef.healSp ?? 0;

    const nextParty = save.party.map((m) => {
      if (m.id !== memberId) return m;
      return {
        ...m,
        hp: { ...m.hp, current: Math.min(m.hp.max, m.hp.current + healHp) },
        sp: { ...m.sp, current: Math.min(m.sp.max, m.sp.current + healSp) },
        inventory: m.inventory.filter((_, idx) => idx !== slotIndex),
      };
    });

    set({
      save: { ...save, party: nextParty },
      systemMessage: `${member.name} 使用了「${itemDef.name}」。`,
    });
  },

  dropInventoryItem: (memberId, slotIndex) => {
    const { project, save } = get();
    const member = save.party.find((m) => m.id === memberId);
    const slot = member?.inventory[slotIndex];
    if (!member || !slot) return;
    const itemDef = project.database.items.find((i) => i.id === slot.itemId);
    if (itemDef?.type === 'quest_key') {
      set({ systemMessage: '任務關鍵道具無法丟棄！' });
      return;
    }

    const nextParty = save.party.map((m) =>
      m.id === memberId
        ? { ...m, inventory: m.inventory.filter((_, idx) => idx !== slotIndex) }
        : m,
    );
    set({
      save: { ...save, party: nextParty },
      systemMessage: `已丟棄「${itemDef?.name ?? slot.itemId}」。`,
    });
  },

  transferInventoryItem: (fromMemberId, slotIndex, toMemberId) => {
    const { project, save } = get();
    if (fromMemberId === toMemberId) return;
    const fromMember = save.party.find((m) => m.id === fromMemberId);
    const toMember = save.party.find((m) => m.id === toMemberId);
    const slot = fromMember?.inventory[slotIndex];
    if (!fromMember || !toMember || !slot) return;
    if (slot.equipped) {
      set({ systemMessage: '已裝備的物品無法直接轉交，請先卸下！' });
      return;
    }
    if (toMember.inventory.length >= 18) {
      set({ systemMessage: `${toMember.name} 的背包已滿（18 格）！` });
      return;
    }
    const itemDef = project.database.items.find((i) => i.id === slot.itemId);
    const displayName = itemDef
      ? formatItemInstanceName(itemDef, slot, project.database)
      : slot.itemId;
    const nextParty = save.party.map((m) => {
      if (m.id === fromMemberId) {
        return {
          ...m,
          inventory: m.inventory.filter((_, idx) => idx !== slotIndex),
        };
      }
      if (m.id === toMemberId) {
        return {
          ...m,
          inventory: [...m.inventory, slot],
        };
      }
      return m;
    });
    set({
      save: { ...save, party: nextParty },
      systemMessage: `已將「${displayName}」從 ${fromMember.name} 轉交給 ${toMember.name}。`,
    });
  },

  castOutOfCombatSpell: (memberId, spellId, beaconAction) => {
    const { project, save, combat } = get();
    if (combat) return;
    const member = save.party.find((m) => m.id === memberId);
    const spell = project.database.spells.find((s) => s.id === spellId);
    if (!member || !spell) return;

    if (member.sp.current < spell.spCost) {
      set({ systemMessage: `${member.name} 法力不足！` });
      return;
    }

    const spendSp = (party: PartyMember[]) =>
      party.map((m) =>
        m.id === memberId
          ? { ...m, sp: { ...m.sp, current: m.sp.current - spell.spCost } }
          : m,
      );

    if (spell.id === 'wizard_eye') {
      set({
        save: { ...save, party: spendSp(save.party) },
        wizardEyeActive: true,
        systemMessage: '施放「巫師之眼」！小地圖已顯示附近怪物與暗門。',
      });
      return;
    }

    if (spell.id === 'light') {
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          activeBuffs: {
            light: true,
            levitate: save.activeBuffs?.levitate ?? false,
            walkOnWater: save.activeBuffs?.walkOnWater ?? false,
          },
        },
        systemMessage: '施放「照明術」！周圍視野變得更加明亮。',
      });
      return;
    }

    if (spell.id === 'levitate') {
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          activeBuffs: {
            light: save.activeBuffs?.light ?? false,
            levitate: true,
            walkOnWater: save.activeBuffs?.walkOnWater ?? false,
          },
        },
        systemMessage: '施放「飄浮術」！隊伍將免疫地面陷阱傷害。',
      });
      return;
    }

    if (spell.id === 'walk_on_water') {
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          activeBuffs: {
            light: save.activeBuffs?.light ?? false,
            levitate: save.activeBuffs?.levitate ?? false,
            walkOnWater: true,
          },
        },
        systemMessage: '施放「水上飄」！隊伍現在可以跨越水域。',
      });
      return;
    }

    if (spell.id === 'town_portal') {
      const startMap = project.maps.find((m) => m.id === project.meta.startMapId);
      const startPos = project.meta.startPosition;
      const explored = startMap
        ? computeExploredTiles(
            startMap,
            startPos,
            startPos.facing,
            save.exploredTiles[startMap.id] ?? [],
          )
        : save.exploredTiles[project.meta.startMapId] ?? [];
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          mapId: project.meta.startMapId,
          position: { ...startPos },
          exploredTiles: {
            ...save.exploredTiles,
            [project.meta.startMapId]: explored,
          },
        },
        systemMessage: `施放「城市傳送」！已返回「${startMap?.name ?? '起始城鎮'}」。`,
      });
      return;
    }

    if (spell.id === 'jump') {
      const map = project.maps.find((m) => m.id === save.mapId);
      if (!map) return;
      const { dx, dy } = getForwardDelta(save.position.facing);
      const tx = save.position.x + dx * 2;
      const ty = save.position.y + dy * 2;
      if (tx < 0 || tx >= map.width || ty < 0 || ty >= map.height) {
        set({ systemMessage: '前方空間不足，無法跳躍！' });
        return;
      }
      const explored = computeExploredTiles(
        map,
        { x: tx, y: ty },
        save.position.facing,
        save.exploredTiles[map.id] ?? [],
      );
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          position: { ...save.position, x: tx, y: ty },
          exploredTiles: { ...save.exploredTiles, [map.id]: explored },
        },
        systemMessage: `施放「跳躍術」！飛躍至 (${tx}, ${ty})。`,
      });
      return;
    }

    if (spell.id === 'etherealize') {
      const map = project.maps.find((m) => m.id === save.mapId);
      if (!map) return;
      const res = tryMoveInDirection(
        map,
        save.position,
        save.position.facing,
        save.party,
        { etherealize: true, walkOnWater: true },
      );
      if (!res.moved) {
        set({ systemMessage: res.blockedReason ?? '無法穿透前方空間！' });
        return;
      }
      const explored = computeExploredTiles(
        map,
        res.position,
        save.position.facing,
        save.exploredTiles[map.id] ?? [],
      );
      set({
        save: {
          ...save,
          party: spendSp(save.party),
          position: { ...save.position, ...res.position },
          exploredTiles: { ...save.exploredTiles, [map.id]: explored },
        },
        systemMessage: '施放「穿透術」！隊伍穿過牆壁來到對側。',
      });
      return;
    }

    if (spell.id === 'lloyds_beacon') {
      if (beaconAction === 'recall') {
        if (!save.lloydsBeacon) {
          set({ systemMessage: '尚未設置勞埃德信標！' });
          return;
        }
        const targetMap = project.maps.find((m) => m.id === save.lloydsBeacon!.mapId);
        const explored = targetMap
          ? computeExploredTiles(
              targetMap,
              save.lloydsBeacon,
              save.lloydsBeacon.facing,
              save.exploredTiles[targetMap.id] ?? [],
            )
          : save.exploredTiles[save.lloydsBeacon.mapId] ?? [];

        set({
          save: {
            ...save,
            party: spendSp(save.party),
            mapId: save.lloydsBeacon.mapId,
            position: { ...save.lloydsBeacon },
            exploredTiles: {
              ...save.exploredTiles,
              [save.lloydsBeacon.mapId]: explored,
            },
          },
          systemMessage: '啟動勞埃德信標！隊伍瞬間傳送回信標位置。',
        });
      } else {
        set({
          save: {
            ...save,
            party: spendSp(save.party),
            lloydsBeacon: {
              mapId: save.mapId,
              ...save.position,
            },
          },
          systemMessage: `已在 (${save.position.x}, ${save.position.y}) 設置勞埃德信標。`,
        });
      }
      return;
    }

    if (spell.effectType === 'heal') {
      const healAmount = spell.power + Math.floor(member.stats.personality / 3);
      const nextParty = spendSp(save.party).map((m) => {
        if (m.hp.current <= 0) return m;
        if (spell.target === 'single_ally' && m.id !== memberId) return m;
        return {
          ...m,
          hp: { ...m.hp, current: Math.min(m.hp.max, m.hp.current + healAmount) },
          status: spell.curesStatus ? ('normal' as const) : m.status,
        };
      });
      set({
        save: { ...save, party: nextParty },
        systemMessage: `${member.name} 施放了「${spell.name}」。`,
      });
    } else if (spell.effectType === 'buff') {
      const elem = resolveElementAffix(spell.elementAffixId, project.database);
      const resGain = (elem?.resistanceBonus ?? 0) + spell.power;
      const nextParty = spendSp(save.party).map((m) => {
        if (m.hp.current <= 0 || !elem || resGain <= 0) return m;
        if (spell.target !== 'all_allies' && m.id !== memberId) return m;
        const baseRes = m.resistances ?? {
          fire: 0,
          electric: 0,
          cold: 0,
          acid: 0,
          magic: 0,
        };
        return {
          ...m,
          resistances: {
            ...baseRes,
            [elem.element]: Math.min(100, (baseRes[elem.element] ?? 0) + resGain),
          },
        };
      });
      set({
        save: { ...save, party: nextParty },
        systemMessage: elem
          ? `${member.name} 施放「${spell.name}」（${elem.name}），提升隊伍 ${resGain}% 抗性！`
          : `${member.name} 施放了「${spell.name}」。`,
      });
    }
  },

  recruitHireling: (templateId) => {
    const { project, save } = get();
    const currentMap = project.maps.find((m) => m.id === save.mapId);
    if (currentMap?.type !== 'town') {
      set({ systemMessage: '只能在城鎮地圖招募傭兵！' });
      return;
    }
    if (save.party.length >= 6) {
      set({ systemMessage: '隊伍已滿 6 人，無法再招募傭兵！' });
      return;
    }
    if (save.party.some((m) => m.id === templateId)) {
      set({ systemMessage: '該傭兵已經在隊伍中了。' });
      return;
    }
    const tpl = project.database.hirelings.find((h) => h.id === templateId);
    const classDef = tpl
      ? project.database.classes.find((c) => c.id === tpl.classId)
      : undefined;
    if (!tpl || !classDef) return;

    if (save.gold < tpl.hireCost) {
      set({ systemMessage: `金幣不足（需要 ${tpl.hireCost} 金幣）！` });
      return;
    }

    const maxHp = calculateMaxHp(tpl.level, tpl.stats.endurance, classDef);
    const maxSp = calculateMaxSp(
      tpl.level,
      tpl.stats.intelligence,
      tpl.stats.personality,
      classDef,
    );

    const newMember: PartyMember = {
      id: tpl.id,
      name: tpl.name,
      portraitAssetId: tpl.portraitAssetId,
      raceId: tpl.raceId,
      classId: tpl.classId,
      isHireling: true,
      level: tpl.level,
      xp: 0,
      hp: { current: maxHp, max: maxHp },
      sp: { current: maxSp, max: maxSp },
      stats: { ...tpl.stats },
      status: 'normal',
      skillIds: [...tpl.skillIds],
      spellIds: [...tpl.spellIds],
      inventory: tpl.startingItemIds.map((itemId) => ({
        itemId,
        equipped: true,
      })),
    };

    set({
      save: {
        ...save,
        gold: save.gold - tpl.hireCost,
        party: [...save.party, newMember],
      },
      systemMessage: `${tpl.name} 加入了隊伍！`,
    });
  },

  dismissHireling: (memberId) => {
    const { save } = get();
    const target = save.party.find((m) => m.id === memberId && m.isHireling);
    if (!target) return;
    set({
      save: {
        ...save,
        party: save.party.filter((m) => m.id !== memberId),
      },
      systemMessage: `${target.name} 已離開隊伍。`,
    });
  },
}));
