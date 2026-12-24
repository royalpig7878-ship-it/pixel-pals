// Placeholder art for things a pet can wear. Each piece is drawn around an anchor at (16, 16) of a
// 32x32 frame, and the game puts that anchor on the pet's head, eyes or neck using the per-frame
// points in src/data/pet-anchors.json (written by generate-assets.mjs), so one drawing fits every
// creature and growth stage:
//   head: the top of the head   face: between the eyes   neck: middle of the collar line
// Rows: 0 small (baby, child), 1 large (teen and older), 2-3 the same for one-eyed creatures.
import { PixelCanvas, sheet } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, RED } from './palette.mjs';

const A = 16;

/** A soft band round the neck, w pixels to each side, sagging in the middle. */
function band(c, w, h, P, { at = 0 } = {}) {
  for (let x = -w; x <= w; x++) {
    const y = A + at + Math.round((1 - (x / w) ** 2) * 2) - 1;
    c.vline(A + x, y, y + h - 1, P.base);
    c.set(A + x, y, P.hi);
    c.set(A + x, y + h - 1, P.shade);
  }
}

const DRAW = {
  // ---------------------------------------------------------------- head
  party_hat(c, k) {
    const h = 10 + k * 2, w = 5 + k;
    c.poly([[A - w, A + 2], [A, A + 2 - h], [A + w, A + 2]], SKY.base);
    c.poly([[A - w, A + 2], [A - 1, A + 2 - h], [A - 1, A + 2]], SKY.hi);
    for (const [x, y, col] of [[-2, -1, ROSE.base], [2, 0, GOLD.base], [0, -4, ROSE.base], [-3, 1, GOLD.base]]) c.rect(A + x, A + y, 2, 1, col);
    c.circle(A, A + 1 - h, 2, GOLD.base); c.set(A - 1, A - h, GOLD.hi);
    c.hline(A - w, A + w, A + 2, ROSE.shade);
  },
  straw_hat(c, k) {
    const w = 10 + k * 2;
    c.ellipse(A, A + 1.5, w, 2.6, GOLD.shade);
    c.ellipse(A, A + 1, w, 2, '#f7dd8f');
    c.ellipse(A, A - 2, w * 0.55, 4.6, '#f7dd8f', (nx, ny) => ny < 0.6);
    c.ellipse(A, A - 2, w * 0.55, 4.6, GOLD.shade, (nx, ny) => ny < 0.6 && nx > 0.55);
    c.hline(Math.round(A - w * 0.5), Math.round(A + w * 0.5), A, RED.base); c.hline(Math.round(A - w * 0.5), Math.round(A + w * 0.5), A - 1, RED.base);
    for (const [x, y] of [[-3, -4], [1, -5], [3, -3], [-6, 1], [6, 1]]) c.set(A + x, A + y, GOLD.shade);
  },
  beanie(c, k) {
    const w = 7 + k * 1.5;
    c.ellipse(A, A, w, 6.5, MINT.base, (nx, ny) => ny < 0.35);
    for (const x of [-4, 0, 4]) c.vline(A + x, A - 5, A, MINT.shade);
    c.rect(Math.round(A - w), A, Math.round(w * 2), 3, MINT.shade);
    c.hline(Math.round(A - w), Math.round(A + w) - 1, A, MINT.hi);
    c.circle(A, A - 7, 2.4, WHITE); c.set(A + 1, A - 6, '#d8e6df');
  },
  wizard_hat(c, k) {
    const w = 9 + k * 2, h = 13 + k;
    c.ellipse(A, A + 1.5, w, 2.2, PLUM.shade);
    c.poly([[A - 6 - k, A + 1], [A - 2, A - h + 4], [A + 4, A - h + 1], [A + 1, A - h + 6], [A + 6 + k, A + 1]], PLUM.base);
    c.line(A - 5 - k, A, A - 2, A - h + 5, PLUM.hi);
    c.hline(A - 5 - k, A + 5 + k, A, GOLD.base);
    c.set(A - 2, A - 3, GOLD.hi); c.set(A + 2, A - 5, GOLD.hi); c.set(A, A - 8, GOLD.hi); c.set(A + 3, A - 2, GOLD.base);
  },
  crown(c, k) {
    const w = 6 + k;
    c.rect(A - w, A - 1, w * 2 + 1, 4, GOLD.base);
    for (const x of [-w, 0, w]) c.poly([[A + x - 2, A - 1], [A + x + 0.5, A - 6], [A + x + 3, A - 1]], GOLD.base);
    c.hline(A - w, A + w, A - 1, GOLD.hi); c.hline(A - w, A + w, A + 2, GOLD.shade);
    c.set(A - w, A - 5, RED.base); c.set(A, A - 6, SKY.base); c.set(A + w, A - 5, RED.base);
    c.set(A - 3, A + 1, MINT.base); c.set(A, A + 1, RED.base); c.set(A + 3, A + 1, MINT.base);
  },
  hair_ribbon(c, k) {
    const x = A + 4 + k, y = A, s = 4 + k;
    c.poly([[x, y], [x - s, y - s + 1], [x - s, y + s - 1]], ROSE.base);
    c.poly([[x, y], [x + s + 1, y - s + 1], [x + s + 1, y + s - 1]], ROSE.base);
    c.line(x - s + 1, y - s + 3, x - 1, y, ROSE.hi); c.line(x + s, y - s + 3, x + 1, y, ROSE.hi);
    c.rect(x - 1, y - 1, 3, 3, ROSE.shade);
  },
  flower_crown(c, k) {
    const w = 8 + k * 2;
    for (let x = -w; x <= w; x++) { const y = A + 1 - Math.round((1 - (x / w) ** 2) * 2); c.set(A + x, y, LEAF.base); c.set(A + x, y + 1, LEAF.shade); }
    [[-w + 1, ROSE.base], [-w / 2, WHITE], [0, GOLD.base], [w / 2, PLUM.hi], [w - 1, ROSE.base]].forEach(([dx, col]) => {
      const y = A + 1 - Math.round((1 - (dx / w) ** 2) * 2);
      c.circle(A + dx + 0.5, y + 0.5, 2.1, col); c.set(Math.round(A + dx), y, col === GOLD.base ? PEACH.shade : GOLD.base);
    });
  },
  // ---------------------------------------------------------------- face (mono = one big eye)
  round_glasses(c, k, mono) {
    for (const x of mono ? [A] : [A - 3, A + 4]) {
      const r = mono ? 4 : 3;
      for (let a = 0; a < 32; a++) c.set(Math.round(x + Math.cos((a / 16) * Math.PI) * r), Math.round(A + Math.sin((a / 16) * Math.PI) * r), WOOD.dark);
    }
    if (!mono) { c.set(A, A, WOOD.dark); c.set(A + 1, A, WOOD.dark); }
    c.hline(A - 9, A - (mono ? 5 : 7), A - 1, WOOD.dark);
  },
  sunglasses(c, k, mono) {
    if (mono) { c.rect(A - 4, A - 2, 9, 5, INK); c.hline(A - 3, A - 1, A - 1, PERI.base); } else {
      for (const x of [A - 5, A + 2]) { c.rect(x, A - 2, 5, 4, INK); c.hline(x + 1, x + 3, A + 2, INK); c.set(x + 1, A - 1, PERI.base); c.set(x + 2, A - 1, PERI.hi); }
    }
    c.hline(A - 9, A + 6, A - 2, INK);
  },
  star_shades(c, k, mono) {
    const star = (x) => {
      c.poly([[x, A - 5], [x + 1.4, A - 1.4], [x + 4.6, A - 1.2], [x + 2.2, A + 1], [x + 3, A + 4.4], [x, A + 2.4], [x - 3, A + 4.4], [x - 2.2, A + 1], [x - 4.6, A - 1.2], [x - 1.4, A - 1.4]], ROSE.shade);
      c.rect(x - 1, A - 1, 3, 2, ROSE.hi); c.set(x - 1, A - 1, WHITE);
    };
    if (mono) star(A); else { star(A - 4); star(A + 4); }
    c.hline(A - 10, A - 8, A - 1, ROSE.shade);
  },
  // ---------------------------------------------------------------- neck
  cozy_scarf(c, k) {
    const w = 8 + k * 3;
    band(c, w, 4, RED);
    for (let x = -w + 2; x <= w; x += 4) c.vline(A + x, A, A + 1, WHITE);
    c.rect(A - w + 2, A + 3, 4, 6, RED.base); c.vline(A - w + 2, A + 3, A + 8, RED.hi); c.hline(A - w + 2, A - w + 5, A + 6, WHITE);
    c.set(A - w + 2, A + 9, RED.shade); c.set(A - w + 4, A + 9, RED.shade);
  },
  bell_collar(c, k) {
    band(c, 8 + k * 3, 2, SKY);
    c.circle(A + 1, A + 4, 2.6, GOLD.base); c.set(A, A + 3, GOLD.hi); c.hline(A, A + 2, A + 5, GOLD.deep); c.set(A + 1, A + 4, INK);
  },
  bow_tie(c, k) {
    const s = 4 + k;
    c.poly([[A + 1, A + 2], [A - s, A - 2], [A - s, A + 6]], PERI.shade);
    c.poly([[A + 1, A + 2], [A + s + 2, A - 2], [A + s + 2, A + 6]], PERI.shade);
    for (const [x, y] of [[-s + 1, 0], [-s + 2, 3], [s, 0], [s - 1, 3]]) c.set(A + x, A + y, WHITE);
    c.rect(A, A + 1, 3, 3, PERI.deep);
  },
  flower_lei(c, k) {
    const w = 8 + k * 3, cols = [ROSE.base, GOLD.base, WHITE, PEACH.base, PLUM.hi];
    for (let i = 0; i <= 6; i++) {
      const x = -w + (i * 2 * w) / 6, y = A + Math.round((1 - (x / w) ** 2) * 3);
      c.circle(A + x + 0.5, y + 0.5, 2, cols[i % cols.length]);
      c.set(Math.round(A + x), y, cols[i % cols.length] === GOLD.base ? PEACH.shade : GOLD.base);
    }
  },
  // the Soulmate bond gift (ADR-47): a rose ribbon with a little red heart on a gold loop
  friend_charm(c, k) {
    band(c, 8 + k * 3, 2, ROSE);
    c.set(A, A + 2, GOLD.base); c.set(A, A + 3, GOLD.deep); // the loop
    const heart = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
    heart.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '#') c.set(A - 3 + x, A + 4 + y, y >= 3 || x >= 4 ? RED.shade : RED.base);
    }));
    c.set(A - 2, A + 5, '#ffd0d0'); c.set(A - 1, A + 5, RED.hi); // shine
  },
  // competitions and festivals (1.11.0, ADR-52)
  winner_medal(c, k) {
    band(c, 8 + k * 3, 2, SKY);
    c.poly([[A - 2, A + 2], [A + 3, A + 2], [A + 1, A + 5], [A, A + 5]], RED.base);
    c.circle(A + 0.5, A + 7, 3.2, GOLD.base); c.circle(A + 0.5, A + 7, 1.6, GOLD.shade); c.set(A - 1, A + 5, GOLD.hi); c.set(A, A + 7, WHITE);
  },
  top_hat(c, k) {
    const w = 6 + k, h = 9 + k;
    c.ellipse(A, A + 1.5, w + 4, 2, PLUM.deep);
    c.rect(A - w, A - h, w * 2 + 1, h + 1, PLUM.deep); c.vline(A - w + 1, A - h + 1, A - 1, PLUM.shade);
    c.ellipse(A, A - h, w + 0.5, 1.4, PLUM.shade); c.rect(A - w, A - 3, w * 2 + 1, 3, GOLD.base); c.hline(A - w, A + w, A - 3, GOLD.hi);
  },
  bunny_ears(c, k) {
    for (const s of [-1, 1]) {
      const x = A + s * (4 + k);
      c.ellipse(x, A - 6 - k, 2.6, 7 + k, WHITE); c.ellipse(x, A - 5 - k, 1.1, 4.6 + k, ROSE.hi);
    }
    c.hline(A - 6 - k, A + 6 + k, A + 1, ROSE.base); c.hline(A - 6 - k, A + 6 + k, A + 2, ROSE.shade);
  },
  swim_goggles(c, k, mono) {
    for (const x of mono ? [A] : [A - 4, A + 4]) {
      const r = mono ? 4.6 : 3.4;
      c.circle(x + 0.5, A, r, PEACH.shade); c.circle(x + 0.5, A, r - 1.2, SKY.base); c.set(x - 1, A - 1, WHITE);
    }
    c.hline(A - 10, A - (mono ? 5 : 8), A, RED.base); c.hline(A - 10, A - (mono ? 5 : 8), A + 1, RED.shade);
  },
  pumpkin_hat(c, k) {
    const w = 8 + k * 1.5, O = { hi: '#ffb35c', base: '#f08a2c', shade: '#c9651c' };
    c.ellipse(A, A - 2, w, 6, O.base, (nx, ny) => ny < 0.7);
    for (const x of [-4 - k, 0, 4 + k]) c.vline(A + x, A - 6, A + 1, O.shade);
    c.set(A - 6, A - 4, O.hi); c.set(A - 5, A - 5, O.hi);
    c.rect(A - 1, A - 11 - k, 3, 4, LEAF.shade); c.ellipse(A + 4, A - 8 - k, 2.6, 1.4, LEAF.base);
    c.set(A - 3, A - 2, INK); c.set(A + 3, A - 2, INK); c.hline(A - 2, A + 2, A, INK);
  },
  bat_wings(c, k) {
    const w = 11 + k * 2;
    for (const s of [-1, 1]) {
      c.poly([[A + s * 4, A], [A + s * w, A - 5], [A + s * (w + 1), A + 4], [A + s * (w - 3), A + 2], [A + s * (w - 5), A + 6], [A + s * 5, A + 4]], PLUM.shade);
      c.line(A + s * 5, A + 1, A + s * (w - 1), A - 4, PLUM.hi);
    }
    band(c, 7 + k * 3, 2, PLUM); c.set(A, A + 2, GOLD.base); c.set(A + 1, A + 2, GOLD.base);
  },
  snow_hat(c, k) {
    const w = 7 + k * 1.5;
    c.poly([[A - w, A], [A - 2, A - 9 - k], [A + 6 + k, A - 7 - k], [A + 9 + k, A - 2], [A + 5, A - 4], [A + w, A]], RED.base);
    c.line(A - w + 2, A - 2, A - 2, A - 8 - k, RED.hi);
    c.circle(A + 9 + k, A - 1, 2.2, WHITE);
    c.rect(Math.round(A - w), A, Math.round(w * 2) + 1, 3, WHITE); c.hline(Math.round(A - w), Math.round(A + w), A + 2, '#d8e6df');
  },
  antlers(c, k) {
    for (const s of [-1, 1]) {
      const x = A + s * (4 + k);
      c.line(x, A + 1, x + s * 2, A - 8 - k, WOOD.mid); c.line(x + s, A + 1, x + s * 3, A - 8 - k, WOOD.light);
      c.line(x + s, A - 4, x + s * 6, A - 7, WOOD.mid); c.line(x + s, A - 1, x + s * 5, A - 3, WOOD.mid);
    }
    c.hline(A - 6 - k, A + 6 + k, A + 1, RED.base); c.circle(A + 0.5, A + 1, 1.6, GOLD.base);
  },
  party_ribbon(c, k) {
    band(c, 8 + k * 3, 2, PERI);
    for (let i = 0; i < 8; i++) c.circle(A + 0.5 + Math.cos(i * 0.785) * 3, A + 5 + Math.sin(i * 0.785) * 3, 1.3, i % 2 ? ROSE.base : GOLD.base);
    c.circle(A + 0.5, A + 5, 2, WHITE); c.set(A, A + 5, ROSE.shade); c.set(A + 1, A + 5, ROSE.shade);
    c.vline(A - 1, A + 8, A + 11, ROSE.base); c.vline(A + 3, A + 8, A + 11, GOLD.base);
  },
};
export const ACCESSORY_ORDER = Object.keys(DRAW);
/** Wearables added after the icon sheet was laid out: their icons go at its end, so older icon numbers stay put. */
export const LATER_ACCESSORIES = ['friend_charm'];
/** Prizes of competitions and festivals (1.11.0): their icons come after those of 1.10.0. */
export const EVENT_ACCESSORIES = ['winner_medal', 'top_hat', 'bunny_ears', 'swim_goggles', 'pumpkin_hat', 'bat_wings', 'snow_hat', 'antlers', 'party_ribbon'];

/** One piece on a 32x32 frame. */
export function drawAccessoryFrame(id, large = 0, mono = false) {
  const c = new PixelCanvas(32, 32);
  DRAW[id](c, large, mono);
  if (!['round_glasses', 'sunglasses'].includes(id)) c.outline(INK);
  return c;
}

export const buildAccessorySheet = () =>
  sheet([[0, false], [1, false], [0, true], [1, true]].map(([large, mono]) => ACCESSORY_ORDER.map((id) => drawAccessoryFrame(id, large, mono))), 32, 32);

/** The same drawing cropped to a 16x16 icon for the shop, bag and wardrobe. */
export function accessoryIcon(id) {
  const src = drawAccessoryFrame(id, 0);
  let x0 = 32, y0 = 32, x1 = 0, y1 = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (src.alpha(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const c = new PixelCanvas(16, 16);
  c.blit(src, Math.round(8 - (x0 + x1 + 1) / 2), Math.round(8 - (y0 + y1 + 1) / 2));
  return c;
}
