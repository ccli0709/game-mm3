import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  ElementType,
  ItemDef,
  MonsterDef,
  ProjectData,
  SpellDef,
  StatusCondition,
} from '../../core/index.ts';
import { AssetUploadPanel } from './AssetUploadPanel.tsx';

interface DatabaseEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
}

type DbTab = 'monsters' | 'items' | 'spells' | 'assets';

export function DatabaseEditor({
  project,
  onUpdateProject,
}: DatabaseEditorProps) {
  const [tab, setTab] = useState<DbTab>('monsters');
  const [selectedId, setSelectedId] = useState<string>(
    project.database.monsters[0]?.id ?? '',
  );

  const switchTab = (nextTab: DbTab) => {
    setTab(nextTab);
    if (nextTab === 'monsters') {
      setSelectedId(project.database.monsters[0]?.id ?? '');
    } else if (nextTab === 'items') {
      setSelectedId(project.database.items[0]?.id ?? '');
    } else {
      setSelectedId(project.database.spells[0]?.id ?? '');
    }
  };

  const selectedMonster = project.database.monsters.find(
    (m) => m.id === selectedId,
  );
  const selectedItem = project.database.items.find((i) => i.id === selectedId);
  const selectedSpell = project.database.spells.find(
    (s) => s.id === selectedId,
  );

  const addEntry = () => {
    const id = `${tab}_${Date.now()}`;
    if (tab === 'monsters') {
      const entry: MonsterDef = {
        id,
        name: '新怪物',
        description: '自訂怪物',
        spriteAssetId: 'monster_goblin',
        maxHp: 30,
        armorClass: 3,
        speed: 10,
        meleeDamage: 7,
        canRangedAttack: false,
        moveSpeedPerTurn: 1,
        xpReward: 30,
        goldReward: 15,
        dropItemIds: [],
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: {
          ...prev.database,
          monsters: [...prev.database.monsters, entry],
        },
      }));
    } else if (tab === 'items') {
      const entry: ItemDef = {
        id,
        name: '新道具',
        description: '自訂道具',
        type: 'consumable',
        iconAssetId: 'item_potion',
        price: 25,
        healHp: 20,
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: { ...prev.database, items: [...prev.database.items, entry] },
      }));
    } else {
      const entry: SpellDef = {
        id,
        name: '新法術',
        description: '自訂法術',
        school: 'arcane',
        level: 1,
        spCost: 4,
        target: 'single_enemy',
        effectType: 'damage',
        power: 15,
        rangeRequired: true,
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: { ...prev.database, spells: [...prev.database.spells, entry] },
      }));
    }
    setSelectedId(id);
  };

  const currentList =
    tab === 'monsters'
      ? project.database.monsters
      : tab === 'items'
        ? project.database.items
        : project.database.spells;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className={`btn ${tab === 'monsters' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('monsters')}
        >
          怪物表（{project.database.monsters.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'items' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('items')}
        >
          道具表（{project.database.items.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'spells' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('spells')}
        >
          法術表（{project.database.spells.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'assets' ? 'btn-primary' : ''}`}
          onClick={() => setTab('assets')}
        >
          自訂 2D 貼圖（{project.assets.customTextures.length}）
        </button>
      </div>

      {tab === 'assets' ? (
        <AssetUploadPanel
          project={project}
          onUpdateProject={onUpdateProject}
        />
      ) : (
        <div
        style={{
          display: 'grid',
          gridTemplateColumns: '240px 1fr',
          gap: 12,
          flex: 1,
          minHeight: 0,
        }}
      >
        <div className="sidebar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 12, color: '#d4af37' }}>項目清單</strong>
            <button type="button" className="btn" onClick={addEntry}>
              <Plus size={12} /> 新增
            </button>
          </div>
          {currentList.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`btn ${entry.id === selectedId ? 'btn-primary' : ''}`}
              style={{ justifyContent: 'flex-start' }}
              onClick={() => setSelectedId(entry.id)}
            >
              {entry.name}
            </button>
          ))}
        </div>

        <div className="sidebar">
          {tab === 'monsters' && selectedMonster && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedMonster.name}</h3>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: {
                        ...prev.database,
                        monsters: prev.database.monsters.filter(
                          (m) => m.id !== selectedMonster.id,
                        ),
                      },
                    }))
                  }
                >
                  <Trash2 size={13} /> 刪除
                </button>
              </div>
              <FieldRow
                label="名稱"
                value={selectedMonster.name}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      monsters: prev.database.monsters.map((m) =>
                        m.id === selectedMonster.id ? { ...m, name: val } : m,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="最大生命 (HP)"
                value={selectedMonster.maxHp}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      monsters: prev.database.monsters.map((m) =>
                        m.id === selectedMonster.id ? { ...m, maxHp: Math.max(1, val) } : m,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="近戰傷害"
                value={selectedMonster.meleeDamage}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      monsters: prev.database.monsters.map((m) =>
                        m.id === selectedMonster.id ? { ...m, meleeDamage: Math.max(0, val) } : m,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="速度 (Speed)"
                value={selectedMonster.speed}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      monsters: prev.database.monsters.map((m) =>
                        m.id === selectedMonster.id ? { ...m, speed: Math.max(1, val) } : m,
                      ),
                    },
                  }))
                }
              />
              <label style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={selectedMonster.canRangedAttack}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: {
                        ...prev.database,
                        monsters: prev.database.monsters.map((m) =>
                          m.id === selectedMonster.id
                            ? { ...m, canRangedAttack: e.target.checked }
                            : m,
                        ),
                      },
                    }))
                  }
                />
                可在遠距階段發動遠程攻擊
              </label>

              <label style={{ display: 'flex', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={Boolean(selectedMonster.physicalImmune)}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: {
                        ...prev.database,
                        monsters: prev.database.monsters.map((m) =>
                          m.id === selectedMonster.id
                            ? { ...m, physicalImmune: e.target.checked }
                            : m,
                        ),
                      },
                    }))
                  }
                />
                物理免疫（如幽靈系，僅能用法術傷害）
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <span style={{ color: '#9aa3b2' }}>攻擊附加異常狀態</span>
                <select
                  value={selectedMonster.inflictStatus ?? 'normal'}
                  onChange={(e) => {
                    const val = e.target.value as StatusCondition;
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: {
                        ...prev.database,
                        monsters: prev.database.monsters.map((m) =>
                          m.id === selectedMonster.id
                            ? {
                                ...m,
                                inflictStatus: val === 'normal' ? undefined : val,
                              }
                            : m,
                        ),
                      },
                    }));
                  }}
                  style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px' }}
                >
                  <option value="normal">無</option>
                  <option value="poisoned">中毒</option>
                  <option value="diseased">生病</option>
                  <option value="insane">發瘋</option>
                  <option value="asleep">睡眠</option>
                  <option value="paralyzed">麻痺</option>
                  <option value="stoned">石化</option>
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <span style={{ color: '#9aa3b2' }}>攻擊元素屬性</span>
                <select
                  value={selectedMonster.attackElement ?? 'physical'}
                  onChange={(e) =>
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: {
                        ...prev.database,
                        monsters: prev.database.monsters.map((m) =>
                          m.id === selectedMonster.id
                            ? { ...m, attackElement: e.target.value as ElementType }
                            : m,
                        ),
                      },
                    }))
                  }
                  style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px' }}
                >
                  <option value="physical">物理</option>
                  <option value="fire">火</option>
                  <option value="electric">電</option>
                  <option value="cold">冷</option>
                  <option value="acid">酸毒</option>
                  <option value="magic">魔法</option>
                </select>
              </label>
            </div>
          )}

          {tab === 'items' && selectedItem && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
              <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedItem.name}</h3>
              <FieldRow
                label="名稱"
                value={selectedItem.name}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      items: prev.database.items.map((i) =>
                        i.id === selectedItem.id ? { ...i, name: val } : i,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="價格（金幣）"
                value={selectedItem.price}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      items: prev.database.items.map((i) =>
                        i.id === selectedItem.id ? { ...i, price: Math.max(0, val) } : i,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="武器傷害"
                value={selectedItem.damage ?? 0}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      items: prev.database.items.map((i) =>
                        i.id === selectedItem.id ? { ...i, damage: Math.max(0, val) } : i,
                      ),
                    },
                  }))
                }
              />
            </div>
          )}

          {tab === 'spells' && selectedSpell && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
              <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedSpell.name}</h3>
              <FieldRow
                label="名稱"
                value={selectedSpell.name}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      spells: prev.database.spells.map((s) =>
                        s.id === selectedSpell.id ? { ...s, name: val } : s,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="法力消耗 (SP)"
                value={selectedSpell.spCost}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      spells: prev.database.spells.map((s) =>
                        s.id === selectedSpell.id ? { ...s, spCost: Math.max(0, val) } : s,
                      ),
                    },
                  }))
                }
              />
              <NumberRow
                label="威力數值"
                value={selectedSpell.power}
                onChange={(val) =>
                  onUpdateProject((prev) => ({
                    ...prev,
                    database: {
                      ...prev.database,
                      spells: prev.database.spells.map((s) =>
                        s.id === selectedSpell.id ? { ...s, power: Math.max(0, val) } : s,
                      ),
                    },
                  }))
                }
              />
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
}

function FieldRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
      <span style={{ color: '#9aa3b2' }}>{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          background: '#0d0f14',
          color: '#e6e2d8',
          border: '1px solid #2d3548',
          borderRadius: 4,
          padding: '6px 8px',
        }}
      />
    </label>
  );
}

function NumberRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
      <span style={{ color: '#9aa3b2' }}>{label}</span>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        style={{
          background: '#0d0f14',
          color: '#e6e2d8',
          border: '1px solid #2d3548',
          borderRadius: 4,
          padding: '6px 8px',
        }}
      />
    </label>
  );
}
