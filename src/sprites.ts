export type Sprite = HTMLCanvasElement;

export function createCanvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function makeSprite(rows: string[], palette: Record<string, string>): Sprite {
  const w = rows[0].length;
  const c = createCanvas(w, rows.length);
  const g = c.getContext('2d')!;
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`Sprite row ${y} is ${row.length} wide, expected ${w}: "${row}"`);
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      const color = palette[ch];
      if (!color) throw new Error(`No palette color for "${ch}"`);
      g.fillStyle = color;
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

/** Copy of `src` with a 1px border of `color` around its opaque pixels. */
export function outlined(src: Sprite, color: string): Sprite {
  const w = src.width;
  const h = src.height;
  const out = createCanvas(w, h);
  const g = out.getContext('2d')!;
  const a = src.getContext('2d')!.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  g.fillStyle = color;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) {
        g.fillRect(x, y, 1, 1);
      }
    }
  }
  g.drawImage(src, 0, 0);
  return out;
}

export interface RotatedSprite {
  canvas: Sprite;
  /** Pivot position inside `canvas`. */
  px: number;
  py: number;
}

/**
 * Rotate a sprite around a pivot with nearest-neighbour sampling, so it stays
 * crisp pixel art. Positive angles turn clockwise on screen.
 */
export function rotateSprite(src: Sprite, pivotX: number, pivotY: number, angle: number): RotatedSprite {
  const r = Math.ceil(Math.hypot(Math.max(pivotX, src.width - pivotX), Math.max(pivotY, src.height - pivotY))) + 1;
  const size = r * 2;
  const out = createCanvas(size, size);
  const sd = src.getContext('2d')!.getImageData(0, 0, src.width, src.height).data;
  const og = out.getContext('2d')!;
  const od = og.createImageData(size, size);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let v = 0; v < size; v++) {
    for (let u = 0; u < size; u++) {
      const dx = u + 0.5 - r;
      const dy = v + 0.5 - r;
      const sx = Math.floor(pivotX + cos * dx + sin * dy);
      const sy = Math.floor(pivotY - sin * dx + cos * dy);
      if (sx < 0 || sy < 0 || sx >= src.width || sy >= src.height) continue;
      const si = (sy * src.width + sx) * 4;
      const oi = (v * size + u) * 4;
      for (let k = 0; k < 4; k++) od.data[oi + k] = sd[si + k];
    }
  }
  og.putImageData(od, 0, 0);
  return { canvas: out, px: r, py: r };
}
