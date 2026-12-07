import { assetResolver } from '../../assets/index.ts';
import {
  formatItemInstanceName,
  getItemMaxDurability,
  getSlotDurability,
  isDurableEquipment,
  isSlotBroken,
  resolveElementAffix,
  resolveMaterial,
  type Database,
  type PartyMember,
  type SaveState,
} from '../../core/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';

interface PartyCharacterModalProps {
  member: PartyMember;
  database: Database;
  save: SaveState;
  enableDurability?: boolean;
  onToggleEquip: (memberId: string, slotIndex: number) => void;
  onUseItem: (memberId: string, slotIndex: number) => void;
  onDropItem: (memberId: string, slotIndex: number) => void;
  onCastSpell: (
    memberId: string,
    spellId: string,
    beaconAction?: 'set' | 'recall',
  ) => void;
  onDismissHireling: (memberId: string) => void;
  onClose: () => void;
}

export function PartyCharacterModal({
  member,
  database,
  save,
  enableDurability = false,
  onToggleEquip,
  onUseItem,
  onDropItem,
  onCastSpell,
  onDismissHireling,
  onClose,
}: PartyCharacterModalProps) {
  const race = database.races.find((r) => r.id === member.raceId);
  const cls = database.classes.find((c) => c.id === member.classId);
  const learnedSpells = database.spells.filter((s) =>
    member.spellIds.includes(s.id),
  );
  const learnedSkills = database.skills.filter((s) =>
    member.skillIds.includes(s.id),
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(700px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img
              src={assetResolver.getDataUrl(member.portraitAssetId)}
              alt={member.name}
              className="portrait-img"
            />
            <div>
              <h3 style={{ margin: 0, color: '#d4af37' }}>
                {member.name} {member.isHireling ? '（傭兵）' : ''}
              </h3>
              <div style={{ fontSize: 12, color: '#9aa3b2' }}>
                Lv.{member.level} {race?.name} {cls?.name} · EXP: {member.xp}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {member.isHireling && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onDismissHireling(member.id);
                  onClose();
                }}
              >
                解僱傭兵
              </button>
            )}
            <button type="button" className="btn" onClick={onClose}>
              關閉
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '220px 1fr',
            gap: 12,
          }}
        >
          {/* 左欄：屬性與技能 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="panel-box" style={{ fontSize: 12 }}>
              <div className="panel-title">
                <span>七大主屬性</span>
              </div>
              {Object.entries(member.stats).map(([key, val]) => (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '2px 0',
                  }}
                >
                  <span style={{ color: '#9aa3b2' }}>
                    {zhTW.stats[key as keyof typeof zhTW.stats]}
                  </span>
                  <strong>{val}</strong>
                </div>
              ))}
            </div>

            <div className="panel-box" style={{ fontSize: 12 }}>
              <div className="panel-title">
                <span>元素抗力</span>
                <span style={{ color: member.status === 'normal' ? '#4ade80' : '#f87171' }}>
                  {zhTW.status[member.status]}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <span>火：{member.resistances?.fire ?? 0}%</span>
                <span>電：{member.resistances?.electric ?? 0}%</span>
                <span>冷：{member.resistances?.cold ?? 0}%</span>
                <span>酸毒：{member.resistances?.acid ?? 0}%</span>
                <span>魔法：{member.resistances?.magic ?? 0}%</span>
              </div>
            </div>

            <div className="panel-box" style={{ fontSize: 12 }}>
              <div className="panel-title">
                <span>次要技能</span>
              </div>
              {learnedSkills.length === 0 ? (
                <span style={{ color: '#9aa3b2' }}>尚未習得技能</span>
              ) : (
                learnedSkills.map((sk) => (
                  <div key={sk.id} style={{ marginBottom: 4 }}>
                    <strong>{sk.name}</strong>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* 右欄：18 格背包與非戰鬥法術書 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="panel-box">
              <div className="panel-title">
                <span>背包（{member.inventory.length} / 18 格）</span>
              </div>
              {member.inventory.length === 0 ? (
                <div style={{ fontSize: 12, color: '#9aa3b2' }}>背包空空如也</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {member.inventory.map((slot, idx) => {
                    const item = database.items.find((i) => i.id === slot.itemId);
                    if (!item) return null;
                    const showDur = enableDurability && isDurableEquipment(item);
                    const maxDur = showDur ? getItemMaxDurability(item) : 0;
                    const curDur = showDur ? getSlotDurability(slot, item) : 0;
                    const broken = isSlotBroken(slot, item, enableDurability);
                    const displayName = formatItemInstanceName(item, slot, database);
                    const mat = resolveMaterial(slot.materialId ?? item.material, database);
                    const elem = resolveElementAffix(slot.elementId, database);
                    return (
                      <div
                        key={`${slot.itemId}-${idx}`}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          background: '#131722',
                          padding: '6px 8px',
                          borderRadius: 4,
                          border: broken
                            ? '1px solid #f87171'
                            : slot.equipped
                              ? '1px solid #d4af37'
                              : '1px solid #2d3548',
                          fontSize: 12,
                        }}
                      >
                        <div>
                          <strong>{displayName}</strong>
                          {slot.equipped && (
                            <span style={{ color: '#d4af37', marginLeft: 6 }}>
                              [已裝備]
                            </span>
                          )}
                          {broken && (
                            <span style={{ color: '#f87171', marginLeft: 6 }}>
                              [已損壞]
                            </span>
                          )}
                          {showDur && !broken && (
                            <span
                              style={{
                                color: curDur < maxDur ? '#fbbf24' : '#9aa3b2',
                                marginLeft: 6,
                                fontSize: 11,
                              }}
                            >
                              (耐久 {curDur}/{maxDur})
                            </span>
                          )}
                          <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                            {item.description}
                            {mat && (
                              <span style={{ color: '#cbd5e1', marginLeft: 6 }}>
                                [{mat.name}: 傷害{mat.dmgMod >= 0 ? '+' : ''}
                                {mat.dmgMod}/AC{mat.acMod >= 0 ? '+' : ''}
                                {mat.acMod}]
                              </span>
                            )}
                            {elem && (
                              <span style={{ color: '#38bdf8', marginLeft: 6 }}>
                                [{elem.name}Lv.{elem.tier}: 傷害+{elem.damageBonus}/抗性+
                                {elem.resistanceBonus}%]
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {item.type === 'consumable' || item.type === 'scroll' ? (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() => onUseItem(member.id, idx)}
                            >
                              {item.type === 'scroll' ? '使用卷軸' : '使用'}
                            </button>
                          ) : item.type !== 'quest_key' ? (
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              disabled={!slot.equipped && broken}
                              onClick={() => onToggleEquip(member.id, idx)}
                            >
                              {slot.equipped ? '卸下' : '裝備'}
                            </button>
                          ) : null}
                          {item.type !== 'quest_key' && (
                            <button
                              type="button"
                              className="btn btn-danger"
                              style={{ padding: '2px 6px', fontSize: 11 }}
                              onClick={() => onDropItem(member.id, idx)}
                            >
                              丟棄
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="panel-box">
              <div className="panel-title">
                <span>法術書（非戰鬥施法）</span>
                <span>
                  SP {member.sp.current}/{member.sp.max}
                </span>
              </div>
              {learnedSpells.length === 0 ? (
                <div style={{ fontSize: 12, color: '#9aa3b2' }}>
                  此角色不會施放法術
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {learnedSpells.map((spell) => {
                    const canCast =
                      member.sp.current >= spell.spCost &&
                      (spell.effectType === 'heal' ||
                        spell.effectType === 'buff' ||
                        spell.effectType === 'utility');
                    if (spell.id === 'lloyds_beacon') {
                      return (
                        <div
                          key={spell.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 12,
                            background: '#131722',
                            padding: '6px 8px',
                            borderRadius: 4,
                          }}
                        >
                          <div>
                            <strong>{spell.name}</strong> ({spell.spCost} SP)
                            {save.lloydsBeacon && (
                              <div style={{ fontSize: 11, color: '#38bdf8' }}>
                                信標已設於 ({save.lloydsBeacon.x},{' '}
                                {save.lloydsBeacon.y})
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={!canCast}
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() =>
                                onCastSpell(member.id, spell.id, 'set')
                              }
                            >
                              設置信標
                            </button>
                            <button
                              type="button"
                              className="btn"
                              disabled={!canCast || !save.lloydsBeacon}
                              style={{ padding: '2px 8px', fontSize: 11 }}
                              onClick={() =>
                                onCastSpell(member.id, spell.id, 'recall')
                              }
                            >
                              傳送返回
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={spell.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 12,
                          background: '#131722',
                          padding: '6px 8px',
                          borderRadius: 4,
                        }}
                      >
                        <div>
                          <strong>{spell.name}</strong> ({spell.spCost} SP)
                          <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                            {spell.description}
                          </div>
                        </div>
                        {canCast && (
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '2px 8px', fontSize: 11 }}
                            onClick={() => onCastSpell(member.id, spell.id)}
                          >
                            施放
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
