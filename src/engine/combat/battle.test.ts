import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getEffectiveVisibility,
  rollDailyWeather,
  type PartyMember,
} from '../../core/index.ts';
import { starterDatabase } from '../../data/database/starterDatabase.ts';
import {
  createCombatState,
  performPartyAttack,
  performPartySpell,
} from './battle.ts';

function makePartyMember(overrides: Partial<PartyMember> = {}): PartyMember {
  return {
    id: 'tester',
    name: '測試員',
    portraitAssetId: 'portrait_knight',
    raceId: 'human',
    classId: 'knight',
    isHireling: false,
    level: 1,
    xp: 0,
    hp: { current: 30, max: 30 },
    sp: { current: 20, max: 20 },
    stats: {
      might: 14,
      intelligence: 14,
      personality: 12,
      endurance: 12,
      speed: 12,
      accuracy: 14,
      luck: 10,
    },
    status: 'normal',
    skillIds: [],
    spellIds: ['magic_arrow', 'elemental_ward'],
    inventory: [{ itemId: 'iron_sword', equipped: true }],
    ...overrides,
  };
}

test('rollDailyWeather 與 getEffectiveVisibility 應符合天氣機率與能見度規則', () => {
  assert.equal(rollDailyWeather(() => 0.1).condition, 'sunny');
  assert.equal(getEffectiveVisibility('outdoor', { condition: 'sunny', foggy: false }), 1);

  const cloudyNoFog = rollDailyWeather(() => 0.8);
  assert.equal(cloudyNoFog.condition, 'cloudy');
  assert.equal(cloudyNoFog.foggy, false);
  assert.equal(getEffectiveVisibility('town', cloudyNoFog), 0.75);
  assert.equal(getEffectiveVisibility('town', { condition: 'cloudy', foggy: true }), 0.25);

  const rainy = rollDailyWeather(() => 0.95);
  assert.equal(rainy.condition, 'rainy');
  assert.equal(getEffectiveVisibility('outdoor', rainy), 0.25);
  assert.equal(getEffectiveVisibility('dungeon', rainy), 1);

  // 日出 06:00~08:00 (75%→100%)、日落 16:00~18:00 (100%→75%)、夜間 75%
  const sunny = { condition: 'sunny' as const, foggy: false };
  assert.equal(getEffectiveVisibility('outdoor', sunny, 360), 0.75);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 420), 0.875);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 480), 1);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 960), 1);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 1020), 0.875);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 1080), 0.75);
  assert.equal(getEffectiveVisibility('outdoor', sunny, 120), 0.75);
});

test('物理免疫怪僅能被附魔武器或法術傷害', () => {
  const member = makePartyMember();
  const combat = createCombatState(['ghost_wisp'], starterDatabase, [member], 1);
  const ghostBefore = combat.enemies[0].hp;

  // 普通武器無法傷害幽靈
  const afterPlain = performPartyAttack(combat, member, 'melee', starterDatabase);
  assert.equal(afterPlain.enemies[0].hp, ghostBefore);

  // 附魔武器可造成傷害
  const enchantedMember = makePartyMember({
    inventory: [
      { itemId: 'iron_sword', equipped: true, materialId: 'steel', elementId: 'fire_2' },
    ],
  });
  const afterEnchanted = performPartyAttack(
    combat,
    enchantedMember,
    'melee',
    starterDatabase,
  );
  assert.ok(afterEnchanted.enemies[0].hp < ghostBefore);
});

test('performPartySpell 應檢核職業魔法權限並套用元素抗性 buff', () => {
  const knight = makePartyMember({ classId: 'knight' });
  const mage = makePartyMember({ classId: 'sorcerer' });
  const wardSpell = starterDatabase.spells.find((s) => s.id === 'elemental_ward');
  if (!wardSpell) throw new Error('missing elemental_ward');

  const combat = createCombatState(['goblin_scout'], starterDatabase, [knight, mage], 2);

  // 騎士不能施法
  const knightAttempt = performPartySpell(
    combat,
    knight,
    wardSpell,
    [knight, mage],
    starterDatabase,
  );
  assert.equal(knightAttempt.party[0].sp.current, knight.sp.current);

  // 法師施放元素護衛可提升全隊抗性
  const mageCast = performPartySpell(
    combat,
    mage,
    wardSpell,
    [knight, mage],
    starterDatabase,
  );
  assert.ok((mageCast.party[0].resistances?.fire ?? 0) > 0);
  assert.ok((mageCast.party[1].resistances?.fire ?? 0) > 0);
});
