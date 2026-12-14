import { useState } from 'react';
import { RefreshCw, Trash2, Upload } from 'lucide-react';
import {
  assetResolver,
  BUILTIN_ASSET_CATALOG,
  type BuiltinAssetGroup,
} from '../../assets/index.ts';
import type { CustomAssetMeta, ProjectData } from '../../core/index.ts';

interface AssetUploadPanelProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
}

const CATEGORY_LABELS: Record<CustomAssetMeta['category'], string> = {
  monster: '3D 圖示（NPC / 設施 / 怪物）',
  wall: '牆面貼圖',
  floor: '地板貼圖',
  portrait: '角色頭像',
  item: '道具圖示',
};

const GROUP_TABS: Array<{ key: 'all' | BuiltinAssetGroup; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'npc', label: 'NPC' },
  { key: 'building', label: '城鎮設施' },
  { key: 'monster_unit', label: '怪物' },
  { key: 'landmark', label: '入口與寶箱' },
  { key: 'terrain', label: '地格圖示' },
  { key: 'wall', label: '牆面貼圖' },
  { key: 'floor', label: '地板貼圖' },
];

export function AssetUploadPanel({
  project,
  onUpdateProject,
}: AssetUploadPanelProps) {
  const [assetId, setAssetId] = useState('custom_npc_01');
  const [assetName, setAssetName] = useState('自訂 3D 圖示');
  const [category, setCategory] =
    useState<CustomAssetMeta['category']>('monster');
  const [activeGroup, setActiveGroup] = useState<'all' | BuiltinAssetGroup>('all');

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !assetId.trim()) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const newMeta: CustomAssetMeta = {
        id: assetId.trim(),
        name: assetName.trim() || assetId.trim(),
        category,
        dataUrl,
      };
      onUpdateProject((prev) => ({
        ...prev,
        assets: {
          ...prev.assets,
          customTextures: [
            ...prev.assets.customTextures.filter((a) => a.id !== newMeta.id),
            newMeta,
          ],
        },
      }));
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const customMap = new Map(
    project.assets.customTextures.map((c) => [c.id, c]),
  );

  const visibleBuiltins = BUILTIN_ASSET_CATALOG.filter(
    (b) => activeGroup === 'all' || b.group === activeGroup,
  );

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '380px 1fr',
        gap: 12,
        height: '100%',
        minHeight: 0,
      }}
    >
      {/* 左欄：自訂貼圖上傳與已上傳清單 */}
      <div className="sidebar">
        <div className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="panel-title">
            <span>自訂貼圖上傳</span>
          </div>
          <p style={{ margin: 0, fontSize: 11, color: '#9aa3b2', lineHeight: 1.5 }}>
            可新增自訂 ID（在 TCA「3D 圖示」選單使用），或輸入內建 ID 直接覆寫原有外觀。
          </p>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11 }}>
            <span style={{ color: '#9aa3b2' }}>素材 ID</span>
            <input
              type="text"
              value={assetId}
              onChange={(e) => setAssetId(e.target.value)}
              placeholder="例如 custom_npc_01 或 wall_stone"
              style={{
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '6px 8px',
                fontSize: 12,
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11 }}>
            <span style={{ color: '#9aa3b2' }}>顯示名稱</span>
            <input
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder="顯示名稱"
              style={{
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '6px 8px',
                fontSize: 12,
              }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11 }}>
            <span style={{ color: '#9aa3b2' }}>素材分類</span>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as CustomAssetMeta['category'])
              }
              style={{
                background: '#0d0f14',
                color: '#e6e2d8',
                border: '1px solid #2d3548',
                borderRadius: 4,
                padding: '6px 8px',
                fontSize: 12,
              }}
            >
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="btn btn-primary" style={{ justifyContent: 'center', marginTop: 4 }}>
            <Upload size={14} /> 上傳圖片（PNG / JPG / WebP）
            <input
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleUpload}
            />
          </label>
        </div>

        <div className="panel-box" style={{ flex: 1, overflowY: 'auto' }}>
          <div className="panel-title">
            <span>已上傳的自訂貼圖（{project.assets.customTextures.length}）</span>
          </div>
          {project.assets.customTextures.length === 0 ? (
            <div style={{ fontSize: 12, color: '#9aa3b2' }}>
              尚未上傳任何自訂貼圖
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {project.assets.customTextures.map((tex) => (
                <div
                  key={tex.id}
                  style={{
                    background: '#131722',
                    border: '1px solid #2d3548',
                    borderRadius: 6,
                    padding: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <img
                      src={tex.dataUrl}
                      alt={tex.name}
                      style={{
                        width: 36,
                        height: 36,
                        imageRendering: 'pixelated',
                        borderRadius: 4,
                        background: '#090b0f',
                      }}
                    />
                    <div style={{ fontSize: 11 }}>
                      <strong>{tex.name}</strong>
                      <div style={{ color: '#9aa3b2' }}>{tex.id}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger"
                    style={{ padding: '4px 6px' }}
                    title="移除自訂貼圖（若為覆寫則恢復內建圖示）"
                    onClick={() =>
                      onUpdateProject((prev) => ({
                        ...prev,
                        assets: {
                          ...prev.assets,
                          customTextures: prev.assets.customTextures.filter(
                            (a) => a.id !== tex.id,
                          ),
                        },
                      }))
                    }
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 右欄：3D 圖示與貼圖管理畫面 */}
      <div className="sidebar">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <strong style={{ fontSize: 13, color: '#d4af37' }}>
            3D 圖示管理畫面（點擊「覆寫」可快速替換圖片）
          </strong>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {GROUP_TABS.map((tab) => {
            const count =
              tab.key === 'all'
                ? BUILTIN_ASSET_CATALOG.length
                : BUILTIN_ASSET_CATALOG.filter((b) => b.group === tab.key).length;
            const active = activeGroup === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                className={`btn ${active ? 'btn-primary' : ''}`}
                style={{ fontSize: 11, padding: '4px 10px' }}
                onClick={() => setActiveGroup(tab.key)}
              >
                {tab.label}（{count}）
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
            gap: 8,
            overflowY: 'auto',
          }}
        >
          {visibleBuiltins.map((entry) => {
            const isOverridden = customMap.has(entry.id);
            return (
              <div
                key={entry.id}
                className="panel-box"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  borderColor: isOverridden ? '#d4af37' : undefined,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <img
                    src={assetResolver.getDataUrl(entry.id)}
                    alt={entry.name}
                    style={{
                      width: 44,
                      height: 44,
                      imageRendering: 'pixelated',
                      borderRadius: 4,
                      background: '#090b0f',
                      border: '1px solid #2d3548',
                      flexShrink: 0,
                    }}
                  />
                  <div style={{ minWidth: 0, fontSize: 11 }}>
                    <div style={{ fontWeight: 700 }}>{entry.name}</div>
                    <div style={{ color: '#9aa3b2', wordBreak: 'break-all' }}>
                      {entry.id}
                    </div>
                    {isOverridden && (
                      <span style={{ color: '#d4af37', fontSize: 10 }}>
                        [已覆寫]
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 11, padding: '3px 6px', justifyContent: 'center' }}
                  onClick={() => {
                    setAssetId(entry.id);
                    setAssetName(entry.name);
                    setCategory(entry.category);
                  }}
                >
                  <RefreshCw size={11} /> 選取並覆寫
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
