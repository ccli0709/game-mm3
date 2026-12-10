import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { assetResolver } from '../../assets/index.ts';
import {
  formatItemInstanceName,
  getEffectiveWeaponStats,
  getItemMaxDurability,
  getMemberCombatSummary,
  getMemberEffectiveResistances,
  getSlotDurability,
  isAffixableEquipment,
  isDurableEquipment,
  isSlotBroken,
  resolveElementAffix,
  resolveMaterial,
  type AffixElementType,
  type Database,
  type PartyMember,
  type SaveState,
} from '../../core/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';
import { DevComponentTag } from '../DevComponentTag.tsx';

const ELEMENT_SHORT_LABELS: Record<AffixElementType, string> = {
  fire: '火',
  electric: '電',
  cold: '冷',
  acid: '酸毒',
  magic: '魔法',
};

interface PartyCharacterModalProps {
  member: PartyMember;
  database: Database;
  save: SaveState;
  enableDurability?: boolean;
  onSelectMember?: (memberId: string) => void;
  onToggleEquip: (memberId: string, slotIndex: number) => void;
  onUseItem: (memberId: string, slotIndex: number) => void;
  onDropItem: (memberId: string, slotIndex: number) => void;
  onTransferItem?: (
    fromMemberId: string,
    slotIndex: number,
    toMemberId: string,
  ) => void;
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
  onSelectMember,
  onToggleEquip,
  onUseItem,
  onDropItem,
  onTransferItem,
  onCastSpell,
  onDismissHireling,
  onClose,
}: PartyCharacterModalProps) {
  const [rightTab, setRightTab] = useState<'inventory' | 'spells'>('inventory');
  const [transferringSlotIdx, setTransferringSlotIdx] = useState<number | null>(
    null,
  );

  const race = database.races.find((r) => r.id === member.raceId);
  const cls = database.classes.find((c) => c.id === member.classId);
  const learnedSpells = database.spells.filter((s) =>
    member.spellIds.includes(s.id),
  );
  const learnedSkills = database.skills.filter((s) =>
    member.skillIds.includes(s.id),
  );
  const effectiveResistances = getMemberEffectiveResistances(
    member,
    database,
    enableDurability,
  );
  const combatSummary = getMemberCombatSummary(
    member,
    database,
    enableDurability,
  );

  const partyIndex = save.party.findIndex((m) => m.id === member.id);
  const switchPartyMember = (delta: number) => {
    if (!onSelectMember || save.party.length <= 1 || partyIndex === -1) return;
    const nextIdx = (partyIndex + delta + save.party.length) % save.party.length;
    setTransferringSlotIdx(null);
    onSelectMember(save.party[nextIdx].id);
  };

  const sortedInventory = member.inventory
    .map((slot, origIdx) => ({ slot, origIdx }))
    .sort((a, b) => Number(b.slot.equipped) - Number(a.slot.equipped));

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          maxWidth: '96vw',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {onSelectMember && save.party.length > 1 && (
          <button
            type="button"
            className="btn"
            title="切換上一位隊員"
            style={{ padding: '12px 8px', height: 64 }}
            onClick={() => switchPartyMember(-1)}
          >
            <ChevronLeft size={20} />
          </button>
        )}

        <div
          className="modal-card"
          style={{ width: 'min(700px, 84vw)' }}
        >
          <DevComponentTag name="PartyCharacterModal.tsx" corner="bottom-left" />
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
                <span>戰鬥總計（含裝備）</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#9aa3b2' }}>總傷害（近戰）</span>
                <strong>{combatSummary.meleeDamage}</strong>
              </div>
              {combatSummary.rangedDamage !== null && (
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                  <span style={{ color: '#9aa3b2' }}>總傷害（遠距）</span>
                  <strong>{combatSummary.rangedDamage}</strong>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#9aa3b2' }}>命中修正</span>
                <strong>
                  {combatSummary.hitBonus >= 0 ? '+' : ''}
                  {combatSummary.hitBonus}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#9aa3b2' }}>魔法破防</span>
                <strong style={{ color: combatSummary.isMagical ? '#38bdf8' : '#9aa3b2' }}>
                  {combatSummary.isMagical ? '具備' : '無'}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                <span style={{ color: '#9aa3b2' }}>總防禦 (AC)</span>
                <strong>{combatSummary.totalAc}</strong>
              </div>
            </div>

            <div className="panel-box" style={{ fontSize: 12 }}>
              <div className="panel-title">
                <span>元素抗力</span>
                <span style={{ color: member.status === 'normal' ? '#4ade80' : '#f87171' }}>
                  {zhTW.status[member.status]}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                <span>火：{effectiveResistances.fire}%</span>
                <span>電：{effectiveResistances.electric}%</span>
                <span>冷：{effectiveResistances.cold}%</span>
                <span>酸毒：{effectiveResistances.acid}%</span>
                <span>魔法：{effectiveResistances.magic}%</span>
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

          {/* 右欄：背包 / 法術書分頁 */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`btn ${rightTab === 'inventory' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setRightTab('inventory')}
              >
                背包（{member.inventory.length} / 18）
              </button>
              <button
                type="button"
                className={`btn ${rightTab === 'spells' ? 'btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setRightTab('spells')}
              >
                法術書（{learnedSpells.length}）
              </button>
            </div>

            {rightTab === 'inventory' ? (
              <div className="panel-box">
                <div className="panel-title">
                  <span>背包（{member.inventory.length} / 18 格）</span>
                  <span style={{ fontSize: 11, color: '#9aa3b2' }}>
                    武器/防具限各 1 · 飾品限 3
                  </span>
                </div>
                {sortedInventory.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#9aa3b2' }}>背包空空如也</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {sortedInventory.map(({ slot, origIdx }) => {
                      const item = database.items.find((i) => i.id === slot.itemId);
                      if (!item) return null;
                      const showDur = enableDurability && isDurableEquipment(item);
                      const maxDur = showDur ? getItemMaxDurability(item) : 0;
                      const curDur = showDur ? getSlotDurability(slot, item) : 0;
                      const broken = isSlotBroken(slot, item, enableDurability);
                      const displayName = formatItemInstanceName(item, slot, database);
                      const mat = resolveMaterial(slot.materialId ?? item.material, database);
                      const elem = resolveElementAffix(slot.elementId, database);
                      const isEquipment = isAffixableEquipment(item);
                      const isWeapon =
                        item.type === 'weapon_melee' || item.type === 'weapon_ranged';
                      const finalWeaponStats = isWeapon
                        ? getEffectiveWeaponStats(item, slot, database)
                        : null;
                      const finalAc = Math.max(
                        0,
                        (item.armorClass ?? 0) + (mat?.acMod ?? 0),
                      );
                      const isTransferring = transferringSlotIdx === origIdx;
                      const otherMembers = save.party.filter(
                        (m) => m.id !== member.id,
                      );

                      return (
                        <div
                          key={`${slot.itemId}-${origIdx}`}
                          style={{
                            position: 'relative',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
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
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 8,
                            }}
                          >
                            <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                              <strong>{displayName}</strong>
                              <HintBadge>
                                {isEquipment ? (
                                  <>
                                    <div style={{ color: '#d4af37', fontWeight: 700 }}>
                                      原始物品：{item.name}
                                    </div>
                                    <div style={{ color: '#9aa3b2' }}>
                                      {item.description}
                                    </div>
                                    <div>
                                      原始屬性：
                                      {isWeapon
                                        ? `傷害 ${item.damage ?? 0}`
                                        : `防禦 AC ${item.armorClass ?? 0}`}
                                    </div>
                                    {mat ? (
                                      <div>
                                        材質「{mat.name}」：傷害 {mat.dmgMod >= 0 ? '+' : ''}
                                        {mat.dmgMod} / AC {mat.acMod >= 0 ? '+' : ''}
                                        {mat.acMod} / 命中 {mat.hitMod >= 0 ? '+' : ''}
                                        {mat.hitMod}
                                      </div>
                                    ) : (
                                      <div style={{ color: '#64748b' }}>材質：無</div>
                                    )}
                                    {elem ? (
                                      <div style={{ color: '#38bdf8' }}>
                                        元素「{elem.name} Lv.{elem.tier}」：傷害 +
                                        {elem.damageBonus} / {ELEMENT_SHORT_LABELS[elem.element]}抗性 +
                                        {elem.resistanceBonus}%
                                      </div>
                                    ) : (
                                      <div style={{ color: '#64748b' }}>元素：無</div>
                                    )}
                                  </>
                                ) : (
                                  <div style={{ color: '#e6e2d8' }}>
                                    {item.description}
                                  </div>
                                )}
                              </HintBadge>
                              {slot.equipped && (
                                <span style={{ color: '#d4af37' }}>[已裝備]</span>
                              )}
                              {broken && (
                                <span style={{ color: '#f87171' }}>[已損壞]</span>
                              )}
                              {showDur && !broken && (
                                <span
                                  style={{
                                    color: curDur < maxDur ? '#fbbf24' : '#9aa3b2',
                                    fontSize: 11,
                                  }}
                                >
                                  (耐久 {curDur}/{maxDur})
                                </span>
                              )}
                            </div>

                            {isEquipment && (
                              <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>
                                {finalWeaponStats ? (
                                  <>
                                    總傷害 <strong>{finalWeaponStats.damage}</strong>
                                    {mat && mat.hitMod !== 0 && (
                                      <span style={{ marginLeft: 8 }}>
                                        命中 {mat.hitMod >= 0 ? '+' : ''}
                                        {mat.hitMod}
                                      </span>
                                    )}
                                    {finalWeaponStats.isMagical && (
                                      <span style={{ color: '#38bdf8', marginLeft: 8 }}>
                                        魔法破防
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <>
                                    總防禦 AC <strong>{finalAc}</strong>
                                    {elem && (
                                      <span style={{ color: '#38bdf8', marginLeft: 8 }}>
                                        {ELEMENT_SHORT_LABELS[elem.element]}抗性 +
                                        {elem.resistanceBonus}%
                                      </span>
                                    )}
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {item.type === 'consumable' || item.type === 'scroll' ? (
                              <button
                                type="button"
                                className="btn btn-primary"
                                style={{ padding: '2px 8px', fontSize: 11 }}
                                onClick={() => onUseItem(member.id, origIdx)}
                              >
                                {item.type === 'scroll' ? '使用卷軸' : '使用'}
                              </button>
                            ) : item.type !== 'quest_key' ? (
                              <button
                                type="button"
                                className="btn"
                                style={{ padding: '2px 8px', fontSize: 11 }}
                                disabled={!slot.equipped && broken}
                                onClick={() => onToggleEquip(member.id, origIdx)}
                              >
                                {slot.equipped ? '卸下' : '裝備'}
                              </button>
                            ) : null}
                            {!slot.equipped &&
                              onTransferItem &&
                              otherMembers.length > 0 && (
                                <button
                                  type="button"
                                  className={`btn ${isTransferring ? 'btn-primary' : ''}`}
                                  style={{ padding: '2px 6px', fontSize: 11 }}
                                  onClick={() =>
                                    setTransferringSlotIdx(
                                      isTransferring ? null : origIdx,
                                    )
                                  }
                                >
                                  轉交
                                </button>
                              )}
                            {item.type !== 'quest_key' && (
                              <button
                                type="button"
                                className="btn btn-danger"
                                style={{ padding: '2px 6px', fontSize: 11 }}
                                onClick={() => onDropItem(member.id, origIdx)}
                              >
                                丟棄
                              </button>
                            )}
                          </div>
                          </div>
                          {isTransferring && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                flexWrap: 'wrap',
                                paddingTop: 4,
                                borderTop: '1px solid #2d3548',
                                fontSize: 11,
                              }}
                            >
                              <span style={{ color: '#9aa3b2' }}>轉交給：</span>
                              {otherMembers.map((target) => (
                                <button
                                  key={target.id}
                                  type="button"
                                  className="btn"
                                  disabled={target.inventory.length >= 18}
                                  style={{ padding: '2px 6px', fontSize: 11 }}
                                  onClick={() => {
                                    onTransferItem?.(member.id, origIdx, target.id);
                                    setTransferringSlotIdx(null);
                                  }}
                                >
                                  {target.name} ({target.inventory.length}/18)
                                </button>
                              ))}
                              <button
                                type="button"
                                className="btn"
                                style={{ padding: '2px 6px', fontSize: 11 }}
                                onClick={() => setTransferringSlotIdx(null)}
                              >
                                取消
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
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
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <strong>{spell.name}</strong> ({spell.spCost} SP)
                              <HintBadge>
                                <div>{spell.description}</div>
                              </HintBadge>
                            </div>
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <strong>{spell.name}</strong> ({spell.spCost} SP)
                          <HintBadge>
                            <div>{spell.description}</div>
                            {(() => {
                              const spellElem = resolveElementAffix(
                                spell.elementAffixId,
                                database,
                              );
                              if (!spellElem) return null;
                              return (
                                <div style={{ color: '#38bdf8', marginTop: 2 }}>
                                  元素「{spellElem.name} Lv.{spellElem.tier}」：傷害 +
                                  {spellElem.damageBonus} /{' '}
                                  {ELEMENT_SHORT_LABELS[spellElem.element]}抗性 +
                                  {spellElem.resistanceBonus}%
                                </div>
                              );
                            })()}
                          </HintBadge>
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
            )}
          </div>
        </div>
        </div>

        {onSelectMember && save.party.length > 1 && (
          <button
            type="button"
            className="btn"
            title="切換下一位隊員"
            style={{ padding: '12px 8px', height: 64 }}
            onClick={() => switchPartyMember(1)}
          >
            <ChevronRight size={20} />
          </button>
        )}
      </div>
    </div>
  );
}

function HintBadge({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 15,
        height: 15,
        borderRadius: '50%',
        border: '1px solid #64748b',
        color: '#cbd5e1',
        fontSize: 10,
        cursor: 'help',
        userSelect: 'none',
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      ?
      {open && (
        <div
          style={{
            position: 'absolute',
            bottom: '130%',
            left: 0,
            minWidth: 220,
            background: '#0b0e14',
            border: '1px solid #d4af37',
            borderRadius: 6,
            padding: '8px 10px',
            fontSize: 11,
            lineHeight: 1.5,
            color: '#e6e2d8',
            zIndex: 40,
            boxShadow: '0 6px 18px rgba(0,0,0,0.65)',
            pointerEvents: 'none',
            whiteSpace: 'normal',
          }}
        >
          {children}
        </div>
      )}
    </span>
  );
}
