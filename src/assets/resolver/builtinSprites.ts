import {
  addPixelOutline,
  linePx,
  oval,
  px,
  roundPx,
  tri,
  type PixelDrawFn,
} from './pixelArtHelpers.ts';

/** 透明背景精靈包裝器：繪製完自動補上 1px 深色像素外框 */
function sprite(draw: PixelDrawFn, outlineColor = '#10141d'): PixelDrawFn {
  return (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h);
    addPixelOutline(ctx, w, h, outlineColor);
  };
}

/** 內建精靈圖（NPC、怪物、城鎮建築、地格 2D 圖示與角色頭像，皆為 64×64 像素風格） */
export const BUILTIN_SPRITE_GENERATORS: Record<string, PixelDrawFn> = {
  // === 怪物 ===
  monster_goblin: sprite((ctx) => {
    // 尖耳
    tri(ctx, 14, 21, 18, 15, 22, 23, '#3b7329');
    tri(ctx, 16, 20, 18, 17, 21, 21, '#5fa343');
    tri(ctx, 50, 21, 46, 15, 42, 23, '#3b7329');
    tri(ctx, 48, 20, 46, 17, 43, 21, '#5fa343');
    // 腿部與足部
    px(ctx, 24, 48, 6, 10, '#3e7a2b');
    px(ctx, 34, 48, 6, 10, '#3e7a2b');
    px(ctx, 22, 56, 9, 4, '#2d5c1e');
    px(ctx, 33, 56, 9, 4, '#2d5c1e');
    // 皮甲軀幹與腰帶
    roundPx(ctx, 21, 30, 22, 19, '#5e3c20');
    px(ctx, 23, 32, 18, 12, '#7c512c');
    px(ctx, 21, 42, 22, 4, '#362112');
    px(ctx, 29, 42, 6, 4, '#d4af37');
    px(ctx, 31, 43, 2, 2, '#5e3c20');
    // 護腕手臂
    px(ctx, 16, 31, 6, 14, '#4f8f3b');
    px(ctx, 16, 41, 6, 3, '#6b4222');
    px(ctx, 42, 31, 6, 14, '#4f8f3b');
    px(ctx, 42, 41, 6, 3, '#6b4222');
    // 彎刀
    linePx(ctx, 49, 40, 56, 16, '#94a3b8', 3);
    linePx(ctx, 50, 38, 56, 17, '#e2e8f0', 1);
    px(ctx, 45, 38, 8, 3, '#78350f');
    px(ctx, 47, 40, 4, 3, '#d4af37');
    // 頭部陰影與五官
    oval(ctx, 32, 20, 12, 11, '#3b7329');
    oval(ctx, 32, 19, 11, 9, '#569c3c');
    px(ctx, 25, 16, 6, 2, '#2d591e');
    px(ctx, 33, 16, 6, 2, '#2d591e');
    // 紅眼
    px(ctx, 26, 18, 4, 3, '#dc2626');
    px(ctx, 27, 18, 2, 2, '#fef08a');
    px(ctx, 34, 18, 4, 3, '#dc2626');
    px(ctx, 35, 18, 2, 2, '#fef08a');
    // 鼻子與獠牙
    px(ctx, 30, 21, 4, 3, '#3f7d2b');
    px(ctx, 27, 25, 10, 3, '#1e293b');
    px(ctx, 28, 25, 2, 3, '#f8fafc');
    px(ctx, 34, 25, 2, 3, '#f8fafc');
  }),

  monster_skeleton: sprite((ctx) => {
    // 鏽劍
    linePx(ctx, 13, 40, 8, 12, '#64748b', 3);
    linePx(ctx, 13, 39, 9, 13, '#cbd5e1', 1);
    px(ctx, 9, 38, 9, 3, '#78350f');
    // 破盾
    oval(ctx, 50, 38, 8, 10, '#475569');
    oval(ctx, 50, 38, 6, 8, '#64748b');
    px(ctx, 48, 36, 4, 4, '#d4af37');
    // 骨腿
    px(ctx, 25, 44, 4, 14, '#cfc9b8');
    px(ctx, 35, 44, 4, 14, '#cfc9b8');
    px(ctx, 23, 56, 7, 3, '#b8b09c');
    px(ctx, 34, 56, 7, 3, '#b8b09c');
    // 脊椎與骨盆
    px(ctx, 30, 25, 4, 18, '#dfd9c7');
    roundPx(ctx, 23, 40, 18, 6, '#cfc9b8');
    px(ctx, 27, 42, 4, 3, '#2d3138');
    px(ctx, 33, 42, 4, 3, '#2d3138');
    // 肋骨與肩骨
    for (const ry of [27, 31, 35]) {
      px(ctx, 21, ry, 22, 2, '#ece7d8');
      px(ctx, 23, ry + 1, 18, 1, '#b8b09c');
    }
    linePx(ctx, 21, 28, 13, 39, '#dfd9c7', 3);
    linePx(ctx, 43, 28, 49, 39, '#dfd9c7', 3);
    // 殘破披風領口
    tri(ctx, 22, 24, 32, 29, 42, 24, '#7f1d1d');
    // 骷髏頭
    oval(ctx, 32, 16, 10, 9, '#d6d0be');
    oval(ctx, 32, 14, 9, 7, '#f2ede0');
    px(ctx, 26, 21, 12, 5, '#dfd9c7');
    px(ctx, 25, 14, 5, 5, '#111827');
    px(ctx, 34, 14, 5, 5, '#111827');
    px(ctx, 27, 16, 2, 2, '#ef4444');
    px(ctx, 35, 16, 2, 2, '#ef4444');
    tri(ctx, 31, 20, 32, 17, 34, 20, '#1e293b');
    for (let tx = 27; tx <= 35; tx += 2) {
      px(ctx, tx, 23, 1, 3, '#1e293b');
    }
  }),

  monster_ghost: sprite((ctx) => {
    // 幽藍光環
    oval(ctx, 32, 30, 20, 22, 'rgba(56, 189, 248, 0.22)');
    // 破爛飄浮下擺
    oval(ctx, 32, 28, 14, 16, 'rgba(186, 230, 253, 0.85)');
    tri(ctx, 18, 30, 14, 56, 26, 48, 'rgba(125, 211, 252, 0.72)');
    tri(ctx, 26, 36, 32, 60, 38, 36, 'rgba(186, 230, 253, 0.82)');
    tri(ctx, 38, 32, 50, 56, 46, 30, 'rgba(125, 211, 252, 0.72)');
    // 內層高亮靈核
    oval(ctx, 32, 25, 10, 11, 'rgba(224, 242, 254, 0.92)');
    // 雙臂幽爪
    linePx(ctx, 19, 30, 11, 22, 'rgba(186, 230, 253, 0.85)', 4);
    linePx(ctx, 45, 30, 53, 22, 'rgba(186, 230, 253, 0.85)', 4);
    // 空洞發光眼與大口
    oval(ctx, 27, 22, 3, 4, '#082f49');
    oval(ctx, 37, 22, 3, 4, '#082f49');
    px(ctx, 26, 21, 2, 2, '#67e8f9');
    px(ctx, 36, 21, 2, 2, '#67e8f9');
    oval(ctx, 32, 30, 4, 3, '#0c4a6e');
    // 飄浮鬼火
    px(ctx, 14, 14, 3, 3, '#7dd3fc');
    px(ctx, 48, 12, 3, 3, '#bae6fd');
  }, '#0c4a6e'),

  // === NPC ===
  npc_elder: sprite((ctx) => {
    // 藍金長袍
    tri(ctx, 18, 60, 32, 24, 46, 60, '#2a3c63');
    px(ctx, 20, 30, 24, 28, '#3b5280');
    px(ctx, 29, 28, 6, 30, '#d4af37');
    px(ctx, 31, 28, 2, 30, '#fef08a');
    px(ctx, 18, 56, 28, 4, '#1e2c4a');
    px(ctx, 18, 55, 28, 2, '#d4af37');
    // 肩披與雙袖
    roundPx(ctx, 18, 28, 28, 8, '#1e3a5f');
    px(ctx, 14, 32, 8, 14, '#3b5280');
    px(ctx, 42, 32, 8, 14, '#3b5280');
    px(ctx, 15, 45, 5, 4, '#f2c6a0');
    px(ctx, 44, 43, 5, 4, '#f2c6a0');
    // 法杖與藍寶石
    linePx(ctx, 50, 58, 50, 14, '#6b3e1b', 3);
    linePx(ctx, 51, 58, 51, 14, '#925d30', 1);
    oval(ctx, 50, 11, 5, 5, '#0284c7');
    oval(ctx, 50, 11, 3, 3, '#7dd3fc');
    px(ctx, 49, 9, 2, 2, '#f0f9ff');
    // 頭部、白髮與長白鬍
    oval(ctx, 32, 18, 9, 9, '#f2c6a0');
    oval(ctx, 32, 12, 11, 5, '#e2e8f0');
    px(ctx, 22, 14, 4, 10, '#cbd5e1');
    px(ctx, 38, 14, 4, 10, '#cbd5e1');
    tri(ctx, 23, 22, 32, 40, 41, 22, '#e2e8f0');
    tri(ctx, 26, 22, 32, 36, 38, 22, '#f8fafc');
    // 眉毛與眼神
    px(ctx, 26, 16, 4, 2, '#94a3b8');
    px(ctx, 34, 16, 4, 2, '#94a3b8');
    px(ctx, 27, 18, 2, 2, '#1e293b');
    px(ctx, 35, 18, 2, 2, '#1e293b');
  }),

  npc_villager_male: sprite((ctx) => {
    // 褲子與靴子
    px(ctx, 24, 44, 7, 12, '#334155');
    px(ctx, 33, 44, 7, 12, '#334155');
    px(ctx, 22, 54, 10, 6, '#4a2e16');
    px(ctx, 32, 54, 10, 6, '#4a2e16');
    // 粗布衣與皮帶
    roundPx(ctx, 20, 27, 24, 19, '#7a5a38');
    px(ctx, 22, 29, 20, 13, '#96724b');
    px(ctx, 20, 40, 24, 4, '#3d2511');
    px(ctx, 30, 40, 4, 4, '#eab308');
    linePx(ctx, 32, 27, 32, 34, '#3d2511', 2);
    // 手臂
    px(ctx, 15, 29, 6, 12, '#96724b');
    px(ctx, 15, 40, 6, 4, '#f2c6a0');
    px(ctx, 43, 29, 6, 12, '#96724b');
    px(ctx, 43, 40, 6, 4, '#f2c6a0');
    // 頭部與短髮
    oval(ctx, 32, 18, 9, 9, '#f2c6a0');
    oval(ctx, 32, 12, 10, 5, '#4a2e16');
    px(ctx, 23, 12, 4, 6, '#5c3a21');
    px(ctx, 37, 12, 4, 6, '#5c3a21');
    px(ctx, 28, 17, 2, 3, '#1e293b');
    px(ctx, 35, 17, 2, 3, '#1e293b');
    px(ctx, 30, 22, 5, 1, '#9a5d42');
  }),

  npc_villager_female: sprite((ctx) => {
    // 長髮背面
    roundPx(ctx, 20, 10, 24, 24, '#78350f');
    // 洋裝長裙與圍裙
    tri(ctx, 16, 58, 32, 24, 48, 58, '#9f1239');
    tri(ctx, 19, 58, 32, 28, 45, 58, '#be4d6b');
    px(ctx, 26, 38, 12, 20, '#f1f5f9');
    px(ctx, 24, 36, 16, 3, '#f59e0b');
    px(ctx, 30, 30, 4, 4, '#fde047');
    // 手臂
    px(ctx, 16, 29, 5, 12, '#be4d6b');
    px(ctx, 16, 40, 5, 4, '#f2c6a0');
    px(ctx, 43, 29, 5, 12, '#be4d6b');
    px(ctx, 43, 40, 5, 4, '#f2c6a0');
    // 臉與髮帶
    oval(ctx, 32, 18, 8, 9, '#f2c6a0');
    px(ctx, 24, 10, 16, 3, '#d97706');
    px(ctx, 26, 12, 4, 3, '#92400e');
    px(ctx, 34, 12, 4, 3, '#92400e');
    px(ctx, 28, 17, 2, 3, '#1e293b');
    px(ctx, 35, 17, 2, 3, '#1e293b');
    px(ctx, 27, 20, 2, 1, '#f472b6');
    px(ctx, 36, 20, 2, 1, '#f472b6');
    px(ctx, 31, 22, 3, 1, '#be123c');
  }),

  npc_villager_elder: sprite((ctx) => {
    // 暖灰長袍
    tri(ctx, 18, 59, 32, 26, 46, 59, '#44403c');
    px(ctx, 21, 30, 22, 27, '#57534e');
    roundPx(ctx, 19, 26, 26, 10, '#78716c');
    // 拐杖
    linePx(ctx, 48, 58, 48, 28, '#6b3e1b', 3);
    px(ctx, 44, 28, 7, 3, '#8b5a2b');
    // 銀髮與短鬍
    oval(ctx, 32, 19, 9, 8, '#f2c6a0');
    oval(ctx, 32, 13, 10, 4, '#cbd5e1');
    tri(ctx, 25, 22, 32, 32, 39, 22, '#e2e8f0');
    px(ctx, 28, 18, 2, 2, '#1e293b');
    px(ctx, 35, 18, 2, 2, '#1e293b');
  }),

  npc_goblin_male: sprite((ctx) => {
    tri(ctx, 14, 21, 19, 16, 22, 23, '#3b7329');
    tri(ctx, 50, 21, 45, 16, 42, 23, '#3b7329');
    px(ctx, 24, 47, 6, 11, '#4f8f3b');
    px(ctx, 34, 47, 6, 11, '#4f8f3b');
    px(ctx, 22, 55, 9, 4, '#3d2511');
    px(ctx, 33, 55, 9, 4, '#3d2511');
    roundPx(ctx, 21, 29, 22, 19, '#78350f');
    px(ctx, 23, 31, 18, 13, '#92400e');
    // 斜背皮包
    linePx(ctx, 22, 30, 40, 46, '#3d2511', 3);
    roundPx(ctx, 36, 40, 8, 8, '#b45309');
    px(ctx, 39, 42, 2, 2, '#facc15');
    // 臉
    oval(ctx, 32, 19, 11, 10, '#4f8f3b');
    oval(ctx, 32, 18, 10, 8, '#65a34e');
    px(ctx, 26, 17, 3, 3, '#facc15');
    px(ctx, 35, 17, 3, 3, '#facc15');
    px(ctx, 27, 18, 1, 2, '#1e293b');
    px(ctx, 36, 18, 1, 2, '#1e293b');
    px(ctx, 29, 23, 6, 2, '#2d591e');
  }),

  npc_goblin_female: sprite((ctx) => {
    tri(ctx, 14, 22, 19, 17, 22, 24, '#438230');
    tri(ctx, 50, 22, 45, 17, 42, 24, '#438230');
    tri(ctx, 18, 56, 32, 26, 46, 56, '#854d0e');
    tri(ctx, 21, 56, 32, 30, 43, 56, '#a16207');
    px(ctx, 27, 40, 10, 16, '#fde68a');
    px(ctx, 27, 29, 10, 3, '#f59e0b');
    // 頭部與紅頭巾
    oval(ctx, 32, 19, 10, 9, '#5da846');
    oval(ctx, 32, 12, 12, 5, '#991b1b');
    px(ctx, 21, 12, 22, 3, '#dc2626');
    px(ctx, 26, 18, 3, 3, '#facc15');
    px(ctx, 35, 18, 3, 3, '#facc15');
    px(ctx, 27, 19, 1, 2, '#1e293b');
    px(ctx, 36, 19, 1, 2, '#1e293b');
  }),

  npc_ghost_villager: sprite((ctx) => {
    oval(ctx, 32, 30, 18, 22, 'rgba(125, 211, 252, 0.25)');
    oval(ctx, 32, 18, 9, 9, 'rgba(224, 242, 254, 0.85)');
    tri(ctx, 18, 58, 32, 25, 46, 58, 'rgba(186, 230, 253, 0.78)');
    px(ctx, 27, 16, 3, 4, '#0284c7');
    px(ctx, 35, 16, 3, 4, '#0284c7');
    px(ctx, 28, 17, 1, 2, '#e0f2fe');
    px(ctx, 36, 17, 1, 2, '#e0f2fe');
  }, '#0369a1'),

  npc_ghost_warrior: sprite((ctx) => {
    // 靈氣長劍
    linePx(ctx, 50, 44, 54, 12, 'rgba(186, 230, 253, 0.92)', 3);
    px(ctx, 45, 36, 12, 3, '#38bdf8');
    // 幽藍鎧甲
    roundPx(ctx, 20, 26, 24, 24, 'rgba(147, 197, 253, 0.85)');
    tri(ctx, 18, 59, 32, 42, 46, 59, 'rgba(96, 165, 250, 0.65)');
    oval(ctx, 19, 30, 6, 5, 'rgba(191, 219, 254, 0.85)');
    oval(ctx, 45, 30, 6, 5, 'rgba(191, 219, 254, 0.85)');
    // 頭盔與發光眼
    roundPx(ctx, 22, 10, 20, 16, 'rgba(191, 219, 254, 0.9)');
    px(ctx, 24, 17, 16, 5, '#1e3a8a');
    px(ctx, 26, 18, 4, 3, '#38bdf8');
    px(ctx, 34, 18, 4, 3, '#38bdf8');
    tri(ctx, 28, 4, 32, 10, 36, 4, 'rgba(125, 211, 252, 0.8)');
  }, '#1e3a8a'),

  // === 城鎮建築 ===
  building_blacksmith: sprite((ctx) => {
    // 熔爐火光
    oval(ctx, 32, 34, 18, 12, 'rgba(249, 115, 22, 0.25)');
    // 鐵砧木樁底座
    px(ctx, 22, 44, 20, 14, '#5c3a21');
    px(ctx, 24, 46, 4, 10, '#7c4e2d');
    // 鐵砧主體
    px(ctx, 16, 36, 32, 8, '#475569');
    tri(ctx, 6, 28, 16, 28, 16, 36, '#64748b');
    px(ctx, 16, 26, 34, 10, '#64748b');
    px(ctx, 16, 26, 34, 3, '#cbd5e1');
    px(ctx, 18, 35, 30, 2, '#1e293b');
    // 鍛造鎚
    linePx(ctx, 26, 22, 40, 8, '#78350f', 4);
    roundPx(ctx, 20, 10, 14, 9, '#94a3b8');
    px(ctx, 22, 11, 10, 2, '#f8fafc');
    // 火花
    px(ctx, 12, 20, 3, 3, '#fde047');
    px(ctx, 48, 18, 3, 3, '#f97316');
    px(ctx, 52, 24, 2, 2, '#fef08a');
    px(ctx, 10, 26, 2, 2, '#fb923c');
  }),

  building_temple: sprite((ctx) => {
    // 階梯基座
    px(ctx, 8, 52, 48, 6, '#94a3b8');
    px(ctx, 12, 46, 40, 6, '#cbd5e1');
    // 大理石柱與內殿
    px(ctx, 16, 24, 32, 22, '#334155');
    for (const cx of [14, 24, 36, 46]) {
      px(ctx, cx, 24, 4, 22, '#e2e8f0');
      px(ctx, cx, 24, 1, 22, '#f8fafc');
      px(ctx, cx + 3, 24, 1, 22, '#94a3b8');
    }
    // 三角山牆屋頂
    tri(ctx, 8, 24, 32, 8, 56, 24, '#e2e8f0');
    tri(ctx, 14, 22, 32, 12, 50, 22, '#cbd5e1');
    // 金色聖徽與暖光
    oval(ctx, 32, 35, 10, 10, 'rgba(250, 204, 21, 0.25)');
    px(ctx, 30, 26, 4, 18, '#d4af37');
    px(ctx, 23, 32, 18, 4, '#d4af37');
    px(ctx, 31, 28, 2, 14, '#fef08a');
    px(ctx, 25, 33, 14, 2, '#fef08a');
  }),

  building_training: sprite((ctx) => {
    // 交叉木劍
    linePx(ctx, 14, 52, 50, 14, '#b45309', 3);
    linePx(ctx, 50, 52, 14, 14, '#d97706', 3);
    // 木樁底座
    px(ctx, 29, 10, 6, 46, '#78350f');
    px(ctx, 18, 54, 28, 5, '#5c3a21');
    // 圓靶盾牌
    oval(ctx, 32, 30, 17, 17, '#64748b');
    oval(ctx, 32, 30, 14, 14, '#f8fafc');
    oval(ctx, 32, 30, 10, 10, '#dc2626');
    oval(ctx, 32, 30, 6, 6, '#f8fafc');
    oval(ctx, 32, 30, 3, 3, '#facc15');
  }),

  building_guild: sprite((ctx) => {
    // 魔法光暈
    oval(ctx, 32, 24, 20, 20, 'rgba(56, 189, 248, 0.22)');
    // 石座高塔
    px(ctx, 18, 46, 28, 12, '#3b0764');
    px(ctx, 20, 38, 24, 10, '#4c1d95');
    px(ctx, 16, 54, 32, 4, '#d4af37');
    // 浮空菱形水晶
    tri(ctx, 32, 6, 18, 24, 32, 40, '#0284c7');
    tri(ctx, 32, 6, 46, 24, 32, 40, '#38bdf8');
    tri(ctx, 32, 10, 24, 24, 32, 36, '#bae6fd');
    px(ctx, 30, 14, 3, 10, '#f0f9ff');
    // 星芒
    px(ctx, 14, 14, 3, 3, '#fde047');
    px(ctx, 48, 18, 3, 3, '#7dd3fc');
    px(ctx, 46, 36, 2, 2, '#fde047');
  }),

  building_trainer: sprite((ctx) => {
    // 橡木書櫃
    roundPx(ctx, 10, 8, 44, 50, '#5c3a21');
    px(ctx, 14, 12, 36, 14, '#2d1b0e');
    px(ctx, 14, 30, 36, 14, '#2d1b0e');
    // 彩色書脊
    const colors = ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#be123c'];
    for (let i = 0; i < 6; i++) {
      px(ctx, 16 + i * 5, 14, 4, 12, colors[i]);
      px(ctx, 17 + i * 5, 16, 2, 1, '#fde047');
      px(ctx, 16 + i * 5, 32, 4, 12, colors[(i + 3) % 6]);
      px(ctx, 17 + i * 5, 35, 2, 1, '#f8fafc');
    }
    // 展開羊皮卷軸
    roundPx(ctx, 18, 42, 28, 14, '#fef3c7');
    px(ctx, 16, 41, 4, 16, '#b45309');
    px(ctx, 44, 41, 4, 16, '#b45309');
    px(ctx, 22, 46, 18, 2, '#78350f');
    px(ctx, 22, 50, 14, 2, '#78350f');
    oval(ctx, 41, 51, 3, 3, '#dc2626');
  }),

  building_tavern: sprite((ctx) => {
    // 鐵掛架
    px(ctx, 8, 8, 48, 4, '#334155');
    px(ctx, 20, 12, 3, 6, '#334155');
    px(ctx, 41, 12, 3, 6, '#334155');
    // 雕花木牌
    roundPx(ctx, 10, 16, 44, 38, '#5c3a21');
    roundPx(ctx, 13, 19, 38, 32, '#784824');
    // 大啤酒杯與泡沫
    roundPx(ctx, 22, 26, 18, 20, '#d97706');
    px(ctx, 24, 28, 14, 16, '#f59e0b');
    px(ctx, 26, 30, 3, 12, '#fde047');
    px(ctx, 40, 30, 6, 12, '#d97706');
    px(ctx, 40, 33, 3, 6, '#784824');
    oval(ctx, 31, 25, 11, 5, '#fef9c3');
    oval(ctx, 26, 24, 5, 4, '#ffffff');
    oval(ctx, 35, 24, 6, 4, '#ffffff');
  }),

  building_bank: sprite((ctx) => {
    // 金庫外框
    roundPx(ctx, 10, 10, 44, 46, '#334155');
    roundPx(ctx, 14, 14, 36, 38, '#64748b');
    roundPx(ctx, 18, 18, 28, 30, '#475569');
    // 黃銅轉盤門鎖
    oval(ctx, 32, 33, 10, 10, '#b4831d');
    oval(ctx, 32, 33, 7, 7, '#facc15');
    oval(ctx, 32, 33, 4, 4, '#475569');
    px(ctx, 31, 23, 2, 20, '#fef08a');
    px(ctx, 22, 32, 20, 2, '#fef08a');
    // 底部金幣堆與藍寶石
    oval(ctx, 22, 52, 8, 5, '#eab308');
    oval(ctx, 22, 51, 6, 3, '#fef08a');
    tri(ctx, 42, 46, 36, 52, 42, 57, '#0284c7');
    tri(ctx, 42, 46, 48, 52, 42, 57, '#38bdf8');
  }),

  building_inn: sprite((ctx) => {
    // 小屋斜頂
    tri(ctx, 6, 30, 32, 8, 58, 30, '#7c2d12');
    tri(ctx, 10, 30, 32, 12, 54, 30, '#9a3412');
    // 屋身與暖窗
    px(ctx, 12, 30, 40, 26, '#d6c3a5');
    px(ctx, 12, 30, 40, 3, '#5c3a21');
    // 床鋪符號
    px(ctx, 16, 40, 32, 14, '#78350f');
    px(ctx, 18, 42, 10, 6, '#fef3c7');
    px(ctx, 28, 42, 18, 8, '#dc2626');
    px(ctx, 30, 43, 14, 3, '#ef4444');
    // 暖色燈籠
    px(ctx, 30, 18, 4, 6, '#facc15');
    px(ctx, 31, 19, 2, 4, '#fef9c3');
  }),

  // === 地格 2D 圖示 ===
  terrain_forest: sprite((ctx) => {
    // 地面陰影
    oval(ctx, 32, 55, 22, 6, 'rgba(15, 23, 42, 0.35)');
    // 三棵樹幹
    px(ctx, 16, 40, 5, 16, '#4a2e16');
    px(ctx, 43, 42, 5, 14, '#4a2e16');
    px(ctx, 29, 38, 6, 19, '#5c3a21');
    px(ctx, 31, 38, 2, 18, '#7c4e2d');
    // 左側松樹
    tri(ctx, 6, 44, 18, 22, 30, 44, '#14532d');
    tri(ctx, 9, 34, 18, 16, 27, 34, '#166534');
    // 右側松樹
    tri(ctx, 34, 46, 45, 24, 58, 46, '#14532d');
    tri(ctx, 37, 36, 45, 18, 54, 36, '#15803d');
    // 中央主松樹（多層受光）
    tri(ctx, 16, 44, 32, 20, 48, 44, '#14532d');
    tri(ctx, 19, 34, 32, 12, 45, 34, '#166534');
    tri(ctx, 22, 24, 32, 6, 42, 24, '#22c55e');
    tri(ctx, 25, 18, 32, 6, 36, 18, '#4ade80');
  }),

  terrain_mountain: sprite((ctx) => {
    // 左側副峰
    tri(ctx, 4, 54, 20, 22, 36, 54, '#64748b');
    tri(ctx, 20, 22, 36, 54, 22, 54, '#475569');
    tri(ctx, 20, 22, 13, 35, 22, 33, '#e2e8f0');
    tri(ctx, 20, 22, 22, 33, 27, 35, '#94a3b8');
    // 右側主峰
    tri(ctx, 16, 56, 38, 10, 60, 56, '#64748b');
    tri(ctx, 38, 10, 60, 56, 40, 56, '#334155');
    // 主峰雪頂與受光稜線
    tri(ctx, 38, 10, 29, 28, 40, 24, '#f8fafc');
    tri(ctx, 38, 10, 40, 24, 48, 28, '#cbd5e1');
    linePx(ctx, 38, 10, 24, 54, '#94a3b8', 1);
  }),

  terrain_teleporter: sprite((ctx) => {
    // 外圍石環符文
    oval(ctx, 32, 32, 24, 24, '#334155');
    oval(ctx, 32, 32, 21, 21, '#7c3aed');
    oval(ctx, 32, 32, 17, 17, '#38bdf8');
    oval(ctx, 32, 32, 13, 13, '#0f172a');
    // 旋渦核心
    oval(ctx, 32, 32, 9, 9, '#a855f7');
    oval(ctx, 32, 32, 5, 5, '#7dd3fc');
    oval(ctx, 32, 32, 2, 2, '#f0f9ff');
    // 四方能量星芒
    px(ctx, 31, 4, 2, 6, '#e0f2fe');
    px(ctx, 31, 54, 2, 6, '#e0f2fe');
    px(ctx, 4, 31, 6, 2, '#e0f2fe');
    px(ctx, 54, 31, 6, 2, '#e0f2fe');
  }),

  terrain_pit: sprite((ctx) => {
    // 警示菱形
    tri(ctx, 32, 6, 24, 16, 40, 16, '#f59e0b');
    px(ctx, 31, 10, 2, 3, '#1e293b');
    px(ctx, 31, 14, 2, 1, '#1e293b');
    // 裂開石框
    oval(ctx, 32, 40, 26, 16, '#78716c');
    oval(ctx, 32, 40, 22, 12, '#0c0a09');
    // 深淵尖刺
    for (const sx of [16, 24, 32, 40, 48]) {
      tri(ctx, sx - 3, 49, sx, 34, sx + 3, 49, '#94a3b8');
      tri(ctx, sx - 1, 39, sx, 34, sx + 1, 39, '#dc2626');
    }
  }),

  // === 角色頭像 ===
  portrait_knight: (ctx, s) => {
    const grad = ctx.createRadialGradient(32, 26, 6, 32, 32, 46);
    grad.addColorStop(0, '#3b5275');
    grad.addColorStop(1, '#141c2b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    // 紅羽冠
    oval(ctx, 32, 8, 8, 6, '#991b1b');
    oval(ctx, 30, 7, 5, 4, '#dc2626');
    // 肩鎧與紅色戰袍
    oval(ctx, 32, 58, 28, 16, '#475569');
    oval(ctx, 16, 52, 12, 9, '#94a3b8');
    oval(ctx, 48, 52, 12, 9, '#94a3b8');
    px(ctx, 24, 46, 16, 18, '#991b1b');
    px(ctx, 30, 46, 4, 18, '#d4af37');
    // 鋼盔主體
    roundPx(ctx, 18, 14, 28, 30, '#64748b');
    roundPx(ctx, 20, 16, 24, 26, '#94a3b8');
    px(ctx, 22, 17, 6, 20, '#cbd5e1');
    // 十字金飾與面甲縫
    px(ctx, 30, 12, 4, 32, '#d4af37');
    px(ctx, 20, 26, 24, 6, '#0f172a');
    px(ctx, 25, 28, 3, 2, '#facc15');
    px(ctx, 36, 28, 3, 2, '#facc15');
    // 透氣孔
    for (const vx of [24, 27, 36, 39]) {
      px(ctx, vx, 36, 1, 3, '#1e293b');
    }
  },

  portrait_archer: (ctx, s) => {
    const grad = ctx.createRadialGradient(32, 26, 6, 32, 32, 46);
    grad.addColorStop(0, '#2d5c3a');
    grad.addColorStop(1, '#0f2416');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    // 箭袋皮帶
    oval(ctx, 32, 58, 28, 16, '#14532d');
    linePx(ctx, 18, 44, 46, 64, '#78350f', 4);
    px(ctx, 29, 46, 6, 6, '#d4af37');
    // 遊俠兜帽
    oval(ctx, 32, 28, 20, 22, '#166534');
    oval(ctx, 32, 24, 17, 17, '#15803d');
    // 紅羽毛
    linePx(ctx, 44, 12, 52, 22, '#dc2626', 3);
    // 臉部與頭髮
    oval(ctx, 32, 30, 12, 13, '#f2c6a0');
    px(ctx, 20, 18, 24, 8, '#78350f');
    px(ctx, 24, 28, 4, 3, '#1e293b');
    px(ctx, 36, 28, 4, 3, '#1e293b');
    px(ctx, 25, 29, 2, 1, '#f8fafc');
    px(ctx, 37, 29, 2, 1, '#f8fafc');
    px(ctx, 30, 36, 5, 2, '#9a5d42');
  },

  portrait_cleric: (ctx, s) => {
    const grad = ctx.createRadialGradient(32, 26, 6, 32, 32, 46);
    grad.addColorStop(0, '#6e5225');
    grad.addColorStop(1, '#21180b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    // 聖光光環
    oval(ctx, 32, 28, 21, 21, 'rgba(253, 224, 71, 0.25)');
    // 白金祭袍
    oval(ctx, 32, 58, 28, 16, '#cbd5e1');
    px(ctx, 22, 44, 20, 20, '#f8fafc');
    px(ctx, 30, 46, 4, 16, '#d4af37');
    px(ctx, 24, 52, 16, 4, '#d4af37');
    // 頭部與頭巾
    oval(ctx, 32, 28, 16, 17, '#e2e8f0');
    oval(ctx, 32, 28, 11, 12, '#f2c6a0');
    px(ctx, 22, 15, 20, 5, '#d4af37');
    px(ctx, 26, 26, 3, 3, '#1e293b');
    px(ctx, 35, 26, 3, 3, '#1e293b');
    px(ctx, 30, 34, 5, 1, '#9a5d42');
  },

  portrait_sorcerer: (ctx, s) => {
    const grad = ctx.createRadialGradient(32, 28, 6, 32, 32, 46);
    grad.addColorStop(0, '#4c1d95');
    grad.addColorStop(1, '#140924');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    // 奧術法袍
    oval(ctx, 32, 58, 28, 16, '#3b0764');
    px(ctx, 22, 46, 20, 18, '#581c87');
    px(ctx, 29, 46, 6, 18, '#d4af37');
    // 臉部與發光雙眼
    oval(ctx, 32, 34, 11, 11, '#f2c6a0');
    px(ctx, 26, 32, 4, 3, '#0ea5e9');
    px(ctx, 34, 32, 4, 3, '#0ea5e9');
    px(ctx, 27, 33, 2, 1, '#e0f2fe');
    px(ctx, 35, 33, 2, 1, '#e0f2fe');
    // 尖頂巫師帽與金帶
    oval(ctx, 32, 24, 24, 5, '#4c1d95');
    tri(ctx, 16, 24, 34, 2, 48, 24, '#6d28d9');
    px(ctx, 20, 20, 24, 4, '#d4af37');
    px(ctx, 28, 12, 3, 3, '#fde047');
    px(ctx, 36, 16, 2, 2, '#fde047');
    // 浮空星芒
    px(ctx, 12, 14, 3, 3, '#38bdf8');
    px(ctx, 50, 38, 3, 3, '#7dd3fc');
  },
};
