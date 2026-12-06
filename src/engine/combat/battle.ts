import {
  calculatePhysicalDamage,
  rollInitiative,
  type Database,
  type MonsterDef,
  type PartyMember,
  type SpellDef,
} from '../../core/index.ts';

export interface CombatEnemy {
  instanceId: string;
  defId: string;
  name: string;
  spriteAssetId: string;
  hp: number;
  maxHp: number;
  armorClass: number;
  speed: number;
  meleeDamage: number;
  rangedDamage: number;
  canRangedAttack: boolean;
  moveSpeedPerTurn: number;
  xpReward: number;
  goldReward: number;
}

export interface TurnActor {
  kind: 'party' | 'enemy';
  id: string;
  initiative: number;
}

export interface CombatState {
  active: boolean;
  distance: number; // >= 1: 遠距階段, 0: 近戰階段
  enemies: CombatEnemy[];
  turnQueue: TurnActor[];
  currentTurnIndex: number;
  defendingPartyIds: string[];
  logs: string[];
  result: 'ongoing' | 'victory' | 'defeat' | 'retreated';
  spawnId?: string;
}

/** 初始化一場戰鬥 */
export function createCombatState(
  monsterIds: string[],
  db: Database,
  party: PartyMember[],
  initialDistance = 1,
  spawnId?: string,
): CombatState {
  const enemies: CombatEnemy[] = monsterIds
    .map((id, idx) => {
      const def = db.monsters.find((m) => m.id === id);
      if (!def) return null;
      return toCombatEnemy(def, idx);
    })
    .filter((e): e is CombatEnemy => e !== null);

  const turnQueue = buildTurnQueue(party, enemies);
  const phaseMsg =
    initialDistance > 0
      ? `遭遇敵人！進入遠距階段（距離 ${initialDistance} 格）。`
      : '遭遇伏擊！直接進入近戰階段！';

  return {
    active: true,
    distance: initialDistance,
    enemies,
    turnQueue,
    currentTurnIndex: 0,
    defendingPartyIds: [],
    logs: [phaseMsg],
    result: 'ongoing',
    spawnId,
  };
}

function toCombatEnemy(def: MonsterDef, idx: number): CombatEnemy {
  return {
    instanceId: `${def.id}_${idx}_${Date.now()}`,
    defId: def.id,
    name: `${def.name}${idx > 0 ? ` #${idx + 1}` : ''}`,
    spriteAssetId: def.spriteAssetId,
    hp: def.maxHp,
    maxHp: def.maxHp,
    armorClass: def.armorClass,
    speed: def.speed,
    meleeDamage: def.meleeDamage,
    rangedDamage: def.rangedDamage ?? def.meleeDamage,
    canRangedAttack: def.canRangedAttack,
    moveSpeedPerTurn: def.moveSpeedPerTurn,
    xpReward: def.xpReward,
    goldReward: def.goldReward,
  };
}

export function buildTurnQueue(
  party: PartyMember[],
  enemies: CombatEnemy[],
): TurnActor[] {
  const actors: TurnActor[] = [];
  for (const member of party) {
    if (member.hp.current > 0 && member.status !== 'dead') {
      actors.push({
        kind: 'party',
        id: member.id,
        initiative: rollInitiative(member.stats.speed),
      });
    }
  }
  for (const enemy of enemies) {
    if (enemy.hp > 0) {
      actors.push({
        kind: 'enemy',
        id: enemy.instanceId,
        initiative: rollInitiative(enemy.speed),
      });
    }
  }
  return actors.sort((a, b) => b.initiative - a.initiative);
}

/** 取得角色目前裝備的武器（優先判斷遠距或近戰） */
export function getEquippedWeaponDamage(
  member: PartyMember,
  db: Database,
  mode: 'melee' | 'ranged',
): { hasWeapon: boolean; damage: number } {
  const targetType = mode === 'ranged' ? 'weapon_ranged' : 'weapon_melee';
  for (const slot of member.inventory) {
    if (!slot.equipped) continue;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (item && item.type === targetType) {
      return { hasWeapon: true, damage: item.damage ?? 4 };
    }
  }
  return { hasWeapon: false, damage: mode === 'melee' ? 2 : 0 };
}

/** 執行我方角色攻擊 */
export function performPartyAttack(
  combat: CombatState,
  member: PartyMember,
  targetEnemyId: string,
  mode: 'melee' | 'ranged',
  db: Database,
): CombatState {
  const enemy = combat.enemies.find((e) => e.instanceId === targetEnemyId && e.hp > 0);
  if (!enemy) return combat;

  const weapon = getEquippedWeaponDamage(member, db, mode);
  if (mode === 'ranged' && !weapon.hasWeapon) {
    return {
      ...combat,
      logs: [...combat.logs, `${member.name} 沒有裝備遠距武器！`],
    };
  }

  const dmg = calculatePhysicalDamage(
    weapon.damage,
    mode === 'ranged' ? member.stats.accuracy : member.stats.might,
    enemy.armorClass,
  );
  const newHp = Math.max(0, enemy.hp - dmg);
  const updatedEnemies = combat.enemies.map((e) =>
    e.instanceId === enemy.instanceId ? { ...e, hp: newHp } : e,
  );

  const actionText = mode === 'ranged' ? '射擊' : '揮砍';
  const killText = newHp === 0 ? `，擊倒了 ${enemy.name}！` : '。';
  const log = `${member.name} ${actionText} ${enemy.name} 造成 ${dmg} 點傷害${killText}`;

  return checkCombatEnd({
    ...combat,
    enemies: updatedEnemies,
    logs: [...combat.logs, log],
  });
}

/** 執行我方施法 */
export function performPartySpell(
  combat: CombatState,
  caster: PartyMember,
  spell: SpellDef,
  party: PartyMember[],
  targetId?: string,
): { combat: CombatState; party: PartyMember[] } {
  if (caster.sp.current < spell.spCost) {
    return {
      combat: {
        ...combat,
        logs: [...combat.logs, `${caster.name} 法力不足！`],
      },
      party,
    };
  }

  let nextParty = party.map((m) =>
    m.id === caster.id
      ? { ...m, sp: { ...m.sp, current: m.sp.current - spell.spCost } }
      : m,
  );
  let nextEnemies = [...combat.enemies];
  const logs = [...combat.logs];

  if (spell.effectType === 'damage') {
    const targets =
      spell.target === 'all_enemies'
        ? nextEnemies.filter((e) => e.hp > 0)
        : nextEnemies.filter((e) => e.instanceId === targetId && e.hp > 0);

    for (const t of targets) {
      const dmg = spell.power + Math.floor(caster.stats.intelligence / 3);
      nextEnemies = nextEnemies.map((e) =>
        e.instanceId === t.instanceId ? { ...e, hp: Math.max(0, e.hp - dmg) } : e,
      );
      logs.push(`${caster.name} 施放「${spell.name}」對 ${t.name} 造成 ${dmg} 點傷害！`);
    }
  } else if (spell.effectType === 'heal') {
    const healAmount = spell.power + Math.floor(caster.stats.personality / 3);
    nextParty = nextParty.map((m) => {
      const shouldHeal =
        spell.target === 'all_allies' || m.id === targetId;
      if (!shouldHeal || m.hp.current <= 0) return m;
      return {
        ...m,
        hp: { ...m.hp, current: Math.min(m.hp.max, m.hp.current + healAmount) },
      };
    });
    logs.push(`${caster.name} 施放「${spell.name}」恢復了生命值！`);
  }

  return {
    combat: checkCombatEnd({ ...combat, enemies: nextEnemies, logs }),
    party: nextParty,
  };
}

/** 執行單一敵人回合（遠距射擊或推進、近戰攻擊） */
export function performEnemyTurn(
  combat: CombatState,
  enemyId: string,
  party: PartyMember[],
): { combat: CombatState; party: PartyMember[] } {
  const enemy = combat.enemies.find((e) => e.instanceId === enemyId && e.hp > 0);
  const aliveParty = party.filter((m) => m.hp.current > 0);
  if (!enemy || aliveParty.length === 0) return { combat, party };

  const target = aliveParty[Math.floor(Math.random() * aliveParty.length)];
  const isDefending = combat.defendingPartyIds.includes(target.id);

  // 遠距階段且不會遠攻的怪，本回合專注逼近（實際距離推進在回合結束統一結算）
  if (combat.distance > 0 && !enemy.canRangedAttack) {
    return {
      combat: {
        ...combat,
        logs: [...combat.logs, `${enemy.name} 快速朝隊伍逼近！`],
      },
      party,
    };
  }

  const rawDmg = combat.distance > 0 ? enemy.rangedDamage : enemy.meleeDamage;
  const dmg = Math.max(1, isDefending ? Math.floor(rawDmg / 2) : rawDmg);
  const nextHp = Math.max(0, target.hp.current - dmg);

  const nextParty = party.map((m) =>
    m.id === target.id
      ? {
          ...m,
          hp: { ...m.hp, current: nextHp },
          status: nextHp === 0 ? ('unconscious' as const) : m.status,
        }
      : m,
  );

  const attackMode = combat.distance > 0 ? '遠距射擊' : '猛擊';
  const nextLogs = [
    ...combat.logs,
    `${enemy.name} ${attackMode} ${target.name}，造成 ${dmg} 點傷害${nextHp === 0 ? '（倒下！）' : '。'}`,
  ];

  const allDead = nextParty.every((m) => m.hp.current <= 0);
  return {
    combat: {
      ...combat,
      logs: nextLogs,
      result: allDead ? 'defeat' : combat.result,
      active: !allDead,
    },
    party: nextParty,
  };
}

/** 推進下一個行動者；若本輪結束則拉近距離並重洗行動順序 */
export function advanceTurn(
  combat: CombatState,
  party: PartyMember[],
): CombatState {
  if (combat.result !== 'ongoing') return combat;

  let nextIdx = combat.currentTurnIndex + 1;
  while (nextIdx < combat.turnQueue.length) {
    const actor = combat.turnQueue[nextIdx];
    const alive =
      actor.kind === 'party'
        ? party.some((m) => m.id === actor.id && m.hp.current > 0)
        : combat.enemies.some((e) => e.instanceId === actor.id && e.hp > 0);
    if (alive) {
      return { ...combat, currentTurnIndex: nextIdx };
    }
    nextIdx++;
  }

  // 回合結束：遠距階段時敵人推進 1 格
  const nextDistance = Math.max(0, combat.distance - 1);
  const logs = [...combat.logs];
  if (combat.distance > 0 && nextDistance === 0) {
    logs.push('敵人已貼身，戰鬥進入近戰階段！');
  } else if (combat.distance > 0 && nextDistance > 0) {
    logs.push(`敵人推進至距離 ${nextDistance} 格。`);
  }

  return {
    ...combat,
    distance: nextDistance,
    turnQueue: buildTurnQueue(party, combat.enemies),
    currentTurnIndex: 0,
    defendingPartyIds: [],
    logs,
  };
}

function checkCombatEnd(combat: CombatState): CombatState {
  const anyAlive = combat.enemies.some((e) => e.hp > 0);
  if (!anyAlive) {
    return {
      ...combat,
      result: 'victory',
      active: false,
    };
  }
  return combat;
}
