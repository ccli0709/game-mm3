import { useState } from 'react';
import {
  getRequiredXpForNextLevel,
  getTrainingCostForNextLevel,
  type Database,
  type SaveState,
  type ShopDef,
} from '../../core/index.ts';

interface ShopModalProps {
  shop: ShopDef;
  database: Database;
  save: SaveState;
  onBuyItem: (memberId: string, itemId: string) => void;
  onSellItem: (memberId: string, slotIndex: number) => void;
  onTempleHeal: (memberId: string) => void;
  onTempleDonate: () => void;
  onTrainMember: (memberId: string, maxLevel?: number) => void;
  onLearnSpell: (memberId: string, spellId: string, shopId: string) => void;
  onLearnSkill: (memberId: string, skillId: string) => void;
  onClose: () => void;
}

export function ShopModal({
  shop,
  database,
  save,
  onBuyItem,
  onSellItem,
  onTempleHeal,
  onTempleDonate,
  onTrainMember,
  onLearnSpell,
  onLearnSkill,
  onClose,
}: ShopModalProps) {
  const [selectedMemberId, setSelectedMemberId] = useState(
    save.party[0]?.id ?? '',
  );
  const selectedMember =
    save.party.find((m) => m.id === selectedMemberId) ?? save.party[0];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ width: 'min(720px, 94vw)' }}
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
          <div>
            <h3 style={{ margin: 0, color: '#d4af37' }}>{shop.name}</h3>
            <div style={{ fontSize: 12, color: '#9aa3b2' }}>
              隊伍金幣：<strong>{save.gold}</strong>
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
                          }}
                        >
                          <div>
                            <strong>{item.name}</strong>
                            <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                              收購價 {sellPrice} 金幣
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn"
                            disabled={item.type === 'quest_key'}
                            onClick={() => onSellItem(selectedMember.id, idx)}
                          >
                            賣出
                          </button>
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
      </div>
    </div>
  );
}
