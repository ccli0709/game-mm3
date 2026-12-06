import * as THREE from 'three';
import type { CustomAssetMeta } from '../../core/index.ts';

type PixelDrawFn = (ctx: CanvasRenderingContext2D, size: number) => void;

/** 產生 32x32 程序化像素貼圖（作為內建預設素材，無須外部圖檔） */
function createPixelCanvas(draw: PixelDrawFn, size = 32): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    draw(ctx, size);
  }
  return canvas;
}

const BUILTIN_GENERATORS: Record<string, PixelDrawFn> = {
  floor_grass: (ctx, s) => {
    ctx.fillStyle = '#2d5a27';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3a7032';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect((i * 7) % s, (i * 11) % s, 2, 2);
    }
    ctx.fillStyle = '#23471e';
    for (let i = 0; i < 12; i++) {
      ctx.fillRect((i * 13 + 3) % s, (i * 5 + 7) % s, 2, 1);
    }
  },
  floor_stone: (ctx, s) => {
    ctx.fillStyle = '#4a4e54';
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = '#33363b';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, s - 1, s / 2 - 1);
    ctx.strokeRect(0.5, s / 2 + 0.5, s - 1, s / 2 - 1);
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s / 2);
    ctx.moveTo(s / 4, s / 2);
    ctx.lineTo(s / 4, s);
    ctx.stroke();
  },
  floor_water: (ctx, s) => {
    ctx.fillStyle = '#1d4f8a';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3b7dc4';
    ctx.fillRect(4, 8, 8, 2);
    ctx.fillRect(16, 20, 10, 2);
  },
  wall_stone: (ctx, s) => {
    ctx.fillStyle = '#636870';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#50555c';
    for (let y = 0; y < s; y += 8) {
      const offset = (y / 8) % 2 === 0 ? 0 : 8;
      ctx.fillRect(0, y, s, 1);
      for (let x = offset; x < s; x += 16) {
        ctx.fillRect(x, y, 1, 8);
      }
    }
  },
  wall_town: (ctx, s) => {
    ctx.fillStyle = '#b89f78';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#6e4726';
    ctx.fillRect(0, 0, s, 4);
    ctx.fillRect(0, s - 4, s, 4);
    ctx.fillRect(0, 0, 3, s);
    ctx.fillRect(s - 3, 0, 3, s);
    ctx.fillStyle = '#477299';
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = '#6e4726';
    ctx.fillRect(15, 10, 2, 12);
    ctx.fillRect(10, 15, 12, 2);
  },
  wall_door: (ctx, s) => {
    ctx.fillStyle = '#636870';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#6b3e1b';
    ctx.fillRect(6, 4, s - 12, s - 4);
    ctx.fillStyle = '#4a280e';
    ctx.fillRect(8, 6, s - 16, s - 6);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(s - 11, s / 2, 2, 2);
  },
  monster_goblin: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 頭與耳朵
    ctx.fillStyle = '#4f8f3b';
    ctx.fillRect(10, 6, 12, 10);
    ctx.fillRect(6, 8, 4, 3);
    ctx.fillRect(22, 8, 4, 3);
    // 紅眼
    ctx.fillStyle = '#ff3b30';
    ctx.fillRect(12, 10, 2, 2);
    ctx.fillRect(18, 10, 2, 2);
    // 身體與皮甲
    ctx.fillStyle = '#734b28';
    ctx.fillRect(10, 16, 12, 10);
    // 武器
    ctx.fillStyle = '#b0b8c4';
    ctx.fillRect(24, 12, 2, 12);
    // 腳
    ctx.fillStyle = '#4f8f3b';
    ctx.fillRect(11, 26, 4, 4);
    ctx.fillRect(17, 26, 4, 4);
  },
  monster_skeleton: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 骷髏頭
    ctx.fillStyle = '#e5e0d0';
    ctx.fillRect(11, 5, 10, 10);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(13, 8, 2, 2);
    ctx.fillRect(17, 8, 2, 2);
    ctx.fillRect(14, 12, 4, 2);
    // 肋骨與四肢
    ctx.fillStyle = '#d6d0be';
    ctx.fillRect(14, 15, 4, 10);
    ctx.fillRect(10, 16, 12, 2);
    ctx.fillRect(11, 19, 10, 2);
    ctx.fillRect(11, 25, 3, 5);
    ctx.fillRect(18, 25, 3, 5);
    // 鏽劍
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(6, 10, 2, 12);
  },
  npc_elder: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 長袍
    ctx.fillStyle = '#3b4f7a';
    ctx.fillRect(9, 14, 14, 15);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(15, 14, 2, 15);
    // 頭與白鬍鬚
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(11, 6, 10, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(10, 4, 12, 3); // 白髮
    ctx.fillRect(12, 12, 8, 6); // 長白鬍
    // 眼睛
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(13, 9, 2, 2);
    ctx.fillRect(17, 9, 2, 2);
    // 木杖
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(24, 8, 2, 21);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(23, 6, 4, 3);
  },
  building_blacksmith: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 鐵砧底座與砧面
    ctx.fillStyle = '#4a5568';
    ctx.fillRect(8, 20, 16, 6);
    ctx.fillRect(12, 16, 8, 4);
    ctx.fillStyle = '#718096';
    ctx.fillRect(6, 12, 20, 5);
    // 鐵鎚與火花
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(15, 4, 2, 8);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(11, 3, 10, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(8, 9, 2, 2);
    ctx.fillRect(22, 8, 2, 2);
  },
  building_temple: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 石柱祭壇
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(7, 24, 18, 4);
    ctx.fillRect(11, 14, 10, 10);
    // 金色聖徽
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(15, 4, 2, 12);
    ctx.fillRect(11, 8, 10, 2);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(14, 7, 4, 4);
  },
  building_training: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 木靶支架與盾牌
    ctx.fillStyle = '#78350f';
    ctx.fillRect(15, 6, 2, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(9, 10, 14, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(11, 12, 10, 8);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14, 14, 4, 4);
  },
  building_guild: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 魔法水晶柱
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(10, 16, 12, 12);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, 5, 8, 11);
    ctx.fillStyle = '#bae6fd';
    ctx.fillRect(14, 7, 4, 6);
  },
  building_trainer: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 書架與卷軸
    ctx.fillStyle = '#78350f';
    ctx.fillRect(7, 6, 18, 22);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(10, 9, 12, 6);
    ctx.fillRect(10, 18, 12, 6);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(10, 11, 8, 2);
    ctx.fillRect(10, 20, 10, 2);
  },
  building_tavern: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 酒館木牌與酒杯
    ctx.fillStyle = '#6b3e1b';
    ctx.fillRect(7, 6, 18, 20);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(11, 12, 9, 10);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(11, 10, 9, 3);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(20, 14, 3, 5);
  },
  portrait_knight: (ctx, s) => {
    ctx.fillStyle = '#253247';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#9aa5b4';
    ctx.fillRect(8, 6, 16, 20);
    ctx.fillStyle = '#1a1f29';
    ctx.fillRect(10, 13, 12, 3);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(14, 4, 4, 4);
  },
  portrait_archer: (ctx, s) => {
    ctx.fillStyle = '#1f3b28';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#2d6a3e';
    ctx.fillRect(7, 5, 18, 22);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(10, 10, 12, 11);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(12, 14, 2, 2);
    ctx.fillRect(18, 14, 2, 2);
  },
  portrait_cleric: (ctx, s) => {
    ctx.fillStyle = '#3b2e1e';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(8, 8, 16, 20);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(10, 9, 12, 10);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(15, 22, 2, 6);
    ctx.fillRect(13, 24, 6, 2);
  },
  portrait_sorcerer: (ctx, s) => {
    ctx.fillStyle = '#2b1b42';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(7, 10, 18, 18);
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(10, 3, 12, 8);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(11, 11, 10, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(13, 14, 2, 2);
    ctx.fillRect(17, 14, 2, 2);
  },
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
    const canvas = createPixelCanvas(draw);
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
      const canvas = createPixelCanvas(draw);
      texture = new THREE.CanvasTexture(canvas);
    }

    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(assetId, texture);
    return texture;
  }
}

export const assetResolver = new AssetResolver();
