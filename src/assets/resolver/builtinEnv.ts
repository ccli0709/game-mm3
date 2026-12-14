import { hash2, linePx, oval, px, tri, type PixelDrawFn } from './pixelArtHelpers.ts';

/** 內建環境貼圖（64×64 地板／牆面）與天空貼圖（256×160） */
export const BUILTIN_ENV_GENERATORS: Record<string, PixelDrawFn> = {
  floor_grass: (ctx, s) => {
    const tones = ['#234a1e', '#2d5c25', '#376f2d', '#448335', '#55993e'];
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x, y, 11);
        const clump = hash2(Math.floor(x / 4), Math.floor(y / 4), 29);
        const idx = Math.min(4, Math.floor((n * 0.45 + clump * 0.55) * 5));
        px(ctx, x, y, 1, 1, tones[idx]);
      }
    }
    // 草叢葉片
    for (let i = 0; i < 48; i++) {
      const bx = Math.floor(hash2(i, 1, 7) * s);
      const by = Math.floor(hash2(i, 2, 7) * s);
      px(ctx, bx, by, 1, 3, '#1e3e19');
      px(ctx, bx + 1, by - 1, 1, 3, '#4f8f3b');
      px(ctx, bx + 2, by, 1, 2, '#73b34f');
    }
    // 細小碎石與野花
    for (let i = 0; i < 8; i++) {
      const fx = Math.floor(hash2(i, 5, 43) * (s - 2));
      const fy = Math.floor(hash2(i, 6, 43) * (s - 2));
      px(ctx, fx, fy, 2, 2, i % 2 === 0 ? '#fde047' : '#f8fafc');
      px(ctx, fx, fy + 2, 1, 1, '#3b7329');
    }
  },

  floor_stone: (ctx, s) => {
    px(ctx, 0, 0, s, s, '#272b33');
    const rowH = 16;
    const rows = Math.floor(s / rowH);
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 0 ? 0 : 16;
      const cols = [-offset, -offset + 32, -offset + 64];
      for (const cx of cols) {
        const bx = Math.max(0, cx + 1);
        const bw = Math.min(s, cx + 31) - bx;
        if (bw <= 0) continue;
        const bh = rowH - 2;
        const shade = 68 + Math.floor(hash2(cx, r, 17) * 20);
        const base = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
        const hi = `rgb(${shade + 22}, ${shade + 26}, ${shade + 32})`;
        const lo = `rgb(${shade - 18}, ${shade - 16}, ${shade - 12})`;
        px(ctx, bx, y + 1, bw, bh, base);
        // 倒角高光與陰影
        px(ctx, bx, y + 1, bw, 1, hi);
        px(ctx, bx, y + 1, 1, bh, hi);
        px(ctx, bx, y + bh, bw, 1, lo);
        px(ctx, bx + bw - 1, y + 1, 1, bh, lo);
        // 石紋雜訊與細裂縫
        for (let py = y + 2; py < y + bh; py++) {
          for (let px0 = bx + 1; px0 < bx + bw - 1; px0++) {
            const n = hash2(px0, py, 33);
            if (n > 0.92) px(ctx, px0, py, 1, 1, hi);
            else if (n < 0.08) px(ctx, px0, py, 1, 1, lo);
          }
        }
        if (hash2(cx, r, 55) > 0.55) {
          linePx(ctx, bx + 5, y + 3, bx + 11, y + 9, '#2b3038');
          linePx(ctx, bx + 11, y + 9, bx + 15, y + 11, '#2b3038');
        }
      }
    }
    // 角落青苔
    for (let i = 0; i < 6; i++) {
      const mx = Math.floor(hash2(i, 3, 91) * s);
      const my = Math.floor(hash2(i, 4, 91) * rows) * rowH;
      px(ctx, mx, my, 3, 2, '#3d5a35');
      px(ctx, mx + 1, my - 1, 2, 1, '#4f7344');
    }
  },

  floor_water: (ctx, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const wave = Math.sin((x + y * 0.4) * 0.25) * 0.5 + 0.5;
        const n = hash2(x, y, 21) * 0.2;
        const v = wave * 0.8 + n;
        const color =
          v > 0.82
            ? '#2e72b8'
            : v > 0.6
              ? '#2461a3'
              : v > 0.35
                ? '#1b4e87'
                : '#143c6b';
        px(ctx, x, y, 1, 1, color);
      }
    }
    // 波紋亮線與焦散反光
    for (let i = 0; i < 14; i++) {
      const wx = Math.floor(hash2(i, 1, 61) * (s - 10));
      const wy = Math.floor(hash2(i, 2, 61) * (s - 4));
      px(ctx, wx, wy, 8, 1, '#4a98de');
      px(ctx, wx + 2, wy - 1, 5, 1, '#7fc2f5');
      px(ctx, wx + 4, wy - 1, 2, 1, '#bae6fd');
      px(ctx, wx + 1, wy + 1, 6, 1, '#133763');
    }
  },

  floor_desert: (ctx, s) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const dune = Math.sin((y + Math.sin(x * 0.14) * 3.5) * 0.32);
        const n = hash2(x, y, 73) * 0.25 - 0.125;
        const v = dune * 0.5 + 0.5 + n;
        const color =
          v > 0.78
            ? '#eed394'
            : v > 0.55
              ? '#dfbf76'
              : v > 0.35
                ? '#cfa858'
                : '#b88e42';
        px(ctx, x, y, 1, 1, color);
      }
    }
    // 細沙礫與風蝕波脊
    for (let i = 0; i < 18; i++) {
      const sx = Math.floor(hash2(i, 1, 88) * s);
      const sy = Math.floor(hash2(i, 2, 88) * s);
      px(ctx, sx, sy, 2, 1, i % 3 === 0 ? '#a17732' : '#f7e5b5');
    }
  },

  floor_lava: (ctx, s) => {
    // 玄武岩暗殼底
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x, y, 99);
        const c =
          n > 0.7 ? '#3d1c19' : n > 0.35 ? '#2d1413' : '#1f0c0c';
        px(ctx, x, y, 1, 1, c);
      }
    }
    // 流動熔岩裂縫脈絡
    const veins: Array<[number, number, number, number]> = [
      [2, 8, 22, 18],
      [22, 18, 44, 12],
      [44, 12, 62, 22],
      [18, 16, 12, 38],
      [12, 38, 34, 48],
      [34, 48, 58, 42],
      [38, 14, 48, 34],
      [48, 34, 40, 62],
      [2, 46, 18, 56],
      [18, 56, 30, 62],
    ];
    for (const [x0, y0, x1, y1] of veins) {
      linePx(ctx, x0, y0, x1, y1, '#991b1b', 5);
    }
    for (const [x0, y0, x1, y1] of veins) {
      linePx(ctx, x0, y0, x1, y1, '#ea580c', 3);
    }
    for (const [x0, y0, x1, y1] of veins) {
      linePx(ctx, x0, y0, x1, y1, '#facc15', 1);
    }
    // 白熱核心與浮渣火星
    for (let i = 0; i < 12; i++) {
      const ex = Math.floor(hash2(i, 3, 105) * (s - 4)) + 2;
      const ey = Math.floor(hash2(i, 4, 105) * (s - 4)) + 2;
      px(ctx, ex, ey, 2, 2, '#f97316');
      px(ctx, ex, ey, 1, 1, '#fef9c3');
    }
  },

  wall_stone: (ctx, s) => {
    px(ctx, 0, 0, s, s, '#20242c');
    const rowH = 8;
    const rows = Math.floor(s / rowH);
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = r % 2 === 0 ? 0 : 8;
      for (let bx = -offset; bx < s; bx += 16) {
        const x0 = Math.max(0, bx + 1);
        const x1 = Math.min(s, bx + 15);
        const bw = x1 - x0;
        if (bw <= 0) continue;
        const v = Math.floor(hash2(bx, r, 41) * 26);
        const base = `rgb(${84 + v}, ${88 + v}, ${96 + v})`;
        const hi = `rgb(${112 + v}, ${116 + v}, ${124 + v})`;
        const lo = `rgb(${58 + v}, ${61 + v}, ${68 + v})`;
        px(ctx, x0, y + 1, bw, rowH - 2, base);
        px(ctx, x0, y + 1, bw, 1, hi);
        px(ctx, x0, y + 1, 1, rowH - 2, hi);
        px(ctx, x0, y + rowH - 2, bw, 1, lo);
        px(ctx, x1 - 1, y + 1, 1, rowH - 2, lo);
        // 磚面顆粒
        for (let py = y + 2; py < y + rowH - 2; py++) {
          for (let px0 = x0 + 1; px0 < x1 - 1; px0++) {
            const n = hash2(px0, py, 67);
            if (n > 0.9) px(ctx, px0, py, 1, 1, hi);
            else if (n < 0.1) px(ctx, px0, py, 1, 1, lo);
          }
        }
      }
    }
    // 下緣潮濕青苔與水漬
    for (let x = 0; x < s; x++) {
      const mh = Math.floor(hash2(x, 0, 123) * 10);
      if (mh > 2) {
        px(ctx, x, s - mh, 1, mh, 'rgba(35, 64, 38, 0.5)');
      }
    }
  },

  wall_mountain: (ctx, s) => {
    px(ctx, 0, 0, s, s, '#3b3026');
    // 多層岩石剖面
    tri(ctx, -6, s, 18, 12, 42, s, '#5e4d3c');
    tri(ctx, 18, 12, 42, s, 26, s, '#47392c');
    tri(ctx, 20, s, 46, 8, 70, s, '#6d5a47');
    tri(ctx, 46, 8, 70, s, 52, s, '#4d3e30');
    tri(ctx, 8, s, 32, 22, 56, s, '#574636');
    tri(ctx, 32, 22, 56, s, 38, s, '#3f3226');
    // 岩層紋理雜訊
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x, y, 52);
        if (n > 0.92) px(ctx, x, y, 1, 1, 'rgba(255,240,210,0.2)');
        else if (n < 0.08) px(ctx, x, y, 1, 1, 'rgba(20,14,10,0.35)');
      }
    }
    // 頂部積雪與受光岩稜
    tri(ctx, 18, 12, 11, 24, 21, 22, '#e2e8f0');
    tri(ctx, 18, 12, 21, 22, 26, 23, '#94a3b8');
    tri(ctx, 46, 8, 37, 22, 48, 20, '#f1f5f9');
    tri(ctx, 46, 8, 48, 20, 55, 22, '#94a3b8');
    // 底部碎岩陰影
    px(ctx, 0, s - 6, s, 6, 'rgba(26, 20, 15, 0.55)');
  },

  wall_town: (ctx, s) => {
    // 奶油灰泥牆面
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const n = hash2(x, y, 19);
        const c = n > 0.65 ? '#cbb58d' : n > 0.25 ? '#bfa67d' : '#b2976d';
        px(ctx, x, y, 1, 1, c);
      }
    }
    // 石造牆基
    px(ctx, 0, s - 12, s, 12, '#5a6069');
    for (let x = 0; x < s; x += 16) {
      px(ctx, x, s - 12, 1, 12, '#3c4048');
      px(ctx, x + 1, s - 11, 14, 1, '#7c8491');
    }
    px(ctx, 0, s - 6, s, 1, '#3c4048');
    // 都鐸深橡木樑柱
    const wood = '#59361a';
    const woodHi = '#7a4c27';
    const woodLo = '#3b220f';
    px(ctx, 0, 0, s, 6, wood);
    px(ctx, 0, 5, s, 1, woodLo);
    px(ctx, 0, 1, s, 1, woodHi);
    px(ctx, 0, s - 16, s, 5, wood);
    px(ctx, 0, s - 15, s, 1, woodHi);
    px(ctx, 0, 0, 5, s - 11, wood);
    px(ctx, 4, 0, 1, s - 11, woodLo);
    px(ctx, s - 5, 0, 5, s - 11, wood);
    px(ctx, s - 5, 0, 1, s - 11, woodHi);
    // 斜支撐木樑
    linePx(ctx, 4, 18, 16, 6, wood, 3);
    linePx(ctx, s - 7, 18, s - 19, 6, wood, 3);
    // 中央格子窗（暖光微透）
    px(ctx, 18, 16, 28, 24, woodLo);
    px(ctx, 20, 18, 24, 20, '#365878');
    px(ctx, 21, 19, 10, 8, '#4e7ea8');
    px(ctx, 33, 19, 10, 8, '#436f94');
    px(ctx, 21, 29, 10, 8, '#eab308');
    px(ctx, 22, 30, 6, 5, '#fde047');
    px(ctx, 33, 29, 10, 8, '#ca8a04');
    // 窗框十字與窗台
    px(ctx, 31, 18, 2, 20, wood);
    px(ctx, 20, 27, 24, 2, wood);
    px(ctx, 16, 40, 32, 4, '#6e4321');
    px(ctx, 16, 40, 32, 1, '#946238');
    // 兩側木百葉窗
    px(ctx, 12, 18, 6, 22, '#6b3e1b');
    px(ctx, 46, 18, 6, 22, '#6b3e1b');
    for (let wy = 20; wy < 38; wy += 4) {
      px(ctx, 13, wy, 4, 1, woodLo);
      px(ctx, 47, wy, 4, 1, woodLo);
    }
  },

  wall_door: (ctx, s) => {
    // 背景石牆
    BUILTIN_ENV_GENERATORS.wall_stone(ctx, s, s);
    // 石拱門框
    oval(ctx, s / 2, 22, 22, 16, '#484e57');
    px(ctx, 10, 22, 44, s - 22, '#484e57');
    for (let y = 10; y < s; y += 8) {
      px(ctx, 10, y, 6, 1, '#262a31');
      px(ctx, s - 16, y, 6, 1, '#262a31');
    }
    // 拱形木門門板
    oval(ctx, s / 2, 23, 17, 12, '#3a1f0b');
    px(ctx, 15, 23, 34, s - 23, '#3a1f0b');
    oval(ctx, s / 2, 24, 15, 10, '#6e3e19');
    px(ctx, 17, 24, 30, s - 24, '#6e3e19');
    // 垂直木板縫與木紋
    for (let x = 22; x < 44; x += 5) {
      px(ctx, x, 14, 1, s - 14, '#3d210b');
      px(ctx, x + 1, 16, 1, s - 16, '#875024');
    }
    // 鍛鐵鉸鏈橫條與鉚釘
    px(ctx, 16, 26, 32, 4, '#2d333d');
    px(ctx, 16, 26, 32, 1, '#6b7280');
    px(ctx, 16, 48, 32, 4, '#2d333d');
    px(ctx, 16, 48, 32, 1, '#6b7280');
    for (const rx of [19, 27, 36, 44]) {
      px(ctx, rx, 27, 2, 2, '#9ca3af');
      px(ctx, rx, 49, 2, 2, '#9ca3af');
    }
    // 黃銅門環
    px(ctx, 40, 36, 6, 6, '#b4831d');
    px(ctx, 41, 37, 4, 4, '#facc15');
    px(ctx, 42, 38, 2, 2, '#5c3312');
  },
};
