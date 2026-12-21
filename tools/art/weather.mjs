// Placeholder art for weather and seasons (ADR-48): snow lying on the ground and seasonal decorations.
// (Rain, snowflakes and autumn leaves are particles on the fx sheet, ui.mjs; grey skies are in garden.mjs.)
import { PixelCanvas, rng } from '../lib/canvas.mjs';
import { INK, WHITE, LEAF, RED, WOOD } from './palette.mjs';

/** Snow lying on the ground (48x48, tiles): mostly white, with tufts of whatever is underneath poking through. */
export function buildSnowCover() {
  const S = 48;
  const c = new PixelCanvas(S, S);
  c.rect(0, 0, S, S, '#f3f7fd');
  const r = rng(23);
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(r() * S), y = Math.floor(r() * S), k = r();
    if (k < 0.32) {
      // a gap in the snow
      const w = 2 + Math.floor(r() * 4);
      for (let dx = 0; dx < w; dx++) c.clear((x + dx) % S, y);
      c.clear((x + 1) % S, (y + 1) % S);
    } else if (k < 0.8) {
      c.set(x, y, '#dde7f4'); c.set((x + 1) % S, y, '#dde7f4'); // soft blue shade
    } else {
      c.set(x, y, WHITE); // a glint
    }
  }
  return c;
}

/** A holly wreath for the doors in December (24x24). */
export function buildWreath() {
  const c = new PixelCanvas(24, 24);
  c.circle(12, 11, 9, LEAF.shade);
  c.circle(12, 11, 7.5, LEAF.base);
  for (let a = 0; a < 12; a++) {
    const x = 12 + Math.cos((a / 12) * Math.PI * 2) * 7.5, y = 11 + Math.sin((a / 12) * Math.PI * 2) * 7.5;
    c.set(Math.round(x), Math.round(y), a % 2 ? LEAF.hi : '#3f8a52');
  }
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if ((x - 12) ** 2 + (y - 11) ** 2 <= 4.5 ** 2) c.clear(x, y); // the hole
  for (const [x, y] of [[6, 7], [17, 6], [5, 14], [18, 15], [12, 3]]) { c.set(x, y, RED.base); c.set(x + 1, y, RED.shade); }
  // the bow
  c.poly([[12, 19], [7, 16], [7, 22]], RED.base);
  c.poly([[12, 19], [17, 16], [17, 22]], RED.base);
  c.rect(11, 18, 3, 3, RED.shade);
  c.set(8, 17, RED.hi); c.set(16, 17, RED.hi);
  c.outline(INK);
  return c;
}

/** Two pumpkins for the garden in October (36x22). */
export function buildPumpkins() {
  const c = new PixelCanvas(36, 22);
  const OR = { hi: '#ffb35c', base: '#f08a2c', shade: '#c9651c', deep: '#9a4a16' };
  const pumpkin = (cx, cy, rx, ry) => {
    c.ellipse(cx, cy, rx, ry, OR.shade);
    c.ellipse(cx - 1, cy - 1, rx - 1, ry - 1, OR.base);
    for (const k of [-0.5, 0, 0.5]) c.ellipse(cx + k * rx, cy, 1, ry - 1, OR.shade);
    c.set(Math.round(cx - rx * 0.6), Math.round(cy - ry * 0.4), OR.hi);
    c.rect(cx - 1, cy - ry - 2, 2, 3, WOOD.mid);
    c.set(cx + 1, cy - ry - 2, LEAF.base); c.set(cx + 2, cy - ry - 1, LEAF.base);
  };
  pumpkin(12, 13, 10, 7);
  pumpkin(27, 15, 7, 5);
  c.hline(4, 33, 20, [0, 0, 0, 40]);
  c.outline(INK);
  return c;
}

