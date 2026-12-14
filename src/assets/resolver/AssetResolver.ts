import * as THREE from 'three';
import type { CustomAssetMeta } from '../../core/index.ts';
import { BUILTIN_ENV_GENERATORS } from './builtinEnv.ts';
import { BUILTIN_SPRITE_GENERATORS } from './builtinSprites.ts';
import type { PixelDrawFn } from './pixelArtHelpers.ts';

/** 產生程序化像素貼圖（一般素材 64×64，天空貼圖 256×160） */
function createPixelCanvas(
  draw: PixelDrawFn,
  width = 64,
  height = width,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    draw(ctx, width, height);
  }
  return canvas;
}

const BUILTIN_GENERATORS: Record<string, PixelDrawFn> = {
  ...BUILTIN_ENV_GENERATORS,
  ...BUILTIN_SPRITE_GENERATORS,
};

/** 統一素材解析器：負責將 assetId 轉為 DataURL 或 Three.js Texture */
export class AssetResolver {
  private dataUrlCache = new Map<string, string>();
  private textureCache = new Map<string, THREE.Texture>();
  private customAssets = new Map<string, CustomAssetMeta>();

  setCustomAssets(assets: CustomAssetMeta[]): void {
    this.customAssets.clear();
    for (const asset of assets) {
      this.customAssets.set(asset.id, asset);
    }
    this.textureCache.clear();
  }

  getDataUrl(assetId: string): string {
    const custom = this.customAssets.get(assetId);
    if (custom) return custom.dataUrl;

    const cached = this.dataUrlCache.get(assetId);
    if (cached) return cached;

    const draw = BUILTIN_GENERATORS[assetId] ?? BUILTIN_GENERATORS.wall_stone;
    const canvas = createPixelCanvas(draw, 64, 64);
    const url = canvas.toDataURL('image/png');
    this.dataUrlCache.set(assetId, url);
    return url;
  }

  getThreeTexture(assetId: string): THREE.Texture {
    const cached = this.textureCache.get(assetId);
    if (cached) return cached;

    const custom = this.customAssets.get(assetId);
    let texture: THREE.Texture;

    if (custom) {
      texture = new THREE.TextureLoader().load(custom.dataUrl);
    } else {
      const draw = BUILTIN_GENERATORS[assetId] ?? BUILTIN_GENERATORS.wall_stone;
      const canvas = createPixelCanvas(draw, 64, 64);
      texture = new THREE.CanvasTexture(canvas);
    }

    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(assetId, texture);
    return texture;
  }
}

export interface BuiltinAssetEntry {
  id: string;
  name: string;
  category: CustomAssetMeta['category'];
}

/** 內建 2D 貼圖與 3D 圖示清單（供後台素材管理畫面顯示） */
export const BUILTIN_ASSET_CATALOG: BuiltinAssetEntry[] = [
  { id: 'npc_elder', name: 'NPC - 長老', category: 'monster' },
  { id: 'npc_villager_male', name: 'NPC - 男村民', category: 'monster' },
  { id: 'npc_villager_female', name: 'NPC - 女村民', category: 'monster' },
  { id: 'npc_villager_elder', name: 'NPC - 老人村民', category: 'monster' },
  { id: 'npc_goblin_male', name: 'NPC - 男哥布林', category: 'monster' },
  { id: 'npc_goblin_female', name: 'NPC - 女哥布林', category: 'monster' },
  { id: 'npc_ghost_villager', name: 'NPC - 村民亡魂', category: 'monster' },
  { id: 'npc_ghost_warrior', name: 'NPC - 戰士亡魂', category: 'monster' },
  { id: 'building_blacksmith', name: '設施 - 鐵匠鋪 / 商店', category: 'monster' },
  { id: 'building_temple', name: '設施 - 神殿', category: 'monster' },
  { id: 'building_training', name: '設施 - 訓練場', category: 'monster' },
  { id: 'building_guild', name: '設施 - 魔法公會', category: 'monster' },
  { id: 'building_trainer', name: '設施 - 導師學院', category: 'monster' },
  { id: 'building_tavern', name: '設施 - 冒險者酒館', category: 'monster' },
  { id: 'building_bank', name: '設施 - 銀行', category: 'monster' },
  { id: 'building_inn', name: '設施 - 旅館', category: 'monster' },
  { id: 'monster_goblin', name: '怪物 - 哥布林斥候', category: 'monster' },
  { id: 'monster_skeleton', name: '怪物 - 地窖骷髏兵', category: 'monster' },
  { id: 'monster_ghost', name: '怪物 - 地窖幽靈', category: 'monster' },
  { id: 'terrain_forest', name: '地格圖示 - 森林', category: 'monster' },
  { id: 'terrain_mountain', name: '地格圖示 - 山脈', category: 'monster' },
  { id: 'terrain_teleporter', name: '地格圖示 - 傳送點', category: 'monster' },
  { id: 'terrain_pit', name: '地格圖示 - 陷阱坑', category: 'monster' },
  { id: 'wall_stone', name: '牆面 - 地下城石牆', category: 'wall' },
  { id: 'wall_mountain', name: '牆面 - 野外山壁', category: 'wall' },
  { id: 'wall_town', name: '牆面 - 城鎮木屋牆', category: 'wall' },
  { id: 'wall_door', name: '牆面 - 木門', category: 'wall' },
  { id: 'floor_grass', name: '地板 - 草地', category: 'floor' },
  { id: 'floor_stone', name: '地板 - 石板', category: 'floor' },
  { id: 'floor_desert', name: '地板 - 沙漠', category: 'floor' },
  { id: 'floor_water', name: '地板 - 水域', category: 'floor' },
  { id: 'floor_lava', name: '地板 - 岩漿', category: 'floor' },
];

export const assetResolver = new AssetResolver();
