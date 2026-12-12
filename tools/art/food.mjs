// Placeholder food & care-item icons (16x16, one row), plus Phase 4 pet overlays and props.
// Frame order MUST match the "icon" indices in src/data/food.json and src/data/items.json.
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, TERRA, RED } from './palette.mjs';

const BROWN = { hi: '#c98448', base: '#a8652f', shade: '#7e4520' };
const MUD = { hi: '#9a7454', base: '#7a5638', shade: '#5a3c26' };

/** Shallow dish that many meals sit in. */
function dish(c, col = WHITE, shade = '#e0d6dc') {
  c.ellipse(8, 11.5, 7, 3, col);
  c.ellipse(8, 12.5, 6, 2, shade, (nx, ny) => ny > 0);
}

const ICONS = {
  kibble(c) {
    dish(c, ROSE.hi, ROSE.base);
    const r = rng(3);
    for (let i = 0; i < 9; i++) c.circle(4 + r() * 8, 8.5 + r() * 2.5, 1.3, i % 2 ? BROWN.base : BROWN.hi);
  },
  meat_patty(c) {
    dish(c);
    c.ellipse(8, 9, 5.5, 3, BROWN.shade);
    c.ellipse(8, 8.5, 5, 2.4, BROWN.base);
    c.hline(5, 10, 8, BROWN.hi);
    c.set(6, 9, '#5a2e14'); c.set(10, 9, '#5a2e14');
    c.rect(4, 7, 3, 1, LEAF.base);
  },
  fish_bites(c) {
    dish(c);
    for (const [x, y] of [[5, 9], [10, 8], [8, 10]]) {
      c.ellipse(x, y, 2.6, 1.6, GOLD.shade);
      c.set(x - 1, y - 1, GOLD.hi);
      c.set(x + 3, y, GOLD.shade); c.set(x + 3, y - 1, GOLD.shade); c.set(x + 3, y + 1, GOLD.shade);
    }
  },
  mushroom_stew(c) {
    c.ellipse(8, 10, 7, 4, '#8a6a8e');
    c.ellipse(8, 8.5, 6, 2.2, '#9c7b56');
    c.circle(6, 8, 1.4, '#e8d8c8'); c.circle(10, 8.5, 1.2, '#e8d8c8');
    c.set(6, 7, ROSE.base);
    c.vline(12, 2, 7, WOOD.light);
  },
  roast_veggies(c) {
    dish(c);
    c.circle(5, 9, 2, PEACH.shade); c.circle(9, 8.5, 2, GOLD.shade); c.circle(11, 10, 1.6, LEAF.shade);
    c.circle(7, 10.5, 1.5, RED.base);
    c.set(5, 8, PEACH.hi); c.set(9, 7, GOLD.hi);
  },
  carrot(c) {
    c.poly([[4, 6], [9, 4], [12, 13]], PEACH.shade);
    c.line(5, 6, 11, 12, PEACH.base);
    c.set(7, 7, PEACH.deep); c.set(9, 10, PEACH.deep);
    c.line(4, 5, 2, 2, LEAF.base); c.line(5, 5, 5, 1, LEAF.shade); c.line(6, 5, 8, 2, LEAF.base);
  },
  clover_salad(c) {
    c.ellipse(8, 11, 7, 3.2, '#f2e2c8');
    for (const [x, y, col] of [[5, 8, LEAF.base], [9, 7, LEAF.hi], [11, 9, LEAF.shade], [7, 9, MINT.base]]) c.circle(x, y, 2.2, col);
    // four-leaf clover on top
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.set(8 + dx, 5 + dy, MINT.shade);
    c.set(8, 5, MINT.deep);
  },
  spicy_pepper(c) {
    c.ellipse(8, 9, 3.5, 5.5, RED.base);
    c.poly([[6, 13], [10, 13], [9, 15]], RED.base);
    c.vline(7, 5, 11, RED.hi);
    c.rect(7, 2, 3, 2, LEAF.shade);
    c.set(10, 2, LEAF.base);
  },
  apple(c) {
    c.circle(8, 9.5, 5, RED.base);
    c.circle(8, 9.5, 5, RED.shade, (nx, ny) => nx + ny > 0.6);
    c.set(5, 7, RED.hi); c.set(6, 6, RED.hi);
    c.vline(8, 2, 5, WOOD.dark);
    c.ellipse(10.5, 3.5, 2, 1, LEAF.base);
  },
  banana(c) {
    c.poly([[2, 8], [5, 12], [10, 13], [14, 10], [13, 9], [9, 11], [5, 9]], GOLD.base);
    c.line(5, 10, 9, 12, GOLD.shade);
    c.line(4, 9, 8, 10, GOLD.hi);
    c.rect(1, 7, 2, 2, WOOD.dark);
    c.set(14, 9, WOOD.dark);
  },
  crunchy_biscuit(c) {
    c.ellipse(8, 9, 6.5, 5, GOLD.shade);
    c.ellipse(8, 8.5, 5.5, 4, '#f0c070');
    for (const [x, y] of [[6, 7], [10, 8], [8, 10], [5, 10]]) c.set(x, y, BROWN.base);
    c.set(4, 6, WHITE);
  },
  warm_milk(c) {
    c.rect(4, 5, 8, 9, WHITE);
    c.vline(11, 5, 13, '#e0d6dc');
    c.rect(4, 5, 8, 2, CREAM.base);
    c.ellipse(13, 9, 2, 2.5, WHITE);
    c.clear(13, 9);
    c.line(6, 3, 7, 1, '#e6eef4'); c.line(9, 3, 10, 1, '#e6eef4');
  },
  mud_pie(c) {
    c.ellipse(8, 11, 7, 3, '#e8d8c8');
    c.ellipse(8, 9, 5.5, 3.5, MUD.base);
    c.ellipse(8, 8, 4.5, 2.5, MUD.hi);
    c.set(6, 7, MUD.shade); c.set(10, 8, MUD.shade);
    c.vline(9, 3, 6, LEAF.shade); c.set(10, 3, LEAF.base);
  },
  berry_tart(c) {
    c.poly([[2, 10], [14, 10], [12, 14], [4, 14]], GOLD.shade);
    c.hline(3, 13, 10, '#f0c070');
    for (const [x, y, col] of [[5, 8, PLUM.base], [8, 7, RED.base], [11, 8, PLUM.base], [7, 9, RED.shade], [10, 9, PLUM.shade]]) c.circle(x, y, 1.6, col);
    c.set(5, 7, WHITE); c.set(8, 6, WHITE);
  },
  jelly_cube(c) {
    c.ellipse(8, 13, 6, 1.6, '#e8d8c8');
    c.rect(4, 5, 8, 8, MINT.base);
    c.rect(4, 5, 8, 2, MINT.hi);
    c.vline(11, 6, 12, MINT.shade);
    c.set(5, 8, WHITE); c.set(5, 9, WHITE);
  },
  star_candy(c) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 2.8 : 6.5;
      pts.push([8 + Math.cos(a) * r, 8.5 + Math.sin(a) * r]);
    }
    c.poly(pts, GOLD.base);
    c.set(7, 6, GOLD.hi); c.set(8, 6, WHITE);
    c.set(10, 10, GOLD.shade);
  },
  sweet_syrup(c) {
    c.rect(5, 6, 6, 8, '#d98a3a');
    c.rect(6, 7, 1, 6, '#f2b060');
    c.rect(6, 3, 4, 3, '#d98a3a');
    c.rect(5, 2, 6, 2, RED.base);
    c.rect(5, 9, 6, 3, CREAM.base);
    c.hline(6, 9, 10, RED.hi);
  },
  moon_cheese(c) {
    c.poly([[2, 12], [14, 12], [14, 7], [4, 5]], GOLD.hi);
    c.poly([[2, 12], [14, 12], [14, 10], [2, 10]], GOLD.base);
    c.circle(7, 9, 1.2, GOLD.shade); c.circle(11, 8, 1, GOLD.shade); c.circle(12, 11, 0.8, GOLD.shade);
    c.set(4, 3, SKY.hi); c.set(13, 3, WHITE);
  },
  golden_honey(c) {
    c.ellipse(8, 10, 5.5, 5, GOLD.base);
    c.ellipse(8, 10, 5.5, 5, GOLD.shade, (nx, ny) => nx + ny > 0.7);
    c.rect(5, 3, 6, 3, WOOD.light);
    c.hline(5, 10, 3, WOOD.hi);
    c.rect(6, 7, 1, 4, GOLD.hi);
    c.set(13, 5, WHITE); c.set(2, 7, GOLD.hi);
  },
  rainbow_fruit(c) {
    const bands = [RED.base, PEACH.base, GOLD.base, LEAF.base, SKY.base, PLUM.base];
    for (let y = 0; y < 10; y++) {
      const w = Math.round(Math.sqrt(Math.max(0, 25 - (y - 4.5) ** 2)));
      c.hline(8 - w, 8 + w - 1, 4 + y, bands[Math.floor(y / 10 * bands.length)]);
    }
    c.set(6, 5, WHITE);
    c.vline(8, 1, 3, WOOD.dark); c.set(9, 2, LEAF.base);
  },
  medicine(c) {
    c.rect(5, 5, 6, 9, SKY.hi);
    c.rect(5, 5, 6, 9, SKY.base);
    c.rect(6, 6, 1, 7, SKY.hi);
    c.rect(5, 2, 6, 3, WHITE);
    c.rect(5, 8, 6, 4, WHITE);
    c.rect(7, 9, 2, 2, RED.base); c.set(6, 9, RED.base); c.set(9, 9, RED.base); c.set(7, 8, RED.base); c.set(7, 11, RED.base);
  },
  // Phase 6 shop items (icons 21-23)
  vitamins(c) {
    c.rect(4, 5, 8, 9, PEACH.base);
    c.rect(4, 5, 2, 9, PEACH.hi);
    c.rect(10, 5, 2, 9, PEACH.shade);
    c.rect(4, 8, 8, 4, WHITE);
    c.rect(7, 9, 2, 2, GOLD.base);
    c.rect(5, 2, 6, 3, MINT.base);
    c.hline(5, 10, 2, MINT.hi);
    c.set(13, 12, GOLD.hi); c.set(14, 12, GOLD.base); c.set(13, 13, GOLD.base); c.set(14, 13, GOLD.shade);
  },
  squeaky_mouse(c) {
    c.map([
      '................',
      '................',
      '................',
      '.......rr.......',
      '......rppr......',
      '......rppr......',
      '.....ggrrggg....',
      '....gghggggggg..',
      '...ggghgggggegg.',
      '...ggggggggggggn',
      'r..gggggggggggs.',
      '.r.sggggggggss..',
      '..rrsssssssss...',
      '................',
    ], { g: '#c3bcc8', h: '#e6e1ea', s: '#948b9c', r: ROSE.base, p: ROSE.hi, e: '#2b1d2e', n: ROSE.shade });
  },
  bubble_wand(c) {
    c.line(3, 14, 8, 8, GOLD.shade);
    c.line(4, 14, 9, 8, GOLD.base);
    c.ellipse(10.5, 5.5, 3.4, 3.4, SKY.shade, (nx, ny) => nx * nx + ny * ny > 0.4);
    c.set(9, 3, WHITE);
    c.circle(3.5, 4, 1.6, SKY.hi); c.set(3, 3, WHITE);
    c.circle(14, 12, 1.2, SKY.hi);
  },
};
export const FOOD_ICON_ORDER = Object.keys(ICONS);

export function buildFoodIcons() {
  const frames = FOOD_ICON_ORDER.map((key) => {
    const c = new PixelCanvas(16, 16);
    ICONS[key](c);
    c.outline(INK);
    return c;
  });
  return sheet([frames], 16, 16);
}

/**
 * Dirt overlay drawn over the pet (32x32, same anchor as creature frames).
 * 0: grubby (a few smudges), 1: filthy (more smudges + stray dust). Spots sit low and central,
 * where every species on the shared body plan has its body.
 */
export function buildDirtOverlay(size = 32) {
  // spots are laid out for 32px frames; larger frames keep the feet on the same baseline
  const dx = (size - 32) / 2, dy = size - 32;
  const frame = (level) => {
    const c = new PixelCanvas(size, size);
    const big = size > 32 ? 1.25 : 1;
    const spots = (level === 0
      ? [[13, 25, 1.6], [19, 27, 1.3], [16, 21, 1]]
      : [[12, 25, 2], [19, 26, 1.8], [16, 21, 1.4], [14, 28, 1.2], [20, 22, 1], [10, 22, 1]])
      .map(([x, y, r]) => [16 + (x - 16) * big + dx, 28 + (y - 28) * big + dy - (size > 32 ? 2 : 0), r * big]);
    for (const [x, y, r] of spots) {
      c.circle(x, y, r, MUD.base);
      c.set(Math.round(x - r / 2), Math.round(y - r / 2), MUD.hi);
    }
    if (level === 1) for (const [x, y] of [[8, 29], [24, 29], [22, 18]]) c.set(x + dx, y + dy, MUD.shade);
    return c;
  };
  return sheet([[frame(0), frame(1)]], size, size);
}

/** Feather wand toy used in "play together" (24x24, anchor at the feather tip). */
export function buildFeatherWand() {
  const c = new PixelCanvas(24, 24);
  c.line(22, 22, 11, 11, WOOD.dark);
  c.line(21, 22, 10, 11, WOOD.light);
  c.vline(10, 8, 11, INK);
  // feathers
  c.poly([[10, 9], [3, 2], [7, 10]], ROSE.base);
  c.poly([[10, 9], [8, 1], [12, 8]], PLUM.hi);
  c.poly([[10, 9], [2, 7], [8, 11]], SKY.base);
  c.line(9, 8, 4, 3, ROSE.hi);
  c.outline(INK);
  return c;
}

/** Toy basket with a feather wand sticking out (living room "play together"). */
export function buildToyBasket() {
  const W = 34, H = 30;
  const c = new PixelCanvas(W, H);
  // wand + toys peeking out
  c.line(24, 14, 29, 2, WOOD.light);
  c.poly([[29, 2], [33, 0], [31, 5]], ROSE.base);
  c.poly([[29, 2], [26, 0], [30, 4]], PLUM.hi);
  c.circle(10, 13, 4, SKY.base); c.set(9, 11, WHITE);
  c.rect(15, 9, 6, 6, GOLD.base); c.hline(15, 20, 9, GOLD.hi);
  // basket
  c.poly([[2, 14], [32, 14], [29, 29], [5, 29]], '#d9a868');
  for (let y = 16; y < 29; y += 3) c.hline(3, 30, y, '#b8844a');
  for (let x = 5; x < 31; x += 4) for (let y = 15; y < 29; y += 6) c.vline(x, y, y + 2, '#c69456');
  c.rect(1, 13, 32, 3, '#c69456');
  c.hline(1, 32, 13, '#e8c08a');
  c.outline(INK);
  return c;
}
