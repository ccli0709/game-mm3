import { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  DEFAULT_MAX_DURABILITY,
  DEFAULT_MATERIALS,
  DEFAULT_TERRAINS,
  generateFiveTierElements,
  type AffixElementType,
  type ClassDef,
  type ElementAffixDef,
  type ElementType,
  type ItemDef,
  type MaterialDef,
  type MonsterDef,
  type ProjectData,
  type SpellDef,
  type Stats,
  type StatusCondition,
  type TerrainDef,
} from '../../core/index.ts';
import { assetResolver, BUILTIN_ASSET_CATALOG } from '../../assets/index.ts';
import { zhTW } from '../../i18n/zh-TW.ts';
import { AssetUploadPanel } from './AssetUploadPanel.tsx';
import { DevComponentTag } from '../../ui/DevComponentTag.tsx';

interface DatabaseEditorProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
}

type DbTab =
  | 'monsters'
  | 'items'
  | 'spells'
  | 'materials'
  | 'elements'
  | 'classes'
  | 'terrains'
  | 'assets';

const AFFIX_ELEMENT_LABELS: Record<AffixElementType, string> = {
  fire: '火 (fire)',
  electric: '電 (electric)',
  cold: '冷 (cold)',
  acid: '酸毒 (acid)',
  magic: '魔法 (magic)',
};

const ITEM_TYPE_OPTIONS: Array<{ value: ItemDef['type']; label: string }> = [
  { value: 'weapon_melee', label: '近戰武器' },
  { value: 'weapon_ranged', label: '遠距武器' },
  { value: 'armor', label: '護甲' },
  { value: 'shield', label: '盾牌' },
  { value: 'accessory', label: '飾品' },
  { value: 'consumable', label: '消耗品' },
  { value: 'scroll', label: '法術卷軸' },
  { value: 'quest_key', label: '任務關鍵道具' },
];

export function DatabaseEditor({
  project,
  onUpdateProject,
}: DatabaseEditorProps) {
  const [tab, setTab] = useState<DbTab>('monsters');
  const [selectedId, setSelectedId] = useState<string>(
    project.database.monsters[0]?.id ?? '',
  );
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});

  const switchTab = (nextTab: DbTab) => {
    setTab(nextTab);
    if (nextTab === 'monsters') {
      setSelectedId(project.database.monsters[0]?.id ?? '');
    } else if (nextTab === 'items') {
      setSelectedId(project.database.items[0]?.id ?? '');
    } else if (nextTab === 'materials') {
      setSelectedId(project.database.materials[0]?.id ?? '');
    } else if (nextTab === 'elements') {
      setSelectedId(project.database.elements[0]?.id ?? '');
    } else if (nextTab === 'classes') {
      setSelectedId(project.database.classes[0]?.id ?? '');
    } else if (nextTab === 'terrains') {
      setSelectedId(
        (project.database.terrains.length > 0
          ? project.database.terrains
          : DEFAULT_TERRAINS)[0]?.id ?? 'stone',
      );
    } else {
      setSelectedId(project.database.spells[0]?.id ?? '');
    }
  };

  const terrainsList = DEFAULT_TERRAINS.map(
    (def) => project.database.terrains.find((t) => t.id === def.id) ?? def,
  );

  const selectedMonster = project.database.monsters.find(
    (m) => m.id === selectedId,
  );
  const selectedItem = project.database.items.find((i) => i.id === selectedId);
  const selectedSpell = project.database.spells.find(
    (s) => s.id === selectedId,
  );
  const selectedMaterial = project.database.materials.find(
    (m) => m.id === selectedId,
  );
  const selectedElement = project.database.elements.find(
    (e) => e.id === selectedId,
  );
  const selectedClass = project.database.classes.find(
    (c) => c.id === selectedId,
  );
  const selectedTerrain = terrainsList.find((t) => t.id === selectedId);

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
    } else if (tab === 'materials') {
      const entry: MaterialDef = {
        id,
        name: '新材質',
        acMod: 1,
        hitMod: 1,
        dmgMod: 1,
        priceMultiplier: 1.2,
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: {
          ...prev.database,
          materials: [...prev.database.materials, entry],
        },
      }));
    } else if (tab === 'elements') {
      const entry: ElementAffixDef = {
        id,
        name: '新元素',
        element: 'fire',
        tier: 1,
        damageBonus: 3,
        resistanceBonus: 10,
        priceMultiplier: 1.4,
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: {
          ...prev.database,
          elements: [...prev.database.elements, entry],
        },
      }));
    } else if (tab === 'classes') {
      const entry: ClassDef = {
        id,
        name: '新職業',
        description: '自訂職業',
        hpPerLevel: 8,
        spPerLevel: 2,
        magicSchool: 'arcane',
        canEquipTypes: ['weapon_melee', 'armor', 'accessory'],
        baseAttacksPerRound: 1,
        baseStats: {},
        baseResistances: {},
        startingSpellIds: [],
        startingSkillIds: [],
        attackBonuses: { melee: 0, ranged: 0, magic: 0 },
        canUseShield: false,
        canUseMagic: true,
      };
      onUpdateProject((prev) => ({
        ...prev,
        database: {
          ...prev.database,
          classes: [...prev.database.classes, entry],
        },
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
        : tab === 'materials'
          ? project.database.materials
          : tab === 'elements'
            ? project.database.elements
            : tab === 'classes'
              ? project.database.classes
              : tab === 'terrains'
                ? terrainsList
                : project.database.spells;

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      <DevComponentTag name="DatabaseEditor.tsx" corner="bottom-right" />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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
          className={`btn ${tab === 'materials' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('materials')}
        >
          材質表（{project.database.materials.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'elements' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('elements')}
        >
          元素表（{project.database.elements.length}）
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
          className={`btn ${tab === 'classes' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('classes')}
        >
          職業表（{project.database.classes.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'terrains' ? 'btn-primary' : ''}`}
          onClick={() => switchTab('terrains')}
        >
          地格表（{terrainsList.length}）
        </button>
        <button
          type="button"
          className={`btn ${tab === 'assets' ? 'btn-primary' : ''}`}
          onClick={() => setTab('assets')}
        >
          自訂 2D 貼圖（
          {
            new Set([
              ...BUILTIN_ASSET_CATALOG.map((b) => b.id),
              ...project.assets.customTextures.map((c) => c.id),
            ]).size
          }
          ）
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12, color: '#d4af37' }}>項目清單</strong>
            <div style={{ display: 'flex', gap: 4 }}>
              {tab === 'elements' && (
                <button
                  type="button"
                  className="btn"
                  title="依火/電/冷/酸毒/魔法各隨機生成 5 個等級"
                  onClick={() => {
                    const nextElements = generateFiveTierElements(true);
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: { ...prev.database, elements: nextElements },
                    }));
                    setSelectedId(nextElements[0]?.id ?? '');
                  }}
                >
                  <Sparkles size={12} /> 隨機5級
                </button>
              )}
              {tab === 'materials' && project.database.materials.length === 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    onUpdateProject((prev) => ({
                      ...prev,
                      database: { ...prev.database, materials: DEFAULT_MATERIALS },
                    }));
                    setSelectedId(DEFAULT_MATERIALS[0]?.id ?? '');
                  }}
                >
                  預設22種
                </button>
              )}
              {tab !== 'terrains' && (
                <button type="button" className="btn" onClick={addEntry}>
                  <Plus size={12} /> 新增
                </button>
              )}
            </div>
          </div>
          {tab === 'items' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {ITEM_TYPE_OPTIONS.map((cat) => {
                const groupItems = project.database.items.filter(
                  (i) => i.type === cat.value,
                );
                return (
                  <TreeCategoryGroup
                    key={cat.value}
                    label={cat.label}
                    items={groupItems.map((entry) => ({
                      id: entry.id,
                      label: entry.name,
                    }))}
                    selectedId={selectedId}
                    collapsed={Boolean(collapsedGroups[`item_${cat.value}`])}
                    onToggle={() =>
                      setCollapsedGroups((prev) => ({
                        ...prev,
                        [`item_${cat.value}`]: !prev[`item_${cat.value}`],
                      }))
                    }
                    onSelect={setSelectedId}
                  />
                );
              })}
            </div>
          ) : tab === 'elements' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(Object.keys(AFFIX_ELEMENT_LABELS) as AffixElementType[]).map(
                (elemKey) => {
                  const groupElements = project.database.elements
                    .filter((e) => e.element === elemKey)
                    .sort((a, b) => a.tier - b.tier);
                  return (
                    <TreeCategoryGroup
                      key={elemKey}
                      label={AFFIX_ELEMENT_LABELS[elemKey]}
                      items={groupElements.map((entry) => ({
                        id: entry.id,
                        label: `${entry.name} (Lv.${entry.tier})`,
                      }))}
                      selectedId={selectedId}
                      collapsed={Boolean(collapsedGroups[`elem_${elemKey}`])}
                      onToggle={() =>
                        setCollapsedGroups((prev) => ({
                          ...prev,
                          [`elem_${elemKey}`]: !prev[`elem_${elemKey}`],
                        }))
                      }
                      onSelect={setSelectedId}
                    />
                  );
                },
              )}
            </div>
          ) : (
            currentList.map((entry) => (
              <button
                key={entry.id}
                type="button"
                className={`btn ${entry.id === selectedId ? 'btn-primary' : ''}`}
                style={{ justifyContent: 'flex-start' }}
                onClick={() => setSelectedId(entry.id)}
              >
                {entry.name}
              </button>
            ))
          )}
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

          {tab === 'items' && selectedItem && (() => {
            const updateItem = (patch: Partial<ItemDef>) =>
              onUpdateProject((prev) => ({
                ...prev,
                database: {
                  ...prev.database,
                  items: prev.database.items.map((i) =>
                    i.id === selectedItem.id ? { ...i, ...patch } : i,
                  ),
                },
              }));
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
                <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedItem.name}</h3>
                <FieldRow
                  label="名稱"
                  value={selectedItem.name}
                  onChange={(val) => updateItem({ name: val })}
                />
                <FieldRow
                  label="說明"
                  value={selectedItem.description}
                  onChange={(val) => updateItem({ description: val })}
                />
                <SelectRow
                  label="道具類型"
                  value={selectedItem.type}
                  options={ITEM_TYPE_OPTIONS.map((opt) => ({
                    value: opt.value,
                    label: `${opt.label} (${opt.value})`,
                  }))}
                  onChange={(val) => updateItem({ type: val as ItemDef['type'] })}
                />
                <NumberRow
                  label="價格（金幣）"
                  value={selectedItem.price}
                  onChange={(val) => updateItem({ price: Math.max(0, val) })}
                />
                <NumberRow
                  label="武器傷害"
                  value={selectedItem.damage ?? 0}
                  onChange={(val) => updateItem({ damage: Math.max(0, val) })}
                />
                <NumberRow
                  label="防禦力 (AC)"
                  value={selectedItem.armorClass ?? 0}
                  onChange={(val) => updateItem({ armorClass: Math.max(0, val) })}
                />
                <NumberRow
                  label={`最大耐久度（預設 ${DEFAULT_MAX_DURABILITY}）`}
                  value={selectedItem.maxDurability ?? DEFAULT_MAX_DURABILITY}
                  onChange={(val) => updateItem({ maxDurability: Math.max(1, val) })}
                />
                <SelectRow
                  label="材質詞綴（選填預設材質）"
                  value={selectedItem.material ?? ''}
                  options={[
                    { value: '', label: '（無預設材質，由遊戲動態附加）' },
                    ...(project.database.materials.length > 0
                      ? project.database.materials
                      : DEFAULT_MATERIALS
                    ).map((mod) => ({
                      value: mod.id,
                      label: `${mod.name} (AC ${mod.acMod >= 0 ? '+' : ''}${mod.acMod}, 傷害 ${mod.dmgMod >= 0 ? '+' : ''}${mod.dmgMod})`,
                    })),
                  ]}
                  onChange={(val) => updateItem({ material: val || undefined })}
                />
                <SelectRow
                  label="元素附魔"
                  value={selectedItem.elementEnchant ?? ''}
                  options={[
                    { value: '', label: '（無附魔）' },
                    { value: 'physical', label: '物理 (physical)' },
                    { value: 'fire', label: '火焰 (fire)' },
                    { value: 'cold', label: '冰冷 (cold)' },
                    { value: 'electric', label: '閃電 (electric)' },
                    { value: 'acid', label: '強酸 (acid)' },
                    { value: 'magic', label: '魔法 (magic)' },
                  ]}
                  onChange={(val) =>
                    updateItem({
                      elementEnchant: (val || undefined) as ElementType | undefined,
                    })
                  }
                />
                <NumberRow
                  label="附魔額外傷害"
                  value={selectedItem.elementDamage ?? 0}
                  onChange={(val) => updateItem({ elementDamage: Math.max(0, val) })}
                />
                {selectedItem.type === 'scroll' && (
                  <SelectRow
                    label="卷軸施放法術"
                    value={selectedItem.scrollSpellId ?? ''}
                    options={[
                      { value: '', label: '（請選擇法術）' },
                      ...project.database.spells.map((s) => ({
                        value: s.id,
                        label: `${s.name} (${s.id})`,
                      })),
                    ]}
                    onChange={(val) => updateItem({ scrollSpellId: val || undefined })}
                  />
                )}
              </div>
            );
          })()}

          {tab === 'spells' && selectedSpell && (() => {
            const updateSpell = (patch: Partial<SpellDef>) =>
              onUpdateProject((prev) => ({
                ...prev,
                database: {
                  ...prev.database,
                  spells: prev.database.spells.map((s) =>
                    s.id === selectedSpell.id ? { ...s, ...patch } : s,
                  ),
                },
              }));
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
                <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedSpell.name}</h3>
                <FieldRow
                  label="名稱"
                  value={selectedSpell.name}
                  onChange={(val) => updateSpell({ name: val })}
                />
                <FieldRow
                  label="說明"
                  value={selectedSpell.description}
                  onChange={(val) => updateSpell({ description: val })}
                />
                <SelectRow
                  label="效果類型"
                  value={selectedSpell.effectType}
                  options={[
                    { value: 'damage', label: '攻擊傷害 (damage)' },
                    { value: 'heal', label: '生命治療 (heal)' },
                    { value: 'buff', label: '抗性增益 (buff)' },
                    { value: 'utility', label: '探索輔助 (utility)' },
                  ]}
                  onChange={(val) =>
                    updateSpell({ effectType: val as SpellDef['effectType'] })
                  }
                />
                <SelectRow
                  label="目標類型"
                  value={selectedSpell.target}
                  options={[
                    { value: 'single_enemy', label: '單一敵人 (single_enemy)' },
                    { value: 'all_enemies', label: '全體敵人 (all_enemies)' },
                    { value: 'single_ally', label: '單一隊友 (single_ally)' },
                    { value: 'all_allies', label: '全體隊友 (all_allies)' },
                    { value: 'utility', label: '探索效用 (utility)' },
                  ]}
                  onChange={(val) =>
                    updateSpell({ target: val as SpellDef['target'] })
                  }
                />
                <SelectRow
                  label="元素屬性（來自元素表）"
                  value={selectedSpell.elementAffixId ?? ''}
                  options={[
                    { value: '', label: '（無關聯元素）' },
                    ...project.database.elements.map((e) => ({
                      value: e.id,
                      label: `${e.name} [${AFFIX_ELEMENT_LABELS[e.element]} Lv.${e.tier}] (傷+${e.damageBonus} / 抗+${e.resistanceBonus}%)`,
                    })),
                  ]}
                  onChange={(val) =>
                    updateSpell({ elementAffixId: val || undefined })
                  }
                />
                <NumberRow
                  label="法力消耗 (SP)"
                  value={selectedSpell.spCost}
                  onChange={(val) => updateSpell({ spCost: Math.max(0, val) })}
                />
                <NumberRow
                  label="基礎威力／抗性加值"
                  value={selectedSpell.power}
                  onChange={(val) => updateSpell({ power: Math.max(0, val) })}
                />
              </div>
            );
          })()}

          {tab === 'materials' && selectedMaterial && (() => {
            const updateMaterial = (patch: Partial<MaterialDef>) =>
              onUpdateProject((prev) => ({
                ...prev,
                database: {
                  ...prev.database,
                  materials: prev.database.materials.map((m) =>
                    m.id === selectedMaterial.id ? { ...m, ...patch } : m,
                  ),
                },
              }));
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedMaterial.name}</h3>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        database: {
                          ...prev.database,
                          materials: prev.database.materials.filter(
                            (m) => m.id !== selectedMaterial.id,
                          ),
                        },
                      }))
                    }
                  >
                    <Trash2 size={13} /> 刪除
                  </button>
                </div>
                <FieldRow
                  label="材質名稱"
                  value={selectedMaterial.name}
                  onChange={(val) => updateMaterial({ name: val })}
                />
                <NumberRow
                  label="防禦力加成 (AC)"
                  value={selectedMaterial.acMod}
                  onChange={(val) => updateMaterial({ acMod: val })}
                />
                <NumberRow
                  label="命中加成"
                  value={selectedMaterial.hitMod}
                  onChange={(val) => updateMaterial({ hitMod: val })}
                />
                <NumberRow
                  label="傷害加成"
                  value={selectedMaterial.dmgMod}
                  onChange={(val) => updateMaterial({ dmgMod: val })}
                />
                <NumberRow
                  label="價格倍率（如 1.2）"
                  value={selectedMaterial.priceMultiplier}
                  onChange={(val) =>
                    updateMaterial({ priceMultiplier: Math.max(0.1, val) })
                  }
                />
              </div>
            );
          })()}

          {tab === 'elements' && selectedElement && (() => {
            const updateElement = (patch: Partial<ElementAffixDef>) =>
              onUpdateProject((prev) => ({
                ...prev,
                database: {
                  ...prev.database,
                  elements: prev.database.elements.map((e) =>
                    e.id === selectedElement.id ? { ...e, ...patch } : e,
                  ),
                },
              }));
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, color: '#d4af37' }}>
                    {selectedElement.name} (Lv.{selectedElement.tier})
                  </h3>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        database: {
                          ...prev.database,
                          elements: prev.database.elements.filter(
                            (e) => e.id !== selectedElement.id,
                          ),
                        },
                      }))
                    }
                  >
                    <Trash2 size={13} /> 刪除
                  </button>
                </div>
                <FieldRow
                  label="前綴名稱（如：寒冰）"
                  value={selectedElement.name}
                  onChange={(val) => updateElement({ name: val })}
                />
                <SelectRow
                  label="元素類別"
                  value={selectedElement.element}
                  options={Object.entries(AFFIX_ELEMENT_LABELS).map(([value, label]) => ({
                    value,
                    label,
                  }))}
                  onChange={(val) =>
                    updateElement({ element: val as AffixElementType })
                  }
                />
                <NumberRow
                  label="等級（1 ~ 5）"
                  value={selectedElement.tier}
                  onChange={(val) =>
                    updateElement({ tier: Math.min(5, Math.max(1, val)) })
                  }
                />
                <NumberRow
                  label="武器傷害加成"
                  value={selectedElement.damageBonus}
                  onChange={(val) =>
                    updateElement({ damageBonus: Math.max(0, val) })
                  }
                />
                <NumberRow
                  label="防具/飾品抗性加成（%）"
                  value={selectedElement.resistanceBonus}
                  onChange={(val) =>
                    updateElement({
                      resistanceBonus: Math.min(100, Math.max(0, val)),
                    })
                  }
                />
                <NumberRow
                  label="價格倍率（如 1.8）"
                  value={selectedElement.priceMultiplier}
                  onChange={(val) =>
                    updateElement({ priceMultiplier: Math.max(0.1, val) })
                  }
                />
              </div>
            );
          })()}

          {tab === 'classes' && selectedClass && (() => {
            const updateClass = (patch: Partial<ClassDef>) =>
              onUpdateProject((prev) => ({
                ...prev,
                database: {
                  ...prev.database,
                  classes: prev.database.classes.map((c) =>
                    c.id === selectedClass.id ? { ...c, ...patch } : c,
                  ),
                },
              }));
            const bonuses = selectedClass.attackBonuses ?? {
              melee: 0,
              ranged: 0,
              magic: 0,
            };
            const baseStats = selectedClass.baseStats ?? {};
            const baseRes = selectedClass.baseResistances ?? {};
            const startingSpells = selectedClass.startingSpellIds ?? [];
            const startingSkills = selectedClass.startingSkillIds ?? [];
            const canUseMagic = selectedClass.canUseMagic ?? true;
            const canUseShield = selectedClass.canUseShield ?? false;

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 520 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, color: '#d4af37' }}>{selectedClass.name}</h3>
                  <button
                    type="button"
                    className="btn btn-danger"
                    disabled={project.database.classes.length <= 1}
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        database: {
                          ...prev.database,
                          classes: prev.database.classes.filter(
                            (c) => c.id !== selectedClass.id,
                          ),
                        },
                      }))
                    }
                  >
                    <Trash2 size={13} /> 刪除
                  </button>
                </div>

                <FieldRow
                  label="職業名稱"
                  value={selectedClass.name}
                  onChange={(val) => updateClass({ name: val })}
                />
                <FieldRow
                  label="說明"
                  value={selectedClass.description}
                  onChange={(val) => updateClass({ description: val })}
                />

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <NumberRow
                    label="每級 HP 成長"
                    value={selectedClass.hpPerLevel}
                    onChange={(val) =>
                      updateClass({ hpPerLevel: Math.max(1, val) })
                    }
                  />
                  <NumberRow
                    label="每級 SP 成長"
                    value={selectedClass.spPerLevel}
                    onChange={(val) =>
                      updateClass({ spPerLevel: Math.max(0, val) })
                    }
                  />
                  <NumberRow
                    label="基礎攻擊次數"
                    value={selectedClass.baseAttacksPerRound}
                    onChange={(val) =>
                      updateClass({ baseAttacksPerRound: Math.max(1, val) })
                    }
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    gap: 16,
                    padding: '6px 8px',
                    background: '#131722',
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={canUseShield}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        const nextEquip = checked
                          ? Array.from(
                              new Set([...selectedClass.canEquipTypes, 'shield']),
                            )
                          : selectedClass.canEquipTypes.filter(
                              (t) => t !== 'shield',
                            );
                        updateClass({
                          canUseShield: checked,
                          canEquipTypes: nextEquip,
                        });
                      }}
                    />
                    能否持盾
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input
                      type="checkbox"
                      checked={canUseMagic}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        updateClass({
                          canUseMagic: checked,
                          magicSchool: checked
                            ? selectedClass.magicSchool === 'none'
                              ? 'arcane'
                              : selectedClass.magicSchool
                            : 'none',
                        });
                      }}
                    />
                    能否使用魔法
                  </label>
                </div>

                {canUseMagic && (
                  <SelectRow
                    label="魔法學派"
                    value={selectedClass.magicSchool}
                    options={[
                      { value: 'arcane', label: '秘法 (arcane)' },
                      { value: 'divine', label: '神聖 (divine)' },
                      { value: 'none', label: '無 (none)' },
                    ]}
                    onChange={(val) =>
                      updateClass({
                        magicSchool: val as ClassDef['magicSchool'],
                      })
                    }
                  />
                )}

                <div style={{ fontSize: 12, color: '#d4af37', marginTop: 4 }}>
                  初始攻擊加成
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <NumberRow
                    label="近戰攻擊加成"
                    value={bonuses.melee}
                    onChange={(val) =>
                      updateClass({
                        attackBonuses: { ...bonuses, melee: val },
                      })
                    }
                  />
                  <NumberRow
                    label="遠距攻擊加成"
                    value={bonuses.ranged}
                    onChange={(val) =>
                      updateClass({
                        attackBonuses: { ...bonuses, ranged: val },
                      })
                    }
                  />
                  <NumberRow
                    label="魔法攻擊加成"
                    value={bonuses.magic}
                    onChange={(val) =>
                      updateClass({
                        attackBonuses: { ...bonuses, magic: val },
                      })
                    }
                  />
                </div>

                <div style={{ fontSize: 12, color: '#d4af37', marginTop: 4 }}>
                  基本屬性調整（建角時加於基礎 10 之上）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {(Object.keys(zhTW.stats) as Array<keyof Stats>).map((statKey) => (
                    <NumberRow
                      key={statKey}
                      label={zhTW.stats[statKey]}
                      value={baseStats[statKey] ?? 0}
                      onChange={(val) =>
                        updateClass({
                          baseStats: { ...baseStats, [statKey]: val },
                        })
                      }
                    />
                  ))}
                </div>

                <div style={{ fontSize: 12, color: '#d4af37', marginTop: 4 }}>
                  初始元素抗性（%）
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
                  {(Object.keys(AFFIX_ELEMENT_LABELS) as AffixElementType[]).map(
                    (elemKey) => (
                      <NumberRow
                        key={elemKey}
                        label={AFFIX_ELEMENT_LABELS[elemKey].split(' ')[0]}
                        value={baseRes[elemKey] ?? 0}
                        onChange={(val) =>
                          updateClass({
                            baseResistances: {
                              ...baseRes,
                              [elemKey]: Math.min(100, Math.max(0, val)),
                            },
                          })
                        }
                      />
                    ),
                  )}
                </div>

                <div style={{ fontSize: 12, color: '#d4af37', marginTop: 4 }}>
                  初始魔法書{!canUseMagic && '（此職業無法使用魔法）'}
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 4,
                    padding: 8,
                    background: '#131722',
                    borderRadius: 4,
                    fontSize: 12,
                    opacity: canUseMagic ? 1 : 0.45,
                  }}
                >
                  {project.database.spells.map((sp) => (
                    <label
                      key={sp.id}
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <input
                        type="checkbox"
                        disabled={!canUseMagic}
                        checked={startingSpells.includes(sp.id)}
                        onChange={(e) =>
                          updateClass({
                            startingSpellIds: e.target.checked
                              ? [...startingSpells, sp.id]
                              : startingSpells.filter((id) => id !== sp.id),
                          })
                        }
                      />
                      <span>{sp.name}</span>
                    </label>
                  ))}
                </div>

                <div style={{ fontSize: 12, color: '#d4af37', marginTop: 4 }}>
                  預設次要技能
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 4,
                    padding: 8,
                    background: '#131722',
                    borderRadius: 4,
                    fontSize: 12,
                  }}
                >
                  {project.database.skills.map((sk) => (
                    <label
                      key={sk.id}
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                    >
                      <input
                        type="checkbox"
                        checked={startingSkills.includes(sk.id)}
                        onChange={(e) =>
                          updateClass({
                            startingSkillIds: e.target.checked
                              ? [...startingSkills, sk.id]
                              : startingSkills.filter((id) => id !== sk.id),
                          })
                        }
                      />
                      <span>{sk.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            );
          })()}

          {tab === 'terrains' && selectedTerrain && (() => {
            const updateTerrain = (patch: Partial<TerrainDef>) =>
              onUpdateProject((prev) => {
                const base = DEFAULT_TERRAINS.map(
                  (def) => prev.database.terrains.find((t) => t.id === def.id) ?? def,
                );
                return {
                  ...prev,
                  database: {
                    ...prev.database,
                    terrains: base.map((t) =>
                      t.id === selectedTerrain.id ? { ...t, ...patch } : t,
                    ),
                  },
                };
              });

            const floorTexOptions = [
              { value: 'floor_stone', label: '預設石板 (floor_stone)' },
              { value: 'floor_grass', label: '預設草地 (floor_grass)' },
              { value: 'floor_desert', label: '預設沙漠 (floor_desert)' },
              { value: 'floor_water', label: '預設水域 (floor_water)' },
              { value: 'floor_lava', label: '預設岩漿 (floor_lava)' },
              { value: 'wall_stone', label: '石塊紋理 (wall_stone)' },
              { value: 'wall_mountain', label: '山岩紋理 (wall_mountain)' },
              ...project.assets.customTextures
                .filter((t) => t.category === 'floor')
                .map((t) => ({
                  value: t.id,
                  label: `自訂地板 - ${t.name} (${t.id})`,
                })),
            ];

            const floorIconOptions = [
              { value: '', label: '（無預設 2D 圖示）' },
              ...BUILTIN_ASSET_CATALOG.filter((a) => a.category === 'monster').map(
                (a) => ({
                  value: a.id,
                  label: `${a.name} (${a.id})`,
                }),
              ),
              ...project.assets.customTextures
                .filter((t) => t.category === 'monster')
                .map((t) => ({
                  value: t.id,
                  label: `自訂圖示 - ${t.name} (${t.id})`,
                })),
            ];

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxWidth: 480 }}>
                <h3 style={{ margin: 0, color: '#d4af37' }}>
                  {selectedTerrain.name} ({selectedTerrain.id})
                </h3>
                <div style={{ fontSize: 11, color: '#9aa3b2' }}>
                  城鎮與地下城移動固定為 5 分鐘；野外依以下基礎分鐘數計算（石板基準 15 分鐘）。
                </div>
                <FieldRow
                  label="地格名稱"
                  value={selectedTerrain.name}
                  onChange={(val) => updateTerrain({ name: val })}
                />
                <NumberRow
                  label="野外基礎移動時間（分鐘）"
                  value={selectedTerrain.baseMinutes}
                  onChange={(val) =>
                    updateTerrain({ baseMinutes: Math.max(1, val) })
                  }
                />
                <SelectRow
                  label="對應輔助技能（須隊伍全員持有才免懲罰）"
                  value={selectedTerrain.requiredSkillId ?? ''}
                  options={[
                    { value: '', label: '（無需技能，不懲罰）' },
                    ...project.database.skills.map((s) => ({
                      value: s.id,
                      label: `${s.name} (${s.id})`,
                    })),
                  ]}
                  onChange={(val) =>
                    updateTerrain({ requiredSkillId: val || undefined })
                  }
                />
                <NumberRow
                  label="未全員持有技能之移動時間倍率（如 2 = 2 倍）"
                  value={selectedTerrain.penaltyMultiplier}
                  onChange={(val) =>
                    updateTerrain({ penaltyMultiplier: Math.max(1, val) })
                  }
                />
                <SelectRow
                  label="預設 2D 貼圖"
                  value={selectedTerrain.defaultTextureId}
                  options={floorTexOptions}
                  onChange={(val) => updateTerrain({ defaultTextureId: val })}
                />
                <SelectRow
                  label="預設 2D 圖示"
                  value={selectedTerrain.defaultIconId ?? ''}
                  options={floorIconOptions}
                  onChange={(val) =>
                    updateTerrain({ defaultIconId: val || undefined })
                  }
                />
                <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11, color: '#9aa3b2' }}>貼圖預覽：</span>
                    <img
                      src={assetResolver.getDataUrl(selectedTerrain.defaultTextureId)}
                      alt={selectedTerrain.defaultTextureId}
                      width={36}
                      height={36}
                      style={{
                        imageRendering: 'pixelated',
                        border: '1px solid #2d3548',
                        borderRadius: 4,
                        background: '#0d0f14',
                      }}
                    />
                  </div>
                  {selectedTerrain.defaultIconId && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 11, color: '#9aa3b2' }}>圖示預覽：</span>
                      <img
                        src={assetResolver.getDataUrl(selectedTerrain.defaultIconId)}
                        alt={selectedTerrain.defaultIconId}
                        width={36}
                        height={36}
                        style={{
                          imageRendering: 'pixelated',
                          border: '1px solid #2d3548',
                          borderRadius: 4,
                          background: '#0d0f14',
                        }}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
      )}
    </div>
  );
}

function TreeCategoryGroup({
  label,
  items,
  selectedId,
  collapsed,
  onToggle,
  onSelect,
}: {
  label: string;
  items: Array<{ id: string; label: string }>;
  selectedId: string;
  collapsed: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <button
        type="button"
        className="btn"
        style={{
          justifyContent: 'space-between',
          padding: '5px 8px',
          fontSize: 12,
          color: '#d4af37',
          background: '#131722',
        }}
        onClick={onToggle}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          {label}
        </span>
        <span style={{ color: '#9aa3b2', fontSize: 11 }}>{items.length}</span>
      </button>
      {!collapsed && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 3,
            marginLeft: 10,
            paddingLeft: 8,
            borderLeft: '1px solid #2d3548',
          }}
        >
          {items.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={`btn ${entry.id === selectedId ? 'btn-primary' : ''}`}
              style={{ justifyContent: 'flex-start', fontSize: 12 }}
              onClick={() => onSelect(entry.id)}
            >
              {entry.label}
            </button>
          ))}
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

function SelectRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
      <span style={{ color: '#9aa3b2' }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          background: '#0d0f14',
          color: '#e6e2d8',
          border: '1px solid #2d3548',
          borderRadius: 4,
          padding: '6px 8px',
        }}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}
