import { useEffect, useRef, useState } from 'react';
import type { ClassDef, PartyMember } from '../../core/index.ts';
import type { CombatActionFx, CombatAttackType } from '../../engine/index.ts';
import { assetResolver } from '../../assets/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';

interface PartyBarProps {
  party: PartyMember[];
  classes: ClassDef[];
  activeMemberId?: string;
  recentFx?: CombatActionFx[];
  canRecruit: boolean;
  onSelectMember: (memberId: string) => void;
  onOpenTavern: () => void;
}

export function PartyBar({
  party,
  classes,
  activeMemberId,
  recentFx = [],
  canRecruit,
  onSelectMember,
  onOpenTavern,
}: PartyBarProps) {
  const slots = Array.from({ length: 6 }, (_, i) => party[i] ?? null);
  const prevHpRef = useRef<Record<string, number>>({});
  const seenFxRef = useRef<Set<number>>(new Set());

  const [hitMembers, setHitMembers] = useState<Record<string, number>>({});
  const [attackFx, setAttackFx] = useState<
    Record<string, { type: CombatAttackType; key: number }>
  >({});

  // 偵測隊員 HP 減少 -> 觸發濺血與震動
  useEffect(() => {
    const damagedIds: string[] = [];
    for (const m of party) {
      const prev = prevHpRef.current[m.id];
      if (prev !== undefined && m.hp.current < prev) {
        damagedIds.push(m.id);
      }
      prevHpRef.current[m.id] = m.hp.current;
    }

    if (damagedIds.length === 0) return;
    const stamp = Date.now();
    let clearTimer = 0;
    const raf = requestAnimationFrame(() => {
      setHitMembers((prev) => {
        const next = { ...prev };
        for (const id of damagedIds) next[id] = stamp;
        return next;
      });
      clearTimer = window.setTimeout(() => {
        setHitMembers((prev) => {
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
  }, [party]);

  // 偵測隊員發動攻擊 -> 依攻擊類型觸發行為動畫
  useEffect(() => {
    const newPartyFx = recentFx.filter(
      (fx) => fx.actorKind === 'party' && !seenFxRef.current.has(fx.id),
    );
    if (newPartyFx.length === 0) return;

    for (const fx of newPartyFx) seenFxRef.current.add(fx.id);
    let clearTimer = 0;
    const raf = requestAnimationFrame(() => {
      setAttackFx((prev) => {
        const next = { ...prev };
        for (const fx of newPartyFx) {
          next[fx.actorId] = { type: fx.attackType, key: fx.id };
        }
        return next;
      });
      clearTimer = window.setTimeout(() => {
        setAttackFx((prev) => {
          const next = { ...prev };
          for (const fx of newPartyFx) {
            if (next[fx.actorId]?.key === fx.id) delete next[fx.actorId];
          }
          return next;
        });
      }, 460);
    });
    return () => {
      cancelAnimationFrame(raf);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [recentFx]);

  return (
    <div className="party-bar">
      {slots.map((member, idx) => {
        if (!member) {
          return (
            <div
              key={`empty-${idx}`}
              onClick={canRecruit ? onOpenTavern : undefined}
              className="portrait-card"
              style={{
                opacity: canRecruit ? 0.65 : 0.3,
                justifyContent: 'center',
                fontSize: 12,
                cursor: canRecruit ? 'pointer' : 'not-allowed',
              }}
              title={
                canRecruit
                  ? '點擊開啟冒險者酒館招募傭兵'
                  : '僅限在城鎮地圖招募傭兵'
              }
            >
              + 招募傭兵
            </div>
          );
        }

        const cls = classes.find((c) => c.id === member.classId);
        const hpPct = Math.round(
          (member.hp.current / Math.max(1, member.hp.max)) * 100,
        );
        const spPct =
          member.sp.max > 0
            ? Math.round((member.sp.current / member.sp.max) * 100)
            : 0;
        const isActive = member.id === activeMemberId;
        const isHit = Boolean(hitMembers[member.id]);
        const activeAttack = attackFx[member.id];

        return (
          <div
            key={member.id}
            onClick={() => onSelectMember(member.id)}
            className={`portrait-card ${isActive ? 'active-turn' : ''} ${isHit ? 'fx-hit-shake' : ''} ${activeAttack ? 'fx-lunge-up' : ''}`}
            style={{ cursor: 'pointer', position: 'relative', overflow: 'hidden' }}
            title="點擊查看角色屬性、18格背包與法術書"
          >
            {isHit && <div key={hitMembers[member.id]} className="fx-blood-overlay" />}
            {activeAttack?.type === 'melee' && (
              <div key={activeAttack.key} className="fx-slash-line" />
            )}
            {activeAttack?.type === 'ranged' && (
              <div key={activeAttack.key} className="fx-ranged-streak" />
            )}
            {activeAttack?.type === 'spell' && (
              <div key={activeAttack.key} className="fx-spell-aura" />
            )}

            <img
              src={assetResolver.getDataUrl(member.portraitAssetId)}
              alt={member.name}
              className="portrait-img"
            />
            <div style={{ flex: 1, minWidth: 0, fontSize: 11 }}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontWeight: 700,
                }}
              >
                <span>{member.name}</span>
                <span style={{ color: '#9aa3b2' }}>Lv.{member.level}</span>
              </div>
              <div style={{ color: '#9aa3b2', fontSize: 10, display: 'flex', gap: 4 }}>
                <span>{cls?.name ?? member.classId}</span>
                {member.status !== 'normal' && (
                  <span style={{ color: '#f87171', fontWeight: 700 }}>
                    [{zhTW.status[member.status]}]
                  </span>
                )}
              </div>
              <div style={{ marginTop: 2 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>HP</span>
                  <span>
                    {member.hp.current}/{member.hp.max}
                  </span>
                </div>
                <div className="bar-track">
                  <div className="bar-fill-hp" style={{ width: `${hpPct}%` }} />
                </div>
              </div>
              {member.sp.max > 0 && (
                <div style={{ marginTop: 2 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>SP</span>
                    <span>
                      {member.sp.current}/{member.sp.max}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill-sp" style={{ width: `${spPct}%` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
