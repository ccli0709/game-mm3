import assert from 'node:assert/strict';
import test from 'node:test';
import { starterDatabase } from '../../data/database/starterDatabase.ts';
import type { Database, PartyMember } from '../types/index.ts';
import {
  formatItemInstanceName,
  generateFiveTierElements,
  getEffectiveWeaponStats,
  getMemberCombatSummary,
  getRepairCost,
  isSlotBroken,
} from './equipment.ts';

const db: Database = starterDatabase;

test('generateFiveTierElements 應生成 5 系 × 5 等級共 25 個元素詞綴', () => {
  const elements = generateFiveTierElements(false);
  assert.equal(elements.length, 25);
  const coldLv2 = elements.find((e) => e.element === 'cold' && e.tier === 2);
  if (!coldLv2) throw new Error('missing cold_2');
  assert.equal(coldLv2.name, '寒冰');
});

test('formatItemInstanceName 應正確組合元素-材質-基底名稱', () => {
  const dagger = db.items.find((i) => i.id === 'dagger');
  if (!dagger) throw new Error('missing dagger');
  assert.equal(
    formatItemInstanceName(
      dagger,
      { itemId: 'dagger', equipped: false, materialId: 'iron', elementId: 'cold_2' },
      db,
    ),
    '寒冰-精鐵-匕首',
  );
  assert.equal(
    formatItemInstanceName(dagger, { itemId: 'dagger', equipped: false }, db),
    '匕首',
  );
});

test('getEffectiveWeaponStats 應加總基底傷害、材質與元素加成', () => {
  const dagger = db.items.find((i) => i.id === 'dagger');
  if (!dagger) throw new Error('missing dagger');
  const stats = getEffectiveWeaponStats(
    dagger,
    { itemId: 'dagger', equipped: true, materialId: 'steel', elementId: 'fire_3' },
    db,
  );
  assert.equal(stats.damage, (dagger.damage ?? 4) + 6 + 9);
  assert.equal(stats.isMagical, true);
});

test('getMemberCombatSummary 應計入職業加成並忽略損壞裝備', () => {
  const member: PartyMember = {
    id: 'm1',
    name: '測試騎士',
    portraitAssetId: 'portrait_knight',
    raceId: 'human',
    classId: 'knight',
    isHireling: false,
    level: 1,
    xp: 0,
    hp: { current: 20, max: 20 },
    sp: { current: 0, max: 0 },
    stats: {
      might: 14,
      intelligence: 10,
      personality: 10,
      endurance: 12,
      speed: 10,
      accuracy: 12,
      luck: 10,
    },
    status: 'normal',
    skillIds: [],
    spellIds: [],
    inventory: [
      { itemId: 'iron_sword', equipped: true, durability: 20 },
      { itemId: 'leather_armor', equipped: true, durability: 0 },
    ],
  };

  const armor = db.items.find((i) => i.id === 'leather_armor');
  if (!armor) throw new Error('missing leather_armor');
  assert.equal(isSlotBroken(member.inventory[1], armor, true), true);
  assert.ok(getRepairCost(member.inventory[1], armor) >= 5);

  const summaryWithDurability = getMemberCombatSummary(member, db, true);
  // 長劍(8) + 力量修正(+2) + 騎士近戰加成(+3) = 13；護甲耐久為 0 不計 AC
  assert.equal(summaryWithDurability.meleeDamage, 13);
  assert.equal(summaryWithDurability.totalAc, 0);

  const summaryWithoutDurability = getMemberCombatSummary(member, db, false);
  assert.equal(summaryWithoutDurability.totalAc, armor.armorClass ?? 0);
});
