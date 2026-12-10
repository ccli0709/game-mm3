import * as THREE from 'three';
import type { CustomAssetMeta } from '../../core/index.ts';

type PixelDrawFn = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

/** 產生程序化像素貼圖（一般素材 32×32，天空貼圖 128×80） */
function createPixelCanvas(
  draw: PixelDrawFn,
  width = 32,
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
  sky_sunny: (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2a5a9c');
    grad.addColorStop(0.55, '#64a6e8');
    grad.addColorStop(1, '#b8ddff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // 小正方形太陽
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(w - 18, 7, 5, 5);
    // 小朵白雲
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(14, 11, 10, 3);
    ctx.fillRect(16, 9, 6, 2);
    ctx.fillRect(52, 16, 12, 3);
    ctx.fillRect(55, 14, 6, 2);
    ctx.fillRect(88, 9, 9, 2);
  },
  sky_cloudy: (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4a5568');
    grad.addColorStop(0.6, '#6e7c8f');
    grad.addColorStop(1, '#98a4b5');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b4bfd0';
    ctx.fillRect(10, 9, 24, 5);
    ctx.fillRect(15, 6, 14, 3);
    ctx.fillRect(54, 15, 28, 5);
    ctx.fillRect(60, 12, 16, 3);
    ctx.fillStyle = '#8592a6';
    ctx.fillRect(32, 24, 30, 5);
    ctx.fillRect(92, 12, 22, 4);
  },
  sky_rainy: (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1f2937');
    grad.addColorStop(0.6, '#374151');
    grad.addColorStop(1, '#526073');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // 烏雲
    ctx.fillStyle = '#2b3442';
    ctx.fillRect(8, 6, 34, 7);
    ctx.fillRect(48, 9, 38, 7);
    ctx.fillRect(92, 7, 28, 6);
    // 斜雨絲
    ctx.fillStyle = 'rgba(186, 214, 247, 0.55)';
    for (let i = 0; i < 42; i++) {
      const rx = (i * 11 + 5) % w;
      const ry = (i * 13 + 16) % (h - 6);
      ctx.fillRect(rx, ry, 1, 4);
    }
  },
  floor_water: (ctx, s) => {
    ctx.fillStyle = '#1d4f8a';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3b7dc4';
    ctx.fillRect(4, 8, 8, 2);
    ctx.fillRect(16, 20, 10, 2);
  },
  floor_desert: (ctx, s) => {
    ctx.fillStyle = '#d6b46a';
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#c59d4e';
    ctx.fillRect(2, 6, 12, 2);
    ctx.fillRect(16, 15, 13, 2);
    ctx.fillRect(5, 24, 14, 2);
    ctx.fillStyle = '#e5ca87';
    ctx.fillRect(6, 5, 8, 1);
    ctx.fillRect(19, 14, 9, 1);
    ctx.fillRect(9, 23, 8, 1);
  },
  floor_lava: (ctx, s) => {
    ctx.fillStyle = '#7c1d13';
    ctx.fillRect(0, 0, s, s);
    // 熔岩裂紋與亮橘岩漿流
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(3, 4, 12, 5);
    ctx.fillRect(16, 12, 13, 6);
    ctx.fillRect(4, 21, 14, 6);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(5, 5, 8, 3);
    ctx.fillRect(18, 14, 9, 3);
    ctx.fillRect(7, 23, 8, 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(8, 6, 3, 1);
    ctx.fillRect(21, 15, 3, 1);
    ctx.fillRect(10, 24, 3, 1);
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
  wall_mountain: (ctx, s) => {
    ctx.fillStyle = '#5c4b3b';
    ctx.fillRect(0, 0, s, s);
    // 岩層與山脊陰影
    ctx.fillStyle = '#47392c';
    ctx.fillRect(0, s - 10, s, 10);
    ctx.fillRect(3, 8, 9, 14);
    ctx.fillRect(18, 6, 11, 16);
    ctx.fillStyle = '#786654';
    ctx.fillRect(5, 6, 6, 4);
    ctx.fillRect(20, 4, 7, 4);
    ctx.fillStyle = '#8b95a5';
    ctx.fillRect(6, 4, 4, 2);
    ctx.fillRect(21, 2, 5, 2);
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
  npc_villager_male: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 短髮、粗布衣、長褲
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(11, 5, 10, 3);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(11, 8, 10, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(13, 10, 2, 2);
    ctx.fillRect(17, 10, 2, 2);
    ctx.fillStyle = '#8d6e4c';
    ctx.fillRect(9, 15, 14, 9);
    ctx.fillStyle = '#475569';
    ctx.fillRect(10, 24, 5, 6);
    ctx.fillRect(17, 24, 5, 6);
  },
  npc_villager_female: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 長髮、洋裝長裙
    ctx.fillStyle = '#92400e';
    ctx.fillRect(9, 5, 14, 10);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(11, 8, 10, 7);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(13, 10, 2, 2);
    ctx.fillRect(17, 10, 2, 2);
    ctx.fillStyle = '#be4d6b';
    ctx.fillRect(9, 15, 14, 14);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(11, 19, 10, 2);
  },
  npc_villager_elder: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 白髮、駝背長袍與拐杖
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(10, 5, 12, 4);
    ctx.fillStyle = '#f2c6a0';
    ctx.fillRect(11, 9, 10, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(12, 13, 8, 5);
    ctx.fillStyle = '#57534e';
    ctx.fillRect(9, 16, 13, 13);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(23, 11, 2, 18);
  },
  npc_goblin_male: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 綠皮尖耳、背心與皮腰帶
    ctx.fillStyle = '#4f8f3b';
    ctx.fillRect(10, 6, 12, 9);
    ctx.fillRect(6, 8, 4, 3);
    ctx.fillRect(22, 8, 4, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(12, 10, 2, 2);
    ctx.fillRect(18, 10, 2, 2);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(10, 15, 12, 10);
    ctx.fillStyle = '#4f8f3b';
    ctx.fillRect(11, 25, 4, 5);
    ctx.fillRect(17, 25, 4, 5);
  },
  npc_goblin_female: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 綠皮尖耳、頭巾與布裙
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(10, 4, 12, 4);
    ctx.fillStyle = '#5da846';
    ctx.fillRect(10, 7, 12, 8);
    ctx.fillRect(6, 9, 4, 3);
    ctx.fillRect(22, 9, 4, 3);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(12, 10, 2, 2);
    ctx.fillRect(18, 10, 2, 2);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(9, 15, 14, 12);
  },
  npc_ghost_villager: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 半透明青白幽靈
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.fillRect(10, 6, 12, 18);
    ctx.fillRect(8, 14, 16, 12);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.fillRect(9, 25, 4, 4);
    ctx.fillRect(19, 25, 4, 4);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(12, 10, 2, 3);
    ctx.fillRect(18, 10, 2, 3);
  },
  npc_ghost_warrior: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 幽藍鎧甲戰士亡魂 + 靈氣長劍
    ctx.fillStyle = 'rgba(147, 197, 253, 0.82)';
    ctx.fillRect(10, 5, 12, 10);
    ctx.fillRect(8, 15, 16, 13);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(11, 9, 10, 3);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(13, 10, 2, 2);
    ctx.fillRect(17, 10, 2, 2);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.fillRect(25, 8, 2, 16);
    ctx.fillRect(23, 18, 6, 2);
  },
  building_bank: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 金庫與金幣袋
    ctx.fillStyle = '#475569';
    ctx.fillRect(7, 8, 18, 20);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(9, 10, 14, 16);
    ctx.fillStyle = '#d4af37';
    ctx.fillRect(13, 14, 6, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(15, 16, 2, 2);
  },
  building_inn: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 旅館床鋪與屋頂
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(6, 12, 20, 14);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(8, 14, 6, 4);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(14, 14, 10, 6);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(14, 5, 4, 4);
  },
  monster_ghost: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.8)';
    ctx.fillRect(9, 5, 14, 18);
    ctx.fillRect(7, 13, 18, 13);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(12, 10, 2, 3);
    ctx.fillRect(18, 10, 2, 3);
    ctx.fillStyle = 'rgba(103, 232, 249, 0.45)';
    ctx.fillRect(9, 25, 4, 4);
    ctx.fillRect(19, 25, 4, 4);
  },
  terrain_forest: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 左側小樹 + 中央高松樹（透明背景）
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(7, 22, 3, 8);
    ctx.fillRect(15, 20, 4, 10);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(4, 15, 9, 8);
    ctx.fillRect(9, 13, 16, 9);
    ctx.fillStyle = '#166534';
    ctx.fillRect(5, 11, 7, 5);
    ctx.fillRect(11, 8, 12, 7);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(13, 4, 8, 5);
    ctx.fillRect(15, 2, 4, 3);
  },
  terrain_mountain: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 雙峰山脈 + 雪頂
    ctx.fillStyle = '#475569';
    for (let row = 0; row < 18; row++) {
      const w = Math.min(26, 2 + Math.floor(row * 1.4));
      ctx.fillRect(Math.floor(16 - w / 2), 8 + row, w, 1);
    }
    ctx.fillStyle = '#64748b';
    for (let row = 0; row < 14; row++) {
      const w = Math.min(16, 2 + Math.floor(row * 1.1));
      ctx.fillRect(Math.floor(9 - w / 2), 14 + row, w, 1);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(15, 8, 2, 2);
    ctx.fillRect(14, 10, 4, 2);
    ctx.fillRect(13, 12, 6, 2);
    ctx.fillRect(8, 14, 2, 2);
    ctx.fillRect(7, 16, 4, 2);
  },
  terrain_teleporter: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 發光傳送陣光環與核心
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(6, 8, 20, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, 6, 16, 20);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, 10, 12, 12);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(12, 12, 8, 8);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(14, 14, 4, 4);
    ctx.fillRect(15, 4, 2, 2);
    ctx.fillRect(15, 26, 2, 2);
  },
  terrain_pit: (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    // 陷阱坑外框與尖刺深淵
    ctx.fillStyle = '#78716c';
    ctx.fillRect(4, 14, 24, 14);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(6, 16, 20, 10);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(8, 20, 2, 4);
    ctx.fillRect(13, 19, 2, 5);
    ctx.fillRect(18, 20, 2, 4);
    ctx.fillRect(22, 19, 2, 5);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(14, 6, 4, 6);
    ctx.fillRect(15, 13, 2, 2);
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
    const isSky = assetId.startsWith('sky_');
    const canvas = createPixelCanvas(draw, isSky ? 128 : 32, isSky ? 80 : 32);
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
      const isSky = assetId.startsWith('sky_');
      const canvas = createPixelCanvas(draw, isSky ? 128 : 32, isSky ? 80 : 32);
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

/** 內建 3D 圖示與貼圖清單（供後台 3D 圖示管理畫面顯示） */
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
  { id: 'sky_sunny', name: '天空 - 晴天', category: 'wall' },
  { id: 'sky_cloudy', name: '天空 - 陰天', category: 'wall' },
  { id: 'sky_rainy', name: '天空 - 雨天', category: 'wall' },
];

export const assetResolver = new AssetResolver();
