import type { ClassDef, PartyMember } from '../../core/index.ts';
import { assetResolver } from '../../assets/index.ts';

interface PartyBarProps {
  party: PartyMember[];
  classes: ClassDef[];
  activeMemberId?: string;
}

export function PartyBar({ party, classes, activeMemberId }: PartyBarProps) {
  const slots = Array.from({ length: 6 }, (_, i) => party[i] ?? null);

  return (
    <div className="party-bar">
      {slots.map((member, idx) => {
        if (!member) {
          return (
            <div
              key={`empty-${idx}`}
              className="portrait-card"
              style={{ opacity: 0.35, justifyContent: 'center', fontSize: 12 }}
            >
              空位（可招募傭兵）
            </div>
          );
        }

        const cls = classes.find((c) => c.id === member.classId);
        const hpPct = Math.round((member.hp.current / Math.max(1, member.hp.max)) * 100);
        const spPct =
          member.sp.max > 0
            ? Math.round((member.sp.current / member.sp.max) * 100)
            : 0;
        const isActive = member.id === activeMemberId;

        return (
          <div
            key={member.id}
            className={`portrait-card ${isActive ? 'active-turn' : ''}`}
          >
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
              <div style={{ color: '#9aa3b2', fontSize: 10 }}>
                {cls?.name ?? member.classId}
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
