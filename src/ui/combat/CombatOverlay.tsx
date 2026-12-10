import { useEffect, useRef, useState } from 'react';
import { assetResolver } from '../../assets/index.ts';
import type { Database, PartyMember } from '../../core/index.ts';
import {
  calculateRetreatChance,
  getEquippedWeaponDamage,
  type CombatAttackType,
  type CombatState,
} from '../../engine/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';
import { DevComponentTag } from '../DevComponentTag.tsx';

interface CombatOverlayProps {
  combat: CombatState;
  party: PartyMember[];
  database: Database;
  facingEnemy: boolean;
  lineOfSightBlockedBy?: 'wall' | 'forest' | 'mountain';
  visibility?: number;
  enableDurability?: boolean;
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
  lineOfSightBlockedBy,
  visibility = 1.0,
  enableDurability = false,
  onAttack,
  onCastSpell,
  onDefend,
  onRetreat,
  onCloseResult,
}: CombatOverlayProps) {
  const [showSpells, setShowSpells] = useState(false);

  const prevEnemyHpRef = useRef<Record<string, number>>({});
  const seenFxRef = useRef<Set<number>>(new Set());
  const [hitEnemies, setHitEnemies] = useState<Record<string, number>>({});
  const [enemyAttackFx, setEnemyAttackFx] = useState<
    Record<string, { type: CombatAttackType; key: number }>
  >({});
  const [partyIncomingFx, setPartyIncomingFx] = useState<{
    type: CombatAttackType;
    key: number;
  } | null>(null);

  // 偵測敵人 HP 減少 -> 觸發濺血與震動
  useEffect(() => {
    const damagedIds: string[] = [];
    for (const enemy of combat.enemies) {
      const prev = prevEnemyHpRef.current[enemy.instanceId];
      if (prev !== undefined && enemy.hp < prev) {
        damagedIds.push(enemy.instanceId);
      }
      prevEnemyHpRef.current[enemy.instanceId] = enemy.hp;
    }

    if (damagedIds.length === 0) return;
    const stamp = Date.now();
    let clearTimer = 0;
    const raf = requestAnimationFrame(() => {
      setHitEnemies((prev) => {
        const next = { ...prev };
        for (const id of damagedIds) next[id] = stamp;
        return next;
      });
      clearTimer = window.setTimeout(() => {
        setHitEnemies((prev) => {
          const next = { ...prev };
          for (const id of damagedIds) {
            if (next[id] === stamp) delete next[id];
          }
          return next;
        });
      }, 480);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [combat.enemies]);

  // 偵測敵人或我方的攻擊行為 -> 依攻擊類型顯示行為動畫
  useEffect(() => {
    const fresh = combat.recentFx.filter((fx) => !seenFxRef.current.has(fx.id));
    if (fresh.length === 0) return;

    for (const fx of fresh) seenFxRef.current.add(fx.id);

    const enemyActs = fresh.filter((fx) => fx.actorKind === 'enemy');
    const partyActs = fresh.filter((fx) => fx.actorKind === 'party');

    let clearTimer = 0;
    const raf = requestAnimationFrame(() => {
      if (enemyActs.length > 0) {
        setEnemyAttackFx((prev) => {
          const next = { ...prev };
          for (const fx of enemyActs) {
            next[fx.actorId] = { type: fx.attackType, key: fx.id };
          }
          return next;
        });
      }
      if (partyActs.length > 0) {
        const last = partyActs[partyActs.length - 1];
        setPartyIncomingFx({ type: last.attackType, key: last.id });
      }
      clearTimer = window.setTimeout(() => {
        setEnemyAttackFx((prev) => {
          const next = { ...prev };
          for (const fx of enemyActs) {
            if (next[fx.actorId]?.key === fx.id) delete next[fx.actorId];
          }
          return next;
        });
        setPartyIncomingFx(null);
      }, 460);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [combat.recentFx]);

  const currentActor = combat.turnQueue[combat.currentTurnIndex];
  const activeMember =
    currentActor?.kind === 'party'
      ? party.find((m) => m.id === currentActor.id)
      : undefined;

  const blockedLabel =
    lineOfSightBlockedBy === 'forest'
      ? '森林'
      : lineOfSightBlockedBy === 'mountain'
        ? '山脈'
        : lineOfSightBlockedBy === 'wall'
          ? '牆壁'
          : null;
  const hasLos = !blockedLabel;
  const isRangedPhase = combat.distance >= 2;
  const canMove = combat.distance >= 2;
  const canRetreat = combat.distance <= 1;
  const retreatPct = Math.round(calculateRetreatChance(combat, party) * 100);
  const hasRangedWeapon = activeMember
    ? getEquippedWeaponDamage(activeMember, database, 'ranged', enableDurability)
        .hasWeapon
    : false;

  const memberSpells = activeMember
    ? database.spells.filter(
        (s) =>
          activeMember.spellIds.includes(s.id) &&
          (s.effectType === 'damage' ||
            s.effectType === 'heal' ||
            s.effectType === 'buff'),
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
      <DevComponentTag name="CombatOverlay.tsx" corner="top-left" />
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
            : `${zhTW.combat.meleePhase}（無法移動，可轉向）`}
          {!facingEnemy && (
            <span style={{ color: '#fbbf24', marginLeft: 8 }}>
              [未面向敵人，請按 Q/E 轉向]
            </span>
          )}
          {blockedLabel && (
            <span style={{ color: '#f87171', marginLeft: 8 }}>
              [視線受{blockedLabel}阻擋，無法攻擊]
            </span>
          )}
          {visibility < 1 && (
            <span style={{ color: '#94a3b8', marginLeft: 8 }}>
              [能見度 {Math.round(visibility * 100)}%]
            </span>
          )}
        </strong>
        {activeMember && combat.result === 'ongoing' && (
          <span>目前行動：{activeMember.name}（隨機目標）</span>
        )}
      </div>

      {/* 中央敵人狀態展示區（含受傷濺血震動 & 攻擊行為動畫） */}
      <div
        style={{
          position: 'relative',
          display: 'flex',
          justifyContent: 'center',
          gap: 16,
          alignItems: 'center',
          flex: 1,
        }}
      >
        {partyIncomingFx?.type === 'melee' && (
          <div key={partyIncomingFx.key} className="fx-slash-line" />
        )}
        {partyIncomingFx?.type === 'ranged' && (
          <div key={partyIncomingFx.key} className="fx-ranged-streak" />
        )}
        {partyIncomingFx?.type === 'spell' && (
          <div key={partyIncomingFx.key} className="fx-spell-aura" />
        )}

        {combat.enemies.map((enemy) => {
          const isDead = enemy.hp <= 0;
          const isHit = Boolean(hitEnemies[enemy.instanceId]);
          const enemyAct = enemyAttackFx[enemy.instanceId];

          return (
            <div
              key={enemy.instanceId}
              className={`${isHit ? 'fx-hit-shake' : ''} ${enemyAct ? 'fx-lunge-down' : ''}`}
              style={{
                position: 'relative',
                overflow: 'hidden',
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
              {isHit && (
                <div key={hitEnemies[enemy.instanceId]} className="fx-blood-overlay" />
              )}
              {enemyAct?.type === 'melee' && (
                <div key={enemyAct.key} className="fx-slash-line" />
              )}
              {enemyAct?.type === 'ranged' && (
                <div key={enemyAct.key} className="fx-ranged-streak" />
              )}

              <img
                src={assetResolver.getDataUrl(enemy.spriteAssetId)}
                alt={enemy.name}
                style={{ width: 64, height: 64, imageRendering: 'pixelated' }}
              />
              <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                {enemy.name}
              </div>
              {enemy.physicalImmune && (
                <div style={{ fontSize: 10, color: '#38bdf8' }}>
                  [物理免疫]
                </div>
              )}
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
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              alignSelf: 'end',
              justifyContent: 'flex-end',
            }}
          >
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isRangedPhase || !hasLos}
                onClick={() => onAttack('melee')}
                title={blockedLabel ? `視線受${blockedLabel}阻擋` : undefined}
              >
                {zhTW.combat.attackMelee}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!isRangedPhase || !hasRangedWeapon || !facingEnemy || !hasLos}
                onClick={() => onAttack('ranged')}
                title={
                  blockedLabel
                    ? `視線受${blockedLabel}阻擋`
                    : !facingEnemy
                      ? '必須面向敵人才能射擊'
                      : undefined
                }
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
                  const needsLos = spell.effectType === 'damage' && !hasLos;
                  return (
                    <button
                      key={spell.id}
                      type="button"
                      className="btn"
                      disabled={
                        (activeMember?.sp.current ?? 0) < spell.spCost ||
                        needsFacing ||
                        needsLos
                      }
                      title={
                        needsLos
                          ? `視線受${blockedLabel}阻擋`
                          : needsFacing
                            ? '必須面向敵人才能施放攻擊法術'
                            : undefined
                      }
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
          <div style={{ display: 'flex', alignItems: 'flex-end', alignSelf: 'end' }}>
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
