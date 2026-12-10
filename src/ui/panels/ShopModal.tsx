import { useState } from 'react';
import { assetResolver } from '../../assets/index.ts';
import { DevComponentTag } from '../DevComponentTag.tsx';
import {
  formatItemInstanceName,
  getItemMaxDurability,
  getRepairCost,
  getRequiredXpForNextLevel,
  getSlotDurability,
  getTrainingCostForNextLevel,
  isDurableEquipment,
  type Database,
  type SaveState,
  type ShopDef,
} from '../../core/index.ts';

interface ShopModalProps {
  shop: ShopDef;
  database: Database;
  save: SaveState;
  enableDurability?: boolean;
  onBuyItem: (memberId: string, itemId: string) => void;
  onSellItem: (memberId: string, slotIndex: number) => void;
  onRepairItem?: (memberId: string, slotIndex: number) => void;
  onTempleHeal: (memberId: string) => void;
  onTempleDonate: () => void;
  onTrainMember: (memberId: string, maxLevel?: number) => void;
  onLearnSpell: (memberId: string, spellId: string, shopId: string) => void;
  onLearnSkill: (memberId: string, skillId: string) => void;
  onBankDeposit: (currency: 'gold' | 'gems', amount: number) => void;
  onBankWithdraw: (currency: 'gold' | 'gems', amount: number) => void;
  onCreateCharacter: (params: {
    name: string;
    raceId: string;
    classId: string;
    portraitAssetId: string;
  }) => void;
  onRemoveCharacter: (memberId: string) => void;
  onClose: () => void;
}

export function ShopModal({
  shop,
  database,
  save,
  enableDurability = false,
  onBuyItem,
  onSellItem,
  onRepairItem,
  onTempleHeal,
  onTempleDonate,
  onTrainMember,
  onLearnSpell,
  onLearnSkill,
  onBankDeposit,
  onBankWithdraw,
  onCreateCharacter,
  onRemoveCharacter,
  onClose,
}: ShopModalProps) {
  const [selectedMemberId, setSelectedMemberId] = useState(
    save.party[0]?.id ?? '',
  );
  const [bankAmount, setBankAmount] = useState(50);
  const [newCharName, setNewCharName] = useState('新冒險者');
  const [newCharRaceId, setNewCharRaceId] = useState(
    database.races[0]?.id ?? 'human',
  );
  const [newCharClassId, setNewCharClassId] = useState(
    database.classes[0]?.id ?? 'knight',
  );
  const [newCharPortrait, setNewCharPortrait] = useState('portrait_knight');

  const selectedMember =
    save.party.find((m) => m.id === selectedMemberId) ?? save.party[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(720px, 94vw)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <DevComponentTag name="ShopModal.tsx" corner="bottom-left" />
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: 12,
          }}
        >
          <div>
            <h3 style={{ margin: 0, color: '#d4af37' }}>{shop.name}</h3>
            <div style={{ fontSize: 12, color: '#9aa3b2' }}>
              隊伍金幣：<strong>{save.gold}</strong> · 寶石：
              <strong style={{ color: '#38bdf8' }}>{save.gems ?? 0}</strong>
              {shop.type === 'training' &&
                ` · 訓練上限 Lv.${shop.maxLevel ?? 15}`}
            </div>
          </div>
          <button type="button" className="btn" onClick={onClose}>
            離開
          </button>
        </div>

        {/* 鐵匠鋪 / 商店介面 */}
        {shop.type === 'blacksmith' && selectedMember && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {save.party.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn ${m.id === selectedMember.id ? 'btn-primary' : ''}`}
                  onClick={() => setSelectedMemberId(m.id)}
                >
                  {m.name} ({m.inventory.length}/18)
                </button>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="panel-box">
                <div className="panel-title">
                  <span>販售商品</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {shop.itemIds.map((itemId) => {
                    const item = database.items.find((i) => i.id === itemId);
                    if (!item) return null;
                    return (
                      <div
                        key={item.id}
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
                          <strong>{item.name}</strong>
                          <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                            {item.price} 金幣
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={
                            save.gold < item.price ||
                            selectedMember.inventory.length >= 18
                          }
                          onClick={() => onBuyItem(selectedMember.id, item.id)}
                        >
                          購買
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="panel-box">
                <div className="panel-title">
                  <span>{selectedMember.name} 的背包（半價收購）</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {selectedMember.inventory.length === 0 ? (
                    <span style={{ fontSize: 12, color: '#9aa3b2' }}>無可販售物品</span>
                  ) : (
                    selectedMember.inventory.map((slot, idx) => {
                      const item = database.items.find((i) => i.id === slot.itemId);
                      if (!item) return null;
                      const sellPrice = Math.max(1, Math.floor(item.price / 2));
                      const showDur = enableDurability && isDurableEquipment(item);
                      const maxDur = showDur ? getItemMaxDurability(item) : 0;
                      const curDur = showDur ? getSlotDurability(slot, item) : 0;
                      const repairCost = showDur ? getRepairCost(slot, item) : 0;
                      return (
                        <div
                          key={`${slot.itemId}-${idx}`}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            fontSize: 12,
                            background: '#131722',
                            padding: '6px 8px',
                            borderRadius: 4,
                            gap: 8,
                          }}
                        >
                          <div>
                            <strong>
                              {formatItemInstanceName(item, slot, database)}
                            </strong>
                            {showDur && (
                              <span
                                style={{
                                  marginLeft: 6,
                                  fontSize: 11,
                                  color:
                                    curDur === 0
                                      ? '#f87171'
                                      : curDur < maxDur
                                        ? '#fbbf24'
                                        : '#9aa3b2',
                                }}
                              >
                                耐久 {curDur}/{maxDur}
                              </span>
                            )}
                            <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                              收購價 {sellPrice} 金幣
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 4 }}>
                            {repairCost > 0 && onRepairItem && (
                              <button
                                type="button"
                                className="btn btn-primary"
                                disabled={save.gold < repairCost}
                                onClick={() => onRepairItem(selectedMember.id, idx)}
                              >
                                修理 ({repairCost}G)
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn"
                              disabled={item.type === 'quest_key'}
                              onClick={() => onSellItem(selectedMember.id, idx)}
                            >
                              賣出
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 神殿介面 */}
        {shop.type === 'temple' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="panel-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 13 }}>
                <strong>向神殿捐獻（50 金幣）</strong>
                <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                  展現虔誠之心，獲得神殿賜福與祈禱紀錄。
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={save.gold < 50}
                onClick={onTempleDonate}
              >
                捐獻 50 金幣
              </button>
            </div>

            <div className="panel-box">
              <div className="panel-title">
                <span>治療與淨化（每次 30 金幣）</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {save.party.map((m) => {
                  const needsHeal =
                    m.hp.current < m.hp.max ||
                    m.sp.current < m.sp.max ||
                    m.status !== 'normal';
                  return (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                        background: '#131722',
                        padding: '6px 10px',
                        borderRadius: 4,
                      }}
                    >
                      <span>
                        <strong>{m.name}</strong> — HP {m.hp.current}/{m.hp.max} ·
                        SP {m.sp.current}/{m.sp.max}
                      </span>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!needsHeal || save.gold < 30}
                        onClick={() => onTempleHeal(m.id)}
                      >
                        {needsHeal ? '治療 (30 金幣)' : '狀態良好'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 訓練場介面 */}
        {shop.type === 'training' && (
          <div className="panel-box">
            <div className="panel-title">
              <span>隊員升級訓練</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {save.party.map((m) => {
                const maxLv = shop.maxLevel ?? 15;
                const reqXp = getRequiredXpForNextLevel(m.level);
                const cost = getTrainingCostForNextLevel(m.level);
                const canTrain =
                  m.level < maxLv && m.xp >= reqXp && save.gold >= cost;

                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      fontSize: 12,
                      background: '#131722',
                      padding: '8px 10px',
                      borderRadius: 4,
                    }}
                  >
                    <div>
                      <strong>
                        {m.name}（Lv.{m.level}）
                      </strong>
                      <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                        經驗值：{m.xp} / {reqXp} XP · 訓練費：{cost} 金幣
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!canTrain}
                      onClick={() => onTrainMember(m.id, maxLv)}
                    >
                      {m.level >= maxLv ? '已達上限' : `升至 Lv.${m.level + 1}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 魔法公會介面 */}
        {shop.type === 'guild' && selectedMember && (() => {
          const requiredItem = shop.requiredItemId
            ? database.items.find((i) => i.id === shop.requiredItemId)
            : undefined;
          const hasPass =
            !shop.requiredItemId ||
            save.party.some((m) =>
              m.inventory.some((s) => s.itemId === shop.requiredItemId),
            );
          const memberClass = database.classes.find(
            (c) => c.id === selectedMember.classId,
          );

          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {!hasPass && requiredItem && (
                <div
                  className="panel-box"
                  style={{ borderColor: '#ef4444', color: '#fca5a5', fontSize: 13 }}
                >
                  門禁限制：隊伍必須持有 <strong>「{requiredItem.name}」</strong>{' '}
                  才能在此學習法術（可於鐵匠鋪購買）。
                </div>
              )}

              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {save.party.map((m) => {
                  const cls = database.classes.find((c) => c.id === m.classId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`btn ${m.id === selectedMember.id ? 'btn-primary' : ''}`}
                      onClick={() => setSelectedMemberId(m.id)}
                    >
                      {m.name} ({cls?.name})
                    </button>
                  );
                })}
              </div>

              <div className="panel-box">
                <div className="panel-title">
                  <span>公會法術列表</span>
                  <span>
                    {selectedMember.name} 學派：
                    {memberClass?.magicSchool === 'arcane'
                      ? '秘法'
                      : memberClass?.magicSchool === 'divine'
                        ? '神聖'
                        : '無'}
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {shop.spellIds.map((spellId) => {
                    const spell = database.spells.find((s) => s.id === spellId);
                    if (!spell) return null;
                    const cost = spell.level * 100;
                    const learned = selectedMember.spellIds.includes(spell.id);
                    const schoolMatch = memberClass?.magicSchool === spell.school;
                    const canLearn =
                      hasPass && !learned && schoolMatch && save.gold >= cost;

                    return (
                      <div
                        key={spell.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: 12,
                          background: '#131722',
                          padding: '6px 10px',
                          borderRadius: 4,
                        }}
                      >
                        <div>
                          <strong>
                            [{spell.school === 'arcane' ? '秘法' : '神聖'} Lv.
                            {spell.level}] {spell.name}
                          </strong>{' '}
                          <span style={{ color: '#9aa3b2' }}>
                            ({cost} 金幣 / {spell.spCost} SP)
                          </span>
                          <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                            {spell.description}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={!canLearn}
                          onClick={() =>
                            onLearnSpell(selectedMember.id, spell.id, shop.id)
                          }
                        >
                          {learned
                            ? '已習得'
                            : !schoolMatch
                              ? '學派不符'
                              : '學習'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* 導師學院介面 */}
        {shop.type === 'trainer' && selectedMember && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {save.party.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`btn ${m.id === selectedMember.id ? 'btn-primary' : ''}`}
                  onClick={() => setSelectedMemberId(m.id)}
                >
                  {m.name}
                </button>
              ))}
            </div>

            <div className="panel-box">
              <div className="panel-title">
                <span>可學習次要技能</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {shop.skillIds.map((skillId) => {
                  const skill = database.skills.find((s) => s.id === skillId);
                  if (!skill) return null;
                  const learned = selectedMember.skillIds.includes(skill.id);
                  const canLearn = !learned && save.gold >= skill.learnCost;

                  return (
                    <div
                      key={skill.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontSize: 12,
                        background: '#131722',
                        padding: '6px 10px',
                        borderRadius: 4,
                      }}
                    >
                      <div>
                        <strong>{skill.name}</strong>{' '}
                        <span style={{ color: '#9aa3b2' }}>
                          ({skill.learnCost} 金幣)
                        </span>
                        <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                          {skill.description}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!canLearn}
                        onClick={() => onLearnSkill(selectedMember.id, skill.id)}
                      >
                        {learned ? '已習得' : '學習'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 銀行介面 */}
        {shop.type === 'bank' && (() => {
          const bank = save.bank ?? { gold: 0, gems: 0 };
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="panel-box" style={{ fontSize: 12 }}>
                <div className="panel-title">
                  <span>銀行帳戶（每日休息自動計息 5%）</span>
                </div>
                <div style={{ display: 'flex', gap: 20 }}>
                  <span>
                    存款金幣：<strong>{bank.gold}</strong>
                  </span>
                  <span>
                    存款寶石：<strong style={{ color: '#38bdf8' }}>{bank.gems}</strong>
                  </span>
                </div>
              </div>

              <div className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  <span>存取金額：</span>
                  <input
                    type="number"
                    min={1}
                    value={bankAmount}
                    onChange={(e) =>
                      setBankAmount(Math.max(1, Number(e.target.value) || 1))
                    }
                    style={{
                      width: 100,
                      background: '#0d0f14',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      padding: '4px 8px',
                    }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={save.gold < bankAmount}
                      onClick={() => onBankDeposit('gold', bankAmount)}
                    >
                      存入金幣
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={bank.gold < bankAmount}
                      onClick={() => onBankWithdraw('gold', bankAmount)}
                    >
                      提領金幣
                    </button>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={(save.gems ?? 0) < bankAmount}
                      onClick={() => onBankDeposit('gems', bankAmount)}
                    >
                      存入寶石
                    </button>
                    <button
                      type="button"
                      className="btn"
                      disabled={bank.gems < bankAmount}
                      onClick={() => onBankWithdraw('gems', bankAmount)}
                    >
                      提領寶石
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 旅館：建立 / 替換自創角色介面 */}
        {shop.type === 'inn' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="panel-title">
                <span>建立自創冒險者（上限 6 人）</span>
              </div>
              <input
                type="text"
                value={newCharName}
                onChange={(e) => setNewCharName(e.target.value)}
                placeholder="角色名稱"
                style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
              />
              <select
                value={newCharRaceId}
                onChange={(e) => setNewCharRaceId(e.target.value)}
                style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
              >
                {database.races.map((r) => (
                  <option key={r.id} value={r.id}>
                    種族：{r.name}
                  </option>
                ))}
              </select>
              <select
                value={newCharClassId}
                onChange={(e) => {
                  const cid = e.target.value;
                  setNewCharClassId(cid);
                  if (cid === 'knight' || cid === 'archer' || cid === 'cleric' || cid === 'sorcerer') {
                    setNewCharPortrait(`portrait_${cid}`);
                  }
                }}
                style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
              >
                {database.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    職業：{c.name}
                  </option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                {['portrait_knight', 'portrait_archer', 'portrait_cleric', 'portrait_sorcerer'].map((pid) => (
                  <img
                    key={pid}
                    src={assetResolver.getDataUrl(pid)}
                    alt={pid}
                    onClick={() => setNewCharPortrait(pid)}
                    style={{
                      width: 36,
                      height: 36,
                      imageRendering: 'pixelated',
                      borderRadius: 4,
                      cursor: 'pointer',
                      border: newCharPortrait === pid ? '2px solid #d4af37' : '1px solid #2d3548',
                    }}
                  />
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={save.party.length >= 6}
                onClick={() =>
                  onCreateCharacter({
                    name: newCharName,
                    raceId: newCharRaceId,
                    classId: newCharClassId,
                    portraitAssetId: newCharPortrait,
                  })
                }
              >
                {save.party.length >= 6 ? '隊伍已滿 (6/6)' : '建立並加入隊伍'}
              </button>
            </div>

            <div className="panel-box">
              <div className="panel-title">
                <span>現有隊伍成員（{save.party.length}/6）</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {save.party.map((m) => (
                  <div
                    key={m.id}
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
                    <span>
                      <strong>{m.name}</strong> (Lv.{m.level})
                    </span>
                    <button
                      type="button"
                      className="btn btn-danger"
                      style={{ padding: '2px 8px', fontSize: 11 }}
                      disabled={save.party.length <= 1}
                      onClick={() => onRemoveCharacter(m.id)}
                    >
                      離隊
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
