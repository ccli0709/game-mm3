import { useState } from 'react';
import { assetResolver } from '../../assets/index.ts';
import type { Database, PartyMember } from '../../core/index.ts';
import {
  calculateRetreatChance,
  getEquippedWeaponDamage,
  type CombatState,
} from '../../engine/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';

interface CombatOverlayProps {
  combat: CombatState;
  party: PartyMember[];
  database: Database;
  facingEnemy: boolean;
  onAttack: (mode: 'melee' | 'ranged') => void;
  onCastSpell: (spellId: string) => void;
  onDefend: () => void;
  onRetreat: () => void;
  onCloseResult: () => void;
}

export function CombatOverlay({
  combat,
  party,
  database,
  facingEnemy,
  onAttack,
  onCastSpell,
  onDefend,
  onRetreat,
  onCloseResult,
}: CombatOverlayProps) {
  const [showSpells, setShowSpells] = useState(false);

  const currentActor = combat.turnQueue[combat.currentTurnIndex];
  const activeMember =
    currentActor?.kind === 'party'
      ? party.find((m) => m.id === currentActor.id)
      : undefined;

  const isRangedPhase = combat.distance >= 2;
  const canMove = combat.distance >= 2;
  const canRetreat = combat.distance <= 1;
  const retreatPct = Math.round(calculateRetreatChance(combat, party) * 100);
  const hasRangedWeapon = activeMember
    ? getEquippedWeaponDamage(activeMember, database, 'ranged').hasWeapon
    : false;

  const memberSpells = activeMember
    ? database.spells.filter(
        (s) =>
          activeMember.spellIds.includes(s.id) &&
          (s.effectType === 'damage' || s.effectType === 'heal'),
      )
    : [];

  return (
    <div
      className="combat-overlay"
      style={{
        background: isRangedPhase
          ? 'rgba(8, 10, 14, 0.32)'
          : 'rgba(8, 10, 14, 0.82)',
      }}
    >
      {/* 上方階段條 */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'rgba(23, 27, 36, 0.92)',
          padding: '8px 14px',
          borderRadius: 6,
          border: '1px solid #8a6d3b',
        }}
      >
        <strong style={{ color: isRangedPhase ? '#38bdf8' : '#f87171' }}>
          {isRangedPhase
            ? `${zhTW.combat.rangedPhase.replace('{distance}', String(combat.distance))}（${canMove ? '可自由移動' : '無法移動'}）`
            : `${zhTW.combat.meleePhase}（無法移動）`}
          {!facingEnemy && (
            <span style={{ color: '#fbbf24', marginLeft: 8 }}>
              [未面向敵人，請按 Q/E 轉向]
            </span>
          )}
        </strong>
        {activeMember && combat.result === 'ongoing' && (
          <span>目前行動：{activeMember.name}（隨機目標）</span>
        )}
      </div>

      {/* 中央敵人狀態展示區（僅顯示，不提供手動指定目標） */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 16,
          alignItems: 'center',
          flex: 1,
        }}
      >
        {combat.enemies.map((enemy) => {
          const isDead = enemy.hp <= 0;
          return (
            <div
              key={enemy.instanceId}
              style={{
                background: 'rgba(23, 27, 36, 0.78)',
                border: '1px solid #2d3548',
                borderRadius: 8,
                padding: 10,
                color: '#e6e2d8',
                opacity: isDead ? 0.3 : 1,
                minWidth: 120,
                textAlign: 'center',
              }}
            >
              <img
                src={assetResolver.getDataUrl(enemy.spriteAssetId)}
                alt={enemy.name}
                style={{ width: 64, height: 64, imageRendering: 'pixelated' }}
              />
              <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                {enemy.name}
              </div>
              <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                HP {enemy.hp}/{enemy.maxHp}
              </div>
            </div>
          );
        })}
      </div>

      {/* 下方戰鬥紀錄與指令列 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto',
          gap: 12,
          background: 'rgba(23, 27, 36, 0.94)',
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
                disabled={isRangedPhase}
                onClick={() => onAttack('melee')}
              >
                {zhTW.combat.attackMelee}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isRangedPhase || !hasRangedWeapon || !facingEnemy}
                onClick={() => onAttack('ranged')}
                title={!facingEnemy ? '必須面向敵人才能射擊' : undefined}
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
              <button
                type="button"
                className="btn btn-danger"
                disabled={!canRetreat}
                onClick={onRetreat}
                title={
                  canRetreat
                    ? `撤離成功率隨敵人強度降低（目前約 ${retreatPct}%）`
                    : '距離 2~3 格時請直接移動脫離'
                }
              >
                {canRetreat ? `${zhTW.combat.retreat} (${retreatPct}%)` : zhTW.combat.retreat}
              </button>
            </div>
            {showSpells && memberSpells.length > 0 && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {memberSpells.map((spell) => {
                  const needsFacing = spell.effectType === 'damage' && !facingEnemy;
                  return (
                    <button
                      key={spell.id}
                      type="button"
                      className="btn"
                      disabled={
                        (activeMember?.sp.current ?? 0) < spell.spCost || needsFacing
                      }
                      title={needsFacing ? '必須面向敵人才能施放攻擊法術' : undefined}
                      onClick={() => {
                        onCastSpell(spell.id);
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
