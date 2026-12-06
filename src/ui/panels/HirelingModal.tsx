import { assetResolver } from '../../assets/index.ts';
import type { Database, SaveState } from '../../core/index.ts';

interface HirelingModalProps {
  database: Database;
  save: SaveState;
  isInTown: boolean;
  onRecruit: (templateId: string) => void;
  onClose: () => void;
}

export function HirelingModal({
  database,
  save,
  isInTown,
  onRecruit,
  onClose,
}: HirelingModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <h3 style={{ margin: 0, color: '#d4af37' }}>
            冒險者酒館 — 傭兵招募（目前隊伍 {save.party.length} / 6 人）
          </h3>
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>

        {database.hirelings.length === 0 ? (
          <p style={{ color: '#9aa3b2', fontSize: 13 }}>目前沒有可招募的傭兵。</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {database.hirelings.map((tpl) => {
              const cls = database.classes.find((c) => c.id === tpl.classId);
              const alreadyInParty = save.party.some((m) => m.id === tpl.id);
              const canRecruit =
                isInTown &&
                !alreadyInParty &&
                save.party.length < 6 &&
                save.gold >= tpl.hireCost;

              return (
                <div
                  key={tpl.id}
                  className="panel-box"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <img
                      src={assetResolver.getDataUrl(tpl.portraitAssetId)}
                      alt={tpl.name}
                      className="portrait-img"
                    />
                    <div style={{ fontSize: 12 }}>
                      <strong style={{ fontSize: 14 }}>{tpl.name}</strong>
                      <div style={{ color: '#9aa3b2' }}>
                        Lv.{tpl.level} {cls?.name} · 招募費 {tpl.hireCost} 金幣
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!canRecruit}
                    onClick={() => onRecruit(tpl.id)}
                  >
                    {alreadyInParty ? '已在隊伍中' : '招募加入'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
