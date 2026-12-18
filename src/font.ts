// 5-pixel-tall bitmap font. Each glyph is its pixels row by row: 15 bits for
// the usual 3-wide glyphs, 25 for the wide M and W.
const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
  E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101',
  I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '1000111011101011000110001', N: '110101101101101', O: '010101101101010', P: '110101110100100',
  Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '1000110001101011101110001', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111',
  '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010',
  '8': '111101111101111', '9': '111101111001110',
  '-': '000000111000000', ':': '000010000010000', '!': '010010010000010', '.': '000000000000010',
  ',': '000000000010100', '?': '110001010000010', '/': '001001010100100', '<': '001010100010001',
  '>': '100010001010100', ' ': '000000000000000', "'": '010010000000000', '(': '001010010010001',
  ')': '100010010010100', '=': '000111000111000', '+': '000010111010000',
};

export type Align = 'left' | 'center' | 'right';

const glyph = (ch: string) => GLYPHS[ch.toUpperCase()] ?? GLYPHS['?'];
const glyphWidth = (g: string) => g.length / 5;

export function textWidth(text: string, scale = 1) {
  let w = 0;
  for (const ch of text) w += glyphWidth(glyph(ch)) + 1;
  return Math.max(0, w - 1) * scale;
}

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  align: Align = 'left',
) {
  const w = textWidth(text, scale);
  let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  ctx.fillStyle = color;
  for (const ch of text) {
    const g = glyph(ch);
    const gw = glyphWidth(g);
    for (let i = 0; i < g.length; i++) {
      if (g[i] === '1') ctx.fillRect(cx + (i % gw) * scale, y + Math.floor(i / gw) * scale, scale, scale);
    }
    cx += (gw + 1) * scale;
  }
}

/** Splits text into lines no wider than `maxWidth` pixels, breaking at spaces. */
export function wrapText(text: string, maxWidth: number, scale = 1): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && textWidth(next, scale) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Text with a 1px drop shadow, for legibility over the court. */
export function drawTextShadow(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  scale = 1,
  align: Align = 'left',
) {
  drawText(ctx, text, x + scale, y + scale, '#000000', scale, align);
  drawText(ctx, text, x, y, color, scale, align);
}
