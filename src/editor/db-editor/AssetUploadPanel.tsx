import { useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import type { CustomAssetMeta, ProjectData } from '../../core/index.ts';

interface AssetUploadPanelProps {
  project: ProjectData;
  onUpdateProject: (updater: (prev: ProjectData) => ProjectData) => void;
}

export function AssetUploadPanel({
  project,
  onUpdateProject,
}: AssetUploadPanelProps) {
  const [assetId, setAssetId] = useState('wall_stone');
  const [assetName, setAssetName] = useState('自訂石牆');
  const [category, setCategory] =
    useState<CustomAssetMeta['category']>('wall');

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 640 }}>
      <div className="panel-box" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="panel-title">
          <span>上傳自訂 2D 貼圖（可覆寫內建 ID 如 wall_stone / npc_elder / monster_goblin）</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 120px', gap: 8 }}>
          <input
            type="text"
            value={assetId}
            onChange={(e) => setAssetId(e.target.value)}
            placeholder="素材 ID（如 wall_stone）"
            style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
          />
          <input
            type="text"
            value={assetName}
            onChange={(e) => setAssetName(e.target.value)}
            placeholder="顯示名稱"
            style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
          />
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as CustomAssetMeta['category'])
            }
            style={{ background: '#0d0f14', color: '#e6e2d8', border: '1px solid #2d3548', borderRadius: 4, padding: '6px 8px', fontSize: 12 }}
          >
            <option value="wall">牆面</option>
            <option value="floor">地板</option>
            <option value="monster">怪物 / NPC</option>
            <option value="portrait">角色頭像</option>
            <option value="item">道具圖示</option>
          </select>
        </div>

        <label className="btn btn-primary" style={{ width: 'fit-content' }}>
          <Upload size={14} /> 選擇圖片檔案（PNG / JPG / WebP）
          <input
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={handleUpload}
          />
        </label>
      </div>

      <div className="panel-box">
        <div className="panel-title">
          <span>已上傳的自訂貼圖（{project.assets.customTextures.length}）</span>
        </div>
        {project.assets.customTextures.length === 0 ? (
          <div style={{ fontSize: 12, color: '#9aa3b2' }}>尚未上傳任何自訂貼圖</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 8 }}>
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
                    style={{ width: 36, height: 36, imageRendering: 'pixelated', borderRadius: 4 }}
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
  );
}
