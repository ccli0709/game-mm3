import {
  calculatePhysicalDamage,
  getEffectiveWeaponStats,
  getMemberEffectiveArmorBonus,
  getMemberEffectiveResistances,
  isSlotBroken,
  resolveElementAffix,
  rollInitiative,
  type Database,
  type ElementType,
  type MonsterDef,
  type PartyMember,
  type SpellDef,
  type StatusCondition,
} from '../../core/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';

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
  gemsReward: number;
  physicalImmune: boolean;
  inflictStatus?: StatusCondition;
  inflictChance: number;
  attackElement: ElementType;
}

export interface TurnActor {
  kind: 'party' | 'enemy';
  id: string;
  initiative: number;
}

export type CombatAttackType = 'melee' | 'ranged' | 'spell';

export interface CombatActionFx {
  id: number;
  actorKind: 'party' | 'enemy';
  actorId: string;
  attackType: CombatAttackType;
}

let fxCounter = 1;
function nextFx(
  actorKind: 'party' | 'enemy',
  actorId: string,
  attackType: CombatAttackType,
): CombatActionFx {
  return { id: fxCounter++, actorKind, actorId, attackType };
}

export interface CombatState {
  active: boolean;
  distance: number; // >= 2: 遠距階段, 0~1: 近戰階段
  enemies: CombatEnemy[];
  turnQueue: TurnActor[];
  currentTurnIndex: number;
  defendingPartyIds: string[];
  logs: string[];
  recentFx: CombatActionFx[];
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
    initialDistance >= 2
      ? `遭遇敵人！進入遠距階段（距離 ${initialDistance} 格）。`
      : '遭遇敵人！進入近戰階段！';

  return {
    active: true,
    distance: initialDistance,
    enemies,
    turnQueue,
    currentTurnIndex: 0,
    defendingPartyIds: [],
    logs: [phaseMsg],
    recentFx: [],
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
    gemsReward: def.gemsReward ?? 0,
    physicalImmune: def.physicalImmune ?? false,
    inflictStatus: def.inflictStatus,
    inflictChance: def.inflictChance ?? 0.35,
    attackElement: def.attackElement ?? 'physical',
  };
}

const INCAPACITATED_STATUSES: readonly StatusCondition[] = [
  'asleep',
  'paralyzed',
  'stoned',
  'unconscious',
  'dead',
];

export function canMemberAct(member: PartyMember): boolean {
  return (
    member.hp.current > 0 && !INCAPACITATED_STATUSES.includes(member.status)
  );
}

export function buildTurnQueue(
  party: PartyMember[],
  enemies: CombatEnemy[],
): TurnActor[] {
  const actors: TurnActor[] = [];
  for (const member of party) {
    if (canMemberAct(member)) {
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

/** 取得角色目前裝備的武器（優先判斷遠距或近戰，含材質與元素附魔；忽略已損壞武器） */
export function getEquippedWeaponDamage(
  member: PartyMember,
  db: Database,
  mode: 'melee' | 'ranged',
  enableDurability = false,
): { hasWeapon: boolean; damage: number; isMagical: boolean } {
  const targetType = mode === 'ranged' ? 'weapon_ranged' : 'weapon_melee';
  for (const slot of member.inventory) {
    if (!slot.equipped) continue;
    const item = db.items.find((i) => i.id === slot.itemId);
    if (item && item.type === targetType && !isSlotBroken(slot, item, enableDurability)) {
      const stats = getEffectiveWeaponStats(item, slot, db);
      return { hasWeapon: true, damage: stats.damage, isMagical: stats.isMagical };
    }
  }
  return { hasWeapon: false, damage: mode === 'melee' ? 2 : 0, isMagical: false };
}

/** 執行我方角色攻擊（隨機挑選存活敵人作為目標） */
export function performPartyAttack(
  combat: CombatState,
  member: PartyMember,
  mode: 'melee' | 'ranged',
  db: Database,
  enableDurability = false,
  visibility = 1.0,
): CombatState {
  const aliveEnemies = combat.enemies.filter((e) => e.hp > 0);
  if (aliveEnemies.length === 0) return combat;
  const enemy = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];

  const weapon = getEquippedWeaponDamage(member, db, mode, enableDurability);
  if (mode === 'ranged' && !weapon.hasWeapon) {
    return {
      ...combat,
      logs: [...combat.logs, `${member.name} 沒有裝備遠距武器！`],
    };
  }

  if (enemy.physicalImmune && !weapon.isMagical) {
    return {
      ...combat,
      logs: [
        ...combat.logs,
        `${member.name} 的物理攻擊對物理免疫的 ${enemy.name} 無效！（請改用法術或附魔武器）`,
      ],
      recentFx: [
        ...combat.recentFx.slice(-5),
        nextFx('party', member.id, mode),
      ],
    };
  }

  const classDef = db.classes.find((c) => c.id === member.classId);
  const classAtkBonus = classDef?.attackBonuses?.[mode] ?? 0;

  if (mode === 'ranged' && visibility < 1 && Math.random() < (1 - visibility) * 0.4) {
    return {
      ...combat,
      logs: [
        ...combat.logs,
        `${member.name} 的遠距射擊受能見度（${Math.round(visibility * 100)}%）影響偏離目標！`,
      ],
      recentFx: [
        ...combat.recentFx.slice(-5),
        nextFx('party', member.id, mode),
      ],
    };
  }

  const baseDmg = calculatePhysicalDamage(
    weapon.damage + classAtkBonus,
    mode === 'ranged' ? member.stats.accuracy : member.stats.might,
    enemy.armorClass,
  );
  const dmg =
    mode === 'ranged' && visibility < 1
      ? Math.max(1, Math.floor(baseDmg * visibility))
      : baseDmg;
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
    recentFx: [
      ...combat.recentFx.slice(-5),
      nextFx('party', member.id, mode),
    ],
  });
}

/** 執行我方施法（單體攻擊隨機挑選敵人，單體治療優先治療生命最低的隊友，Buff 增加元素抗性） */
export function performPartySpell(
  combat: CombatState,
  caster: PartyMember,
  spell: SpellDef,
  party: PartyMember[],
  db?: Database,
  visibility = 1.0,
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
  const elementAffix = resolveElementAffix(spell.elementAffixId, db);
  const classDef = db?.classes.find((c) => c.id === caster.classId);
  if (classDef && !classDef.canUseMagic) {
    return {
      combat: {
        ...combat,
        logs: [...combat.logs, `${caster.name} 的職業無法使用魔法！`],
      },
      party,
    };
  }

  if (spell.effectType === 'damage') {
    const aliveEnemies = nextEnemies.filter((e) => e.hp > 0);
    const targets =
      spell.target === 'all_enemies'
        ? aliveEnemies
        : aliveEnemies.length > 0
          ? [aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)]]
          : [];

    const elemDmgBonus = elementAffix?.damageBonus ?? 0;
    const classMagicBonus = classDef?.attackBonuses?.magic ?? 0;
    const elemTag = elementAffix ? `（${elementAffix.name}）` : '';

    for (const t of targets) {
      if (visibility < 1 && Math.random() < (1 - visibility) * 0.4) {
        logs.push(
          `${caster.name} 的「${spell.name}」受能見度（${Math.round(visibility * 100)}%）影響未能命中 ${t.name}！`,
        );
        continue;
      }
      const rawSpellDmg =
        spell.power +
        elemDmgBonus +
        classMagicBonus +
        Math.floor(caster.stats.intelligence / 3);
      const dmg =
        visibility < 1
          ? Math.max(1, Math.floor(rawSpellDmg * visibility))
          : rawSpellDmg;
      nextEnemies = nextEnemies.map((e) =>
        e.instanceId === t.instanceId ? { ...e, hp: Math.max(0, e.hp - dmg) } : e,
      );
      logs.push(
        `${caster.name} 施放「${spell.name}」${elemTag}對 ${t.name} 造成 ${dmg} 點傷害！`,
      );
    }
  } else if (spell.effectType === 'buff') {
    const targetElem = elementAffix?.element;
    const resGain = (elementAffix?.resistanceBonus ?? 0) + spell.power;
    if (targetElem && resGain > 0) {
      nextParty = nextParty.map((m) => {
        if (m.hp.current <= 0) return m;
        if (spell.target !== 'all_allies' && m.id !== caster.id) return m;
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
            [targetElem]: Math.min(100, (baseRes[targetElem] ?? 0) + resGain),
          },
        };
      });
      logs.push(
        `${caster.name} 施放「${spell.name}」（${elementAffix.name}），提升隊伍 ${resGain}% 抗性！`,
      );
    } else {
      logs.push(`${caster.name} 施放「${spell.name}」，展開了防護結界！`);
    }
  } else if (spell.effectType === 'heal') {
    const healAmount = spell.power + Math.floor(caster.stats.personality / 3);
    const lowestAlly = [...nextParty]
      .filter((m) => m.hp.current > 0)
      .sort((a, b) => a.hp.current / a.hp.max - b.hp.current / b.hp.max)[0];
    const afflictedAlly = nextParty.find(
      (m) => m.hp.current > 0 && m.status !== 'normal',
    );
    const chosenId = spell.curesStatus
      ? (afflictedAlly?.id ?? lowestAlly?.id)
      : lowestAlly?.id;
    nextParty = nextParty.map((m) => {
      const shouldHeal =
        spell.target === 'all_allies' || m.id === chosenId;
      if (!shouldHeal || m.hp.current <= 0) return m;
      return {
        ...m,
        hp: { ...m.hp, current: Math.min(m.hp.max, m.hp.current + healAmount) },
        status: spell.curesStatus ? ('normal' as const) : m.status,
      };
    });
    logs.push(
      `${caster.name} 施放「${spell.name}」${spell.curesStatus ? '淨化了異常狀態並' : ''}恢復了生命值！`,
    );
  }

  return {
    combat: checkCombatEnd({
      ...combat,
      enemies: nextEnemies,
      logs,
      recentFx: [
        ...combat.recentFx.slice(-5),
        nextFx('party', caster.id, 'spell'),
      ],
    }),
    party: nextParty,
  };
}

export interface EnemyTurnResult {
  combat: CombatState;
  party: PartyMember[];
  shouldAdvanceOneTile: boolean;
  targetMemberId?: string;
}

/** 執行單一敵人回合（遠距階段：具遠攻則射擊，否則標記朝我方移動一格；近戰階段：猛擊） */
export function performEnemyTurn(
  combat: CombatState,
  enemyId: string,
  party: PartyMember[],
  options?: { db?: Database; enableDurability?: boolean; visibility?: number },
): EnemyTurnResult {
  const enemy = combat.enemies.find((e) => e.instanceId === enemyId && e.hp > 0);
  const aliveParty = party.filter((m) => m.hp.current > 0);
  if (!enemy || aliveParty.length === 0) {
    return { combat, party, shouldAdvanceOneTile: false };
  }

  // 遠距階段（距離 >= 2）且不具備遠距攻擊能力：朝我方移動一格
  if (combat.distance >= 2 && !enemy.canRangedAttack) {
    return {
      combat,
      party,
      shouldAdvanceOneTile: true,
    };
  }

  const target = aliveParty[Math.floor(Math.random() * aliveParty.length)];
  const isDefending = combat.defendingPartyIds.includes(target.id);

  const visibility = options?.visibility ?? 1.0;
  const affectedByVis =
    visibility < 1 && (combat.distance >= 2 || enemy.attackElement !== 'physical');
  if (affectedByVis && Math.random() < (1 - visibility) * 0.4) {
    const attackType: CombatAttackType = combat.distance >= 2 ? 'ranged' : 'melee';
    return {
      combat: {
        ...combat,
        logs: [
          ...combat.logs,
          `${enemy.name} 的攻擊受能見度（${Math.round(visibility * 100)}%）影響落空！`,
        ],
        recentFx: [
          ...combat.recentFx.slice(-5),
          nextFx('enemy', enemy.instanceId, attackType),
        ],
      },
      party,
      shouldAdvanceOneTile: false,
    };
  }

  const baseRawDmg = combat.distance >= 2 ? enemy.rangedDamage : enemy.meleeDamage;
  const rawDmg = affectedByVis
    ? Math.max(1, Math.floor(baseRawDmg * visibility))
    : baseRawDmg;
  const armorBonus =
    options?.db && enemy.attackElement === 'physical'
      ? getMemberEffectiveArmorBonus(
          target,
          options.db,
          options.enableDurability ?? false,
        )
      : 0;
  const afterArmor = Math.max(1, rawDmg - Math.floor(armorBonus / 2));
  const resistPct =
    enemy.attackElement !== 'physical'
      ? options?.db
        ? getMemberEffectiveResistances(
            target,
            options.db,
            options.enableDurability ?? false,
          )[enemy.attackElement]
        : (target.resistances?.[enemy.attackElement] ?? 0)
      : 0;
  const afterResist = Math.max(1, Math.floor(afterArmor * (1 - resistPct / 100)));
  const dmg = Math.max(
    1,
    isDefending ? Math.floor(afterResist / 2) : afterResist,
  );
  const nextHp = Math.max(0, target.hp.current - dmg);

  let inflicted: StatusCondition | null = null;
  if (
    nextHp > 0 &&
    enemy.inflictStatus &&
    enemy.inflictStatus !== 'normal' &&
    Math.random() < enemy.inflictChance
  ) {
    inflicted = enemy.inflictStatus;
  }

  const nextParty = party.map((m) =>
    m.id === target.id
      ? {
          ...m,
          hp: { ...m.hp, current: nextHp },
          status:
            nextHp === 0
              ? ('unconscious' as const)
              : (inflicted ?? m.status),
        }
      : m,
  );

  const attackType: CombatAttackType = combat.distance >= 2 ? 'ranged' : 'melee';
  const attackMode = combat.distance >= 2 ? '遠距射擊' : '猛擊';
  const statusNote = inflicted
    ? `，${target.name} 陷入了「${zhTW.status[inflicted]}」狀態！`
    : nextHp === 0
      ? '（倒下！）'
      : '。';
  const nextLogs = [
    ...combat.logs,
    `${enemy.name} ${attackMode} ${target.name}，造成 ${dmg} 點傷害${statusNote}`,
  ];

  const allDead = nextParty.every((m) => m.hp.current <= 0);
  return {
    combat: {
      ...combat,
      logs: nextLogs,
      recentFx: [
        ...combat.recentFx.slice(-5),
        nextFx('enemy', enemy.instanceId, attackType),
      ],
      result: allDead ? 'defeat' : combat.result,
      active: !allDead,
    },
    party: nextParty,
    shouldAdvanceOneTile: false,
    targetMemberId: target.id,
  };
}

/** 推進下一個行動者；若本輪結束則重洗下一輪行動順序 */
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
        ? party.some((m) => m.id === actor.id && canMemberAct(m))
        : combat.enemies.some((e) => e.instanceId === actor.id && e.hp > 0);
    if (alive) {
      return { ...combat, currentTurnIndex: nextIdx };
    }
    nextIdx++;
  }

  return {
    ...combat,
    turnQueue: buildTurnQueue(party, combat.enemies),
    currentTurnIndex: 0,
    defendingPartyIds: [],
  };
}

/** 計算撤離成功機率：隨存活敵人強度（數量、HP、速度、傷害）增加而降低 */
export function calculateRetreatChance(
  combat: CombatState,
  party: PartyMember[],
): number {
  const aliveEnemies = combat.enemies.filter((e) => e.hp > 0);
  const aliveParty = party.filter((m) => m.hp.current > 0);
  if (aliveEnemies.length === 0) return 1;

  const enemyStrength = aliveEnemies.reduce(
    (sum, e) => sum + e.maxHp * 0.4 + e.speed * 1.5 + e.meleeDamage * 2,
    0,
  );
  const avgPartySpeed =
    aliveParty.length > 0
      ? aliveParty.reduce((sum, m) => sum + m.stats.speed, 0) / aliveParty.length
      : 10;

  const rawChance = 0.85 + (avgPartySpeed - 10) * 0.015 - enemyStrength * 0.004;
  return Math.max(0.15, Math.min(0.9, rawChance));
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
