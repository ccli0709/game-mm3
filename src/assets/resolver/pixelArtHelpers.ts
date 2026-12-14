/** 程序化像素藝術繪製工具（整數對齊、雜訊、橢圓、多邊形與自動外框） */
export type PixelDrawFn = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => void;

/** 決定性 2D 雜訊（回傳 0..1） */
export function hash2(x: number, y: number, seed = 0): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** 整數像素矩形 */
export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** 像素化橢圓填色 */
export function oval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  const x0 = Math.floor(cx - rx);
  const x1 = Math.ceil(cx + rx);
  const y0 = Math.floor(cy - ry);
  const y1 = Math.ceil(cy + ry);
  for (let y = y0; y <= y1; y++) {
    const dy = (y - cy) / ry;
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / rx;
      if (dx * dx + dy * dy <= 1) {
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

/** 像素化三角形填色（掃描線） */
export function tri(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  color: string,
): void {
  const pts = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x3, y: y3 },
  ].sort((a, b) => a.y - b.y);
  const [p0, p1, p2] = pts;
  ctx.fillStyle = color;
  const totalH = p2.y - p0.y;
  if (totalH === 0) return;

  for (let y = Math.floor(p0.y); y <= Math.ceil(p2.y); y++) {
    const secondHalf = y > p1.y || p1.y === p0.y;
    const segH = secondHalf ? p2.y - p1.y : p1.y - p0.y;
    if (segH === 0) continue;
    const alpha = (y - p0.y) / totalH;
    const beta = (y - (secondHalf ? p1.y : p0.y)) / segH;
    let ax = p0.x + (p2.x - p0.x) * alpha;
    let bx = secondHalf
      ? p1.x + (p2.x - p1.x) * beta
      : p0.x + (p1.x - p0.x) * beta;
    if (ax > bx) [ax, bx] = [bx, ax];
    ctx.fillRect(Math.round(ax), y, Math.max(1, Math.round(bx - ax)), 1);
  }
}

/** 像素直線（Bresenham） */
export function linePx(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  thickness = 1,
): void {
  ctx.fillStyle = color;
  let ix0 = Math.round(x0);
  let iy0 = Math.round(y0);
  const ix1 = Math.round(x1);
  const iy1 = Math.round(y1);
  const dx = Math.abs(ix1 - ix0);
  const dy = Math.abs(iy1 - iy0);
  const sx = ix0 < ix1 ? 1 : -1;
  const sy = iy0 < iy1 ? 1 : -1;
  let err = dx - dy;

  for (;;) {
    ctx.fillRect(ix0, iy0, thickness, thickness);
    if (ix0 === ix1 && iy0 === iy1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      ix0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      iy0 += sy;
    }
  }
}

/** 圓角/倒角矩形 */
export function roundPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  px(ctx, x + 1, y, w - 2, h, color);
  px(ctx, x, y + 1, w, h - 2, color);
}

/** 替透明背景精靈圖加上 1px 深色輪廓描邊，提升在 3D 場景中的辨識度 */
export function addPixelOutline(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  outlineHex = '#10141d',
  alphaThreshold = 40,
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(img.data);
  const out = img.data;
  const r = parseInt(outlineHex.slice(1, 3), 16);
  const g = parseInt(outlineHex.slice(3, 5), 16);
  const b = parseInt(outlineHex.slice(5, 7), 16);

  const isOpaque = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    return src[(y * w + x) * 4 + 3] > alphaThreshold;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (src[idx + 3] > alphaThreshold) continue;
      if (
        isOpaque(x - 1, y) ||
        isOpaque(x + 1, y) ||
        isOpaque(x, y - 1) ||
        isOpaque(x, y + 1)
      ) {
        out[idx] = r;
        out[idx + 1] = g;
        out[idx + 2] = b;
        out[idx + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}
