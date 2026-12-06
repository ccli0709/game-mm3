import { useState } from 'react';
import { assetResolver } from '../../assets/index.ts';
import type { Database, PartyMember } from '../../core/index.ts';
import { getEquippedWeaponDamage, type CombatState } from '../../engine/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';

interface CombatOverlayProps {
  combat: CombatState;
  party: PartyMember[];
  database: Database;
  onAttack: (targetEnemyId: string, mode: 'melee' | 'ranged') => void;
  onCastSpell: (spellId: string, targetId?: string) => void;
  onDefend: () => void;
  onRetreat: () => void;
  onCloseResult: () => void;
}

export function CombatOverlay({
  combat,
  party,
  database,
  onAttack,
  onCastSpell,
  onDefend,
  onRetreat,
  onCloseResult,
}: CombatOverlayProps) {
  const aliveEnemies = combat.enemies.filter((e) => e.hp > 0);
  const [selectedEnemyId, setSelectedEnemyId] = useState<string>(
    aliveEnemies[0]?.instanceId ?? '',
  );
  const [showSpells, setShowSpells] = useState(false);

  const activeEnemyId = aliveEnemies.some((e) => e.instanceId === selectedEnemyId)
    ? selectedEnemyId
    : aliveEnemies[0]?.instanceId ?? '';

  const currentActor = combat.turnQueue[combat.currentTurnIndex];
  const activeMember =
    currentActor?.kind === 'party'
      ? party.find((m) => m.id === currentActor.id)
      : undefined;

  const isRangedPhase = combat.distance > 0;
  const hasRangedWeapon = activeMember
    ? getEquippedWeaponDamage(activeMember, database, 'ranged').hasWeapon
    : false;

  const memberSpells = activeMember
    ? database.spells.filter((s) => activeMember.spellIds.includes(s.id))
    : [];

  return (
    <div className="combat-overlay">
      {/* 上方階段條 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: '#171b24',
          padding: '8px 14px',
          borderRadius: 6,
          border: '1px solid #8a6d3b',
        }}
      >
        <strong style={{ color: isRangedPhase ? '#38bdf8' : '#f87171' }}>
          {isRangedPhase
            ? zhTW.combat.rangedPhase.replace('{distance}', String(combat.distance))
            : zhTW.combat.meleePhase}
        </strong>
        {activeMember && combat.result === 'ongoing' && (
          <span>目前行動：{activeMember.name}</span>
        )}
      </div>

      {/* 中央敵人展示區 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 20,
          alignItems: 'center',
          flex: 1,
        }}
      >
        {combat.enemies.map((enemy) => {
          const isDead = enemy.hp <= 0;
          const isSelected = enemy.instanceId === activeEnemyId && !isDead;
          return (
            <button
              key={enemy.instanceId}
              type="button"
              disabled={isDead}
              onClick={() => setSelectedEnemyId(enemy.instanceId)}
              style={{
                background: isSelected ? 'rgba(212, 175, 55, 0.16)' : 'rgba(23,27,36,0.85)',
                border: isSelected ? '2px solid #d4af37' : '1px solid #2d3548',
                borderRadius: 8,
                padding: 12,
                color: '#e6e2d8',
                cursor: isDead ? 'default' : 'pointer',
                opacity: isDead ? 0.3 : 1,
                minWidth: 130,
              }}
            >
              <img
                src={assetResolver.getDataUrl(enemy.spriteAssetId)}
                alt={enemy.name}
                style={{ width: 72, height: 72, imageRendering: 'pixelated' }}
              />
              <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                {enemy.name}
              </div>
              <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                HP {enemy.hp}/{enemy.maxHp}
              </div>
            </button>
          );
        })}
      </div>

      {/* 下方戰鬥紀錄與指令列 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 12,
          background: '#171b24',
          border: '1px solid #8a6d3b',
          borderRadius: 8,
          padding: 12,
        }}
      >
        <div
          style={{
            maxHeight: 96,
            overflowY: 'auto',
            fontSize: 12,
            lineHeight: 1.5,
            color: '#cbd5e1',
          }}
        >
          {combat.logs.slice(-6).map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </div>

        {combat.result === 'ongoing' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isRangedPhase || !activeEnemyId}
                onClick={() => onAttack(activeEnemyId, 'melee')}
              >
                {zhTW.combat.attackMelee}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isRangedPhase || !hasRangedWeapon || !activeEnemyId}
                onClick={() => onAttack(activeEnemyId, 'ranged')}
              >
                {zhTW.combat.attackRanged}
              </button>
              <button
                type="button"
                className="btn"
                disabled={memberSpells.length === 0}
                onClick={() => setShowSpells((v) => !v)}
              >
                {zhTW.combat.castSpell}
              </button>
              <button type="button" className="btn" onClick={onDefend}>
                {zhTW.combat.defend}
              </button>
              <button type="button" className="btn btn-danger" onClick={onRetreat}>
                {zhTW.combat.retreat}
              </button>
            </div>
            {showSpells && memberSpells.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {memberSpells.map((spell) => {
                  const targetId =
                    spell.effectType === 'heal'
                      ? party.find((m) => m.hp.current > 0)?.id
                      : activeEnemyId;
                  return (
                    <button
                      key={spell.id}
                      type="button"
                      className="btn"
                      disabled={(activeMember?.sp.current ?? 0) < spell.spCost}
                      onClick={() => {
                        onCastSpell(spell.id, targetId);
                        setShowSpells(false);
                      }}
                    >
                      {spell.name} ({spell.spCost} SP)
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={onCloseResult}
            >
              {combat.result === 'victory'
                ? '領取戰利品並繼續'
                : combat.result === 'retreated'
                  ? '返回地圖'
                  : '重新開始'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
