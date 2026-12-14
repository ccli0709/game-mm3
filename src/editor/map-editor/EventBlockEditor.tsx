import { Plus, Trash2 } from 'lucide-react';
import type {
  Action,
  Condition,
  EdgeType,
  EventData,
  Facing,
  ProjectData,
  TriggerType,
} from '../../core/index.ts';

interface EventBlockEditorProps {
  mapId: string;
  x: number;
  y: number;
  project: ProjectData;
  onChangeEvents: (nextEvents: EventData[]) => void;
}

const TRIGGER_LABELS: Record<TriggerType, string> = {
  on_step: '踩入地格時 (on_step)',
  on_interact: '按空白鍵互動時 (on_interact)',
  on_facing_wall: '面向牆面互動 (on_facing_wall)',
  on_monster_defeat: '擊敗怪物後 (on_monster_defeat)',
};

function moveItem<T>(list: T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function EventBlockEditor({
  mapId,
  x,
  y,
  project,
  onChangeEvents,
}: EventBlockEditorProps) {
  const tileEvents = project.events.filter(
    (e) => e.mapId === mapId && e.x === x && e.y === y,
  );

  const updateEvent = (updated: EventData) => {
    onChangeEvents(
      project.events.map((e) => (e.id === updated.id ? updated : e)),
    );
  };

  const addEvent = () => {
    const newEvt: EventData = {
      id: `evt_${Date.now()}`,
      name: `事件 (${x}, ${y})`,
      mapId,
      x,
      y,
      trigger: 'on_interact',
      repeatable: false,
      conditionMode: 'all',
      conditions: [],
      actions: [{ type: 'show_dialog', speaker: '系統', text: '這是一個新事件。' }],
    };
    onChangeEvents([...project.events, newEvt]);
  };

  const deleteEvent = (id: string) => {
    onChangeEvents(project.events.filter((e) => e.id !== id));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <strong style={{ fontSize: 12, color: '#d4af37' }}>
          TCA 事件積木（{tileEvents.length}）
        </strong>
        <button type="button" className="btn" onClick={addEvent}>
          <Plus size={12} /> 新增事件
        </button>
      </div>

      {tileEvents.map((evt) => (
        <div
          key={evt.id}
          style={{
            background: '#131722',
            border: '1px solid #2d3548',
            borderRadius: 6,
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontSize: 12,
          }}
        >
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input
              type="text"
              value={evt.name}
              onChange={(e) => updateEvent({ ...evt, name: e.target.value })}
              style={{
                flex: 1,
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '3px 6px',
                fontSize: 12,
              }}
            />
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => deleteEvent(evt.id)}
              title="刪除事件"
            >
              <Trash2 size={12} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 6 }}>
            <select
              value={evt.trigger}
              onChange={(e) =>
                updateEvent({ ...evt, trigger: e.target.value as TriggerType })
              }
              style={{
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '3px 6px',
                fontSize: 11,
              }}
            >
              {Object.entries(TRIGGER_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <label style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <input
                type="checkbox"
                checked={evt.repeatable}
                onChange={(e) =>
                  updateEvent({ ...evt, repeatable: e.target.checked })
                }
              />
              可重複
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div>
              <span style={{ color: '#9aa3b2' }}>面對方向：</span>
              <select
                value={evt.facing ?? ''}
                onChange={(e) =>
                  updateEvent({
                    ...evt,
                    facing: (e.target.value || undefined) as Facing | undefined,
                  })
                }
                style={{
                  background: '#0d0f14',
                  color: '#e6e2d8',
                  border: '1px solid #2d3548',
                  borderRadius: 4,
                  padding: '2px 6px',
                  fontSize: 11,
                }}
              >
                <option value="">不限</option>
                <option value="N">北 (N)</option>
                <option value="E">東 (E)</option>
                <option value="S">南 (S)</option>
                <option value="W">西 (W)</option>
              </select>
            </div>
            <div>
              <span style={{ color: '#9aa3b2' }}>3D 圖示：</span>
              <select
                value={evt.spriteAssetId ?? ''}
                onChange={(e) =>
                  updateEvent({
                    ...evt,
                    spriteAssetId: e.target.value || undefined,
                  })
                }
                style={{
                  background: '#0d0f14',
                  color: '#e6e2d8',
                  border: '1px solid #2d3548',
                  borderRadius: 4,
                  padding: '2px 6px',
                  fontSize: 11,
                }}
              >
                <option value="">無圖示</option>
                <option value="npc_elder">NPC - 長老</option>
                <option value="npc_villager_male">NPC - 男村民</option>
                <option value="npc_villager_female">NPC - 女村民</option>
                <option value="npc_villager_elder">NPC - 老人村民</option>
                <option value="npc_goblin_male">NPC - 男哥布林</option>
                <option value="npc_goblin_female">NPC - 女哥布林</option>
                <option value="npc_ghost_villager">NPC - 村民亡魂</option>
                <option value="npc_ghost_warrior">NPC - 戰士亡魂</option>
                <option value="building_blacksmith">鐵匠鋪 / 商店</option>
                <option value="building_temple">神殿</option>
                <option value="building_training">訓練場</option>
                <option value="building_guild">魔法公會</option>
                <option value="building_trainer">導師學院</option>
                <option value="building_tavern">冒險者酒館</option>
                <option value="building_bank">銀行</option>
                <option value="building_inn">旅館</option>
                <option value="entrance_town">城鎮入口</option>
                <option value="entrance_dungeon">地窖入口</option>
                <option value="chest_wood">木頭寶箱</option>
                <option value="chest_iron">鐵製寶箱</option>
                <option value="chest_gold">黃金寶箱</option>
                {project.assets.customTextures
                  .filter((t) => t.category === 'monster')
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      自訂 - {t.name} ({t.id})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* 條件區 */}
          <div style={{ borderTop: '1px solid #2d3548', paddingTop: 6 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 4,
              }}
            >
              <span style={{ color: '#38bdf8', fontWeight: 700 }}>
                條件（Conditions）
              </span>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() => {
                  const newCond: Condition = {
                    type: 'flag_equals',
                    flagKey: 'new_flag',
                    value: true,
                  };
                  updateEvent({
                    ...evt,
                    conditions: [...evt.conditions, newCond],
                  });
                }}
              >
                + 條件
              </button>
            </div>
            {evt.conditions.map((cond, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  gap: 4,
                  alignItems: 'center',
                  marginBottom: 4,
                }}
              >
                <select
                  value={cond.type}
                  onChange={(e) => {
                    const t = e.target.value as Condition['type'];
                    let next: Condition;
                    if (t === 'has_item') {
                      next = {
                        type: 'has_item',
                        itemId: project.database.items[0]?.id ?? 'crypt_key',
                      };
                    } else if (t === 'has_gold') {
                      next = { type: 'has_gold', amount: 50 };
                    } else if (t === 'has_gems') {
                      next = { type: 'has_gems', amount: 5 };
                    } else if (t === 'has_skill') {
                      next = {
                        type: 'has_skill',
                        skillId: project.database.skills[0]?.id ?? 'thievery',
                      };
                    } else if (t === 'day_equals') {
                      next = { type: 'day_equals', day: 1 };
                    } else if (t === 'day_modulo') {
                      next = { type: 'day_modulo', divisor: 10, remainder: 1 };
                    } else {
                      next = {
                        type: 'flag_equals',
                        flagKey: 'new_flag',
                        value: true,
                      };
                    }
                    const nextConds = [...evt.conditions];
                    nextConds[idx] = next;
                    updateEvent({ ...evt, conditions: nextConds });
                  }}
                  style={{
                    background: '#0d0f14',
                    color: '#e6e2d8',
                    border: '1px solid #2d3548',
                    borderRadius: 4,
                    fontSize: 11,
                    padding: 2,
                  }}
                >
                  <option value="flag_equals">旗標等於</option>
                  <option value="has_item">持有道具</option>
                  <option value="has_gold">持有金幣</option>
                  <option value="has_gems">持有寶石</option>
                  <option value="has_skill">擁有技能</option>
                  <option value="day_equals">第 N 天限定</option>
                  <option value="day_modulo">週期天數 (餘數)</option>
                </select>

                {cond.type === 'flag_equals' && (
                  <input
                    type="text"
                    value={cond.flagKey}
                    onChange={(e) => {
                      const nextConds = [...evt.conditions];
                      nextConds[idx] = { ...cond, flagKey: e.target.value };
                      updateEvent({ ...evt, conditions: nextConds });
                    }}
                    placeholder="flagKey"
                    style={{
                      flex: 1,
                      background: '#0d0f14',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: '2px 4px',
                    }}
                  />
                )}
                {cond.type === 'has_item' && (
                  <select
                    value={cond.itemId}
                    onChange={(e) => {
                      const nextConds = [...evt.conditions];
                      nextConds[idx] = { ...cond, itemId: e.target.value };
                      updateEvent({ ...evt, conditions: nextConds });
                    }}
                    style={{
                      flex: 1,
                      background: '#0d0f14',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: 2,
                    }}
                  >
                    {project.database.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                )}
                {(cond.type === 'has_gold' || cond.type === 'has_gems') && (
                  <input
                    type="number"
                    value={cond.amount}
                    onChange={(e) => {
                      const nextConds = [...evt.conditions];
                      nextConds[idx] = {
                        ...cond,
                        amount: Math.max(0, Number(e.target.value) || 0),
                      };
                      updateEvent({ ...evt, conditions: nextConds });
                    }}
                    style={{
                      width: 70,
                      background: '#0d0f14',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: '2px 4px',
                    }}
                  />
                )}
                {cond.type === 'day_equals' && (
                  <input
                    type="number"
                    min={1}
                    value={cond.day}
                    onChange={(e) => {
                      const nextConds = [...evt.conditions];
                      nextConds[idx] = {
                        ...cond,
                        day: Math.max(1, Number(e.target.value) || 1),
                      };
                      updateEvent({ ...evt, conditions: nextConds });
                    }}
                    style={{
                      width: 60,
                      background: '#0d0f14',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: '2px 4px',
                    }}
                  />
                )}
                {cond.type === 'day_modulo' && (
                  <div style={{ display: 'flex', gap: 3, alignItems: 'center', fontSize: 11 }}>
                    <span>每</span>
                    <input
                      type="number"
                      min={1}
                      value={cond.divisor}
                      onChange={(e) => {
                        const nextConds = [...evt.conditions];
                        nextConds[idx] = {
                          ...cond,
                          divisor: Math.max(1, Number(e.target.value) || 1),
                        };
                        updateEvent({ ...evt, conditions: nextConds });
                      }}
                      style={{ width: 38, background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11, padding: '2px' }}
                    />
                    <span>天第</span>
                    <input
                      type="number"
                      min={0}
                      value={cond.remainder}
                      onChange={(e) => {
                        const nextConds = [...evt.conditions];
                        nextConds[idx] = {
                          ...cond,
                          remainder: Math.max(0, Number(e.target.value) || 0),
                        };
                        updateEvent({ ...evt, conditions: nextConds });
                      }}
                      style={{ width: 38, background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11, padding: '2px' }}
                    />
                    <span>日</span>
                  </div>
                )}

                <button
                  type="button"
                  className="btn"
                  disabled={idx === 0}
                  title="上移條件"
                  style={{ padding: '2px 5px', fontSize: 11 }}
                  onClick={() =>
                    updateEvent({
                      ...evt,
                      conditions: moveItem(evt.conditions, idx, -1),
                    })
                  }
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={idx === evt.conditions.length - 1}
                  title="下移條件"
                  style={{ padding: '2px 5px', fontSize: 11 }}
                  onClick={() =>
                    updateEvent({
                      ...evt,
                      conditions: moveItem(evt.conditions, idx, 1),
                    })
                  }
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '2px 5px', fontSize: 11 }}
                  onClick={() =>
                    updateEvent({
                      ...evt,
                      conditions: evt.conditions.filter((_, i) => i !== idx),
                    })
                  }
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          {/* 動作區 */}
          <div style={{ borderTop: '1px solid #2d3548', paddingTop: 6 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 4,
              }}
            >
              <span style={{ color: '#4ade80', fontWeight: 700 }}>
                動作（Actions）
              </span>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() => {
                  const newAct: Action = {
                    type: 'show_dialog',
                    speaker: '系統',
                    text: '新訊息',
                  };
                  updateEvent({ ...evt, actions: [...evt.actions, newAct] });
                }}
              >
                + 動作
              </button>
            </div>
            {evt.actions.map((act, idx) => (
              <div
                key={idx}
                style={{
                  background: '#0d0f14',
                  border: '1px solid #232938',
                  borderRadius: 4,
                  padding: 6,
                  marginBottom: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
                  <select
                    value={act.type}
                    onChange={(e) => {
                      const t = e.target.value as Action['type'];
                      let next: Action;
                      switch (t) {
                        case 'set_flag':
                          next = { type: 'set_flag', flagKey: 'new_flag', value: true };
                          break;
                        case 'give_item':
                          next = {
                            type: 'give_item',
                            itemId: project.database.items[0]?.id ?? 'healing_potion',
                          };
                          break;
                        case 'give_random_items':
                          next = {
                            type: 'give_random_items',
                            minCount: 1,
                            maxCount: 3,
                            rarity: 30,
                          };
                          break;
                        case 'modify_gold':
                          next = { type: 'modify_gold', amount: 50 };
                          break;
                        case 'modify_gems':
                          next = { type: 'modify_gems', amount: 5 };
                          break;
                        case 'teleport':
                          next = {
                            type: 'teleport',
                            mapId: project.maps[0]?.id ?? mapId,
                            x: 0,
                            y: 0,
                          };
                          break;
                        case 'open_edge':
                          next = { type: 'open_edge', mapId, x, y, edge: 'N' };
                          break;
                        case 'start_combat':
                          next = {
                            type: 'start_combat',
                            monsterIds: [
                              project.database.monsters[0]?.id ?? 'goblin_scout',
                            ],
                            initialDistance: 1,
                          };
                          break;
                        case 'open_shop':
                          next = {
                            type: 'open_shop',
                            shopId: project.database.shops[0]?.id ?? 'town_blacksmith',
                          };
                          break;
                        case 'prompt_password':
                          next = {
                            type: 'prompt_password',
                            promptText: '請輸入密碼：',
                            expectedPassword: '老鼠',
                            successText: '密碼正確！',
                            wrongText: '密碼錯誤。',
                          };
                          break;
                        case 'toggle_edges':
                          next = {
                            type: 'toggle_edges',
                            targets: [{ mapId, x, y, edge: 'N', edgeType: 'door' }],
                          };
                          break;
                        case 'set_tile_damage':
                          next = {
                            type: 'set_tile_damage',
                            mapId,
                            x,
                            y,
                            damage: 5,
                          };
                          break;
                        default:
                          next = {
                            type: 'show_dialog',
                            speaker: 'NPC',
                            text: '對話內容',
                          };
                      }
                      const nextActs = [...evt.actions];
                      nextActs[idx] = next;
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      flex: 1,
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: 2,
                    }}
                  >
                    <option value="show_dialog">顯示對話 / 旁白</option>
                    <option value="set_flag">設定旗標 (Flag)</option>
                    <option value="give_item">給予道具</option>
                    <option value="give_random_items">隨機得到物品</option>
                    <option value="modify_gold">增減金幣</option>
                    <option value="modify_gems">增減寶石</option>
                    <option value="teleport">傳送至地圖座標</option>
                    <option value="open_edge">開啟門/暗門</option>
                    <option value="start_combat">觸發戰鬥</option>
                    <option value="open_shop">開啟商店 / 神殿 / 訓練場</option>
                    <option value="prompt_password">輸入密碼 / 謎語</option>
                    <option value="toggle_edges">拉桿連動（多點切換門牆）</option>
                    <option value="set_tile_damage">設定地格陷阱傷害</option>
                  </select>
                  <button
                    type="button"
                    className="btn"
                    disabled={idx === 0}
                    title="上移動作"
                    style={{ padding: '2px 5px', fontSize: 11 }}
                    onClick={() =>
                      updateEvent({
                        ...evt,
                        actions: moveItem(evt.actions, idx, -1),
                      })
                    }
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={idx === evt.actions.length - 1}
                    title="下移動作"
                    style={{ padding: '2px 5px', fontSize: 11 }}
                    onClick={() =>
                      updateEvent({
                        ...evt,
                        actions: moveItem(evt.actions, idx, 1),
                      })
                    }
                  >
                    ↓
                  </button>
                  {evt.actions.length > 1 && (
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '2px 5px', fontSize: 11 }}
                      onClick={() =>
                        updateEvent({
                          ...evt,
                          actions: evt.actions.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      ✕
                    </button>
                  )}
                </div>

                {act.type === 'show_dialog' && (
                  <>
                    <input
                      type="text"
                      value={act.speaker ?? ''}
                      placeholder="說話者（選填）"
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, speaker: e.target.value };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{
                        background: '#171b24',
                        color: '#e6e2d8',
                        border: '1px solid #2d3548',
                        borderRadius: 4,
                        fontSize: 11,
                        padding: '2px 4px',
                      }}
                    />
                    <textarea
                      rows={2}
                      value={act.text}
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, text: e.target.value };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{
                        background: '#171b24',
                        color: '#e6e2d8',
                        border: '1px solid #2d3548',
                        borderRadius: 4,
                        fontSize: 11,
                        padding: '2px 4px',
                      }}
                    />
                  </>
                )}

                {act.type === 'set_flag' && (
                  <input
                    type="text"
                    value={act.flagKey}
                    placeholder="flagKey"
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, flagKey: e.target.value };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: '2px 4px',
                    }}
                  />
                )}

                {act.type === 'give_item' && (
                  <select
                    value={act.itemId}
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, itemId: e.target.value };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: 2,
                    }}
                  >
                    {project.database.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                )}

                {act.type === 'give_random_items' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11 }}>
                      <span style={{ color: '#9aa3b2' }}>數量範圍</span>
                      <input
                        type="number"
                        min={1}
                        value={act.minCount}
                        onChange={(e) => {
                          const minCount = Math.max(1, Number(e.target.value) || 1);
                          const nextActs = [...evt.actions];
                          nextActs[idx] = {
                            ...act,
                            minCount,
                            maxCount: Math.max(minCount, act.maxCount),
                          };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          width: 48,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                          padding: '2px 4px',
                        }}
                      />
                      <span style={{ color: '#9aa3b2' }}>~</span>
                      <input
                        type="number"
                        min={act.minCount}
                        value={act.maxCount}
                        onChange={(e) => {
                          const maxCount = Math.max(
                            act.minCount,
                            Number(e.target.value) || act.minCount,
                          );
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, maxCount };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          width: 48,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                          padding: '2px 4px',
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 11 }}>
                      <span style={{ color: '#9aa3b2' }}>掉落稀有度 (0~100)</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={act.rarity}
                        onChange={(e) => {
                          const rarity = Math.min(
                            100,
                            Math.max(0, Number(e.target.value) || 0),
                          );
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, rarity };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          width: 56,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                          padding: '2px 4px',
                        }}
                      />
                      <span style={{ color: '#64748b', fontSize: 10 }}>
                        愈高前綴愈強
                      </span>
                    </div>
                  </div>
                )}

                {(act.type === 'modify_gold' || act.type === 'modify_gems') && (
                  <input
                    type="number"
                    value={act.amount}
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, amount: Number(e.target.value) || 0 };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                      padding: '2px 4px',
                    }}
                  />
                )}

                {act.type === 'teleport' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <select
                        value={act.mapId}
                        onChange={(e) => {
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, mapId: e.target.value };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          flex: 1,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                        }}
                      >
                        {project.maps.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        value={act.x}
                        min={0}
                        onChange={(e) => {
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, x: Math.max(0, Number(e.target.value) || 0) };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{ width: 42, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                      />
                      <input
                        type="number"
                        value={act.y}
                        min={0}
                        onChange={(e) => {
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, y: Math.max(0, Number(e.target.value) || 0) };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{ width: 42, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                      />
                    </div>
                    <input
                      type="text"
                      value={act.confirmText ?? ''}
                      placeholder="確認提示（選填，有填寫會先問「是 / 否」）"
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = {
                          ...act,
                          confirmText: e.target.value || undefined,
                        };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{
                        background: '#171b24',
                        color: '#e6e2d8',
                        border: '1px solid #2d3548',
                        borderRadius: 4,
                        fontSize: 11,
                        padding: '3px 6px',
                      }}
                    />
                  </div>
                )}

                {act.type === 'open_edge' && (
                  <select
                    value={act.edge}
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, edge: e.target.value as Facing };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                    }}
                  >
                    <option value="N">北牆 (N)</option>
                    <option value="E">東牆 (E)</option>
                    <option value="S">南牆 (S)</option>
                    <option value="W">西牆 (W)</option>
                  </select>
                )}

                {act.type === 'start_combat' && (
                  <select
                    value={act.monsterIds[0] ?? ''}
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, monsterIds: [e.target.value] };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                    }}
                  >
                    {project.database.monsters.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                )}

                {act.type === 'open_shop' && (
                  <select
                    value={act.shopId}
                    onChange={(e) => {
                      const nextActs = [...evt.actions];
                      nextActs[idx] = { ...act, shopId: e.target.value };
                      updateEvent({ ...evt, actions: nextActs });
                    }}
                    style={{
                      background: '#171b24',
                      color: '#e6e2d8',
                      border: '1px solid #2d3548',
                      borderRadius: 4,
                      fontSize: 11,
                    }}
                  >
                    {project.database.shops.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                )}

                {act.type === 'prompt_password' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <input
                      type="text"
                      value={act.promptText}
                      placeholder="題目 / 提示文字"
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, promptText: e.target.value };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{
                        background: '#171b24',
                        color: '#e6e2d8',
                        border: '1px solid #2d3548',
                        borderRadius: 4,
                        fontSize: 11,
                        padding: '2px 6px',
                      }}
                    />
                    <div style={{ display: 'flex', gap: 4 }}>
                      <input
                        type="text"
                        value={act.expectedPassword}
                        placeholder="正確密碼"
                        onChange={(e) => {
                          const nextActs = [...evt.actions];
                          nextActs[idx] = { ...act, expectedPassword: e.target.value };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          flex: 1,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                          padding: '2px 6px',
                        }}
                      />
                      <input
                        type="text"
                        value={act.onSuccessFlagKey ?? ''}
                        placeholder="答對設定 Flag（選填）"
                        onChange={(e) => {
                          const nextActs = [...evt.actions];
                          nextActs[idx] = {
                            ...act,
                            onSuccessFlagKey: e.target.value || undefined,
                          };
                          updateEvent({ ...evt, actions: nextActs });
                        }}
                        style={{
                          flex: 1,
                          background: '#171b24',
                          color: '#e6e2d8',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          fontSize: 11,
                          padding: '2px 6px',
                        }}
                      />
                    </div>
                  </div>
                )}

                {act.type === 'toggle_edges' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {act.targets.map((t, tIdx) => (
                      <div key={tIdx} style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                        <input
                          type="number"
                          min={0}
                          value={t.x}
                          onChange={(e) => {
                            const nextTargets = [...act.targets];
                            nextTargets[tIdx] = { ...t, x: Math.max(0, Number(e.target.value) || 0) };
                            const nextActs = [...evt.actions];
                            nextActs[idx] = { ...act, targets: nextTargets };
                            updateEvent({ ...evt, actions: nextActs });
                          }}
                          style={{ width: 38, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                        />
                        <input
                          type="number"
                          min={0}
                          value={t.y}
                          onChange={(e) => {
                            const nextTargets = [...act.targets];
                            nextTargets[tIdx] = { ...t, y: Math.max(0, Number(e.target.value) || 0) };
                            const nextActs = [...evt.actions];
                            nextActs[idx] = { ...act, targets: nextTargets };
                            updateEvent({ ...evt, actions: nextActs });
                          }}
                          style={{ width: 38, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                        />
                        <select
                          value={t.edge}
                          onChange={(e) => {
                            const nextTargets = [...act.targets];
                            nextTargets[tIdx] = { ...t, edge: e.target.value as Facing };
                            const nextActs = [...evt.actions];
                            nextActs[idx] = { ...act, targets: nextTargets };
                            updateEvent({ ...evt, actions: nextActs });
                          }}
                          style={{ background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                        >
                          <option value="N">N</option>
                          <option value="E">E</option>
                          <option value="S">S</option>
                          <option value="W">W</option>
                        </select>
                        <select
                          value={t.edgeType}
                          onChange={(e) => {
                            const nextTargets = [...act.targets];
                            nextTargets[tIdx] = { ...t, edgeType: e.target.value as EdgeType };
                            const nextActs = [...evt.actions];
                            nextActs[idx] = { ...act, targets: nextTargets };
                            updateEvent({ ...evt, actions: nextActs });
                          }}
                          style={{ flex: 1, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                        >
                          <option value="door">開啟(門)</option>
                          <option value="none">開啟(無牆)</option>
                          <option value="wall">關閉(牆)</option>
                          <option value="locked_door">上鎖門</option>
                        </select>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '2px 6px', fontSize: 11 }}
                      onClick={() => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = {
                          ...act,
                          targets: [
                            ...act.targets,
                            { mapId, x, y, edge: 'N', edgeType: 'door' },
                          ],
                        };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                    >
                      + 新增連動座標
                    </button>
                  </div>
                )}

                {act.type === 'set_tile_damage' && (
                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 11 }}>
                    <span>({act.x},{act.y}) 傷害</span>
                    <input
                      type="number"
                      min={0}
                      value={act.x}
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, x: Math.max(0, Number(e.target.value) || 0) };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{ width: 38, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                    />
                    <input
                      type="number"
                      min={0}
                      value={act.y}
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, y: Math.max(0, Number(e.target.value) || 0) };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{ width: 38, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                    />
                    <input
                      type="number"
                      min={0}
                      value={act.damage}
                      onChange={(e) => {
                        const nextActs = [...evt.actions];
                        nextActs[idx] = { ...act, damage: Math.max(0, Number(e.target.value) || 0) };
                        updateEvent({ ...evt, actions: nextActs });
                      }}
                      style={{ width: 46, background: '#171b24', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, fontSize: 11 }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
