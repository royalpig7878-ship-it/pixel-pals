// Art for competitions, festivals and the mini-games of version 1.11.0 (expansion phase 7, ADR-52):
// the fish in the pond, race and contest obstacles, cups, and for each festival its little finds, the
// targets of its game, a market stall, decorations and prizes. Same conventions as the other art:
// ink outline, shared palette, furniture anchored bottom-centre.
import { PixelCanvas, sheet } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, TERRA, RED } from './palette.mjs';

const STEEL = { hi: '#e3e6f2', base: '#b5bbd2', shade: '#8389a8', deep: '#565b7c' };
const PUMPKIN = { hi: '#ffb35c', base: '#f08a2c', shade: '#c9651c', deep: '#9a4a16' };
const BRONZE = { hi: '#f0b48a', base: '#c97d4a', shade: '#985632', deep: '#6b3a22' };
const ICE = { hi: '#ffffff', base: '#e4f1ff', shade: '#b7d2ee', deep: '#86a8d0' };

const draw = (w, h, fn, outline = true) => {
  const c = new PixelCanvas(w, h);
  fn(c);
  if (outline) c.outline(INK);
  return c;
};
const strip = (defs, w, h, bare = []) => sheet([Object.entries(defs).map(([id, fn]) => draw(w, h, fn, !bare.includes(id)))], w, h);

// ================================================================ fish (24x16, facing right)
/** A fish shape: body, belly, tail and fins, an eye. */
function fish(c, P, { rx = 7, ry = 4, tail = 4, spots = null, stripes = null, fin = P.shade } = {}) {
  const x = 13, y = 8;
  c.poly([[x - rx + 1, y], [x - rx - tail, y - ry], [x - rx - tail + 1, y], [x - rx - tail, y + ry]], fin);
  c.poly([[x - 3, y - ry + 1], [x + 1, y - ry - 2], [x + 3, y - ry + 1]], fin);
  c.ellipse(x, y, rx, ry, P.base);
  c.ellipse(x, y + 1, rx - 1.5, Math.max(1, ry - 1.6), P.hi, (nx, ny) => ny > 0.1);
  for (const s of stripes ?? []) c.vline(x + s, y - ry + 1, y + ry - 1, P.deep);
  for (const [dx, dy] of spots ?? []) c.rect(x + dx, y + dy, 2, 1, P.deep);
  c.ellipse(x - 1, y + 1, 1.6, 1, fin);
  c.set(Math.round(x + rx - 3), y - 1, INK);
  c.set(Math.round(x + rx - 4), y - 2, WHITE);
}
const FISH = {
  minnow: (c) => fish(c, STEEL, { rx: 5, ry: 2.4, tail: 3 }),
  goldfish: (c) => fish(c, { hi: GOLD.base, base: '#ff9a3a', shade: '#ffbf5a', deep: '#d86a1c' }, { rx: 5.5, ry: 3.6, tail: 5 }),
  perch: (c) => fish(c, { hi: '#e9efb0', base: LEAF.base, shade: TERRA.base, deep: LEAF.deep }, { stripes: [-4, -1, 2] }),
  sunfish: (c) => fish(c, { hi: GOLD.hi, base: GOLD.base, shade: GOLD.shade, deep: GOLD.deep }, { rx: 6, ry: 5.4, tail: 3, spots: [[-3, -2], [0, -3]] }),
  catfish: (c) => { fish(c, { hi: '#c9b8a4', base: '#8d7a68', shade: '#6d5c4e', deep: '#54463a' }, { rx: 8, ry: 3.6 }); c.line(20, 9, 23, 11, '#6d5c4e'); c.line(20, 7, 23, 5, '#6d5c4e'); },
  koi: (c) => { fish(c, { hi: '#ffffff', base: WHITE, shade: ROSE.hi, deep: RED.base }, { rx: 7.5, ry: 4, tail: 5 }); c.ellipse(11, 6, 2.6, 1.6, RED.base); c.ellipse(16, 7, 1.6, 1.4, RED.base); },
  rain_eel: (c) => { for (let i = 0; i < 20; i++) c.rect(2 + i, Math.round(8 + Math.sin(i / 2.6) * 2.6) - 1, 1, 3, i % 5 === 0 ? SKY.hi : SKY.deep); c.circle(21, Math.round(8 + Math.sin(19 / 2.6) * 2.6), 2, SKY.deep); c.set(21, 9, WHITE); },
  frost_carp: (c) => fish(c, { hi: ICE.hi, base: ICE.shade, shade: ICE.deep, deep: PERI.shade }, { rx: 7, ry: 4.2, spots: [[-3, -1], [0, -2], [-1, 1]] }),
  blossom_carp: (c) => fish(c, { hi: '#ffe6ec', base: ROSE.hi, shade: ROSE.base, deep: ROSE.shade }, { rx: 7, ry: 4.2, spots: [[-3, -1], [1, -2]] }),
  moonfish: (c) => { fish(c, { hi: PERI.hi, base: PERI.shade, shade: PLUM.base, deep: PLUM.deep }, { rx: 5.6, ry: 5.6, tail: 4 }); c.circle(12, 7, 1.6, GOLD.hi); },
  lantern_fish: (c) => { fish(c, { hi: PLUM.hi, base: PLUM.shade, shade: PLUM.deep, deep: INK }, { rx: 7, ry: 4.6 }); c.line(17, 4, 20, 1, PLUM.hi); c.circle(21, 2, 1.6, GOLD.hi); },
  pond_king: (c) => { fish(c, { hi: GOLD.hi, base: GOLD.base, shade: RED.base, deep: GOLD.deep }, { rx: 8, ry: 5, tail: 5, stripes: [-4] }); c.poly([[14, 3], [14, 0], [16, 2], [18, 0], [19, 4]], GOLD.shade); c.set(16, 3, RED.base); },
  old_boot: (c) => { c.poly([[8, 2], [14, 2], [14, 9], [20, 10], [20, 14], [8, 14]], WOOD.mid); c.rect(8, 13, 13, 2, WOOD.deep); c.hline(8, 14, 2, WOOD.hi); for (const y of [4, 6, 8]) c.hline(12, 14, y, CREAM.shade); c.set(17, 11, WOOD.hi); },
};
export const FISH_ORDER = Object.keys(FISH);
export const buildFishSheet = () => strip(FISH, 24, 16);

// ================================================================ small game props (16x16)
const PROPS = {
  bobber: (c) => { c.circle(8, 9, 4, WHITE); c.ellipse(8, 7.5, 4, 2.8, RED.base); c.vline(8, 1, 5, WOOD.dark); c.set(6, 7, RED.hi); c.hline(5, 11, 10, STEEL.shade); },
  hook: (c) => { c.vline(9, 1, 9, STEEL.base); c.line(9, 10, 7, 12, STEEL.shade); c.line(7, 12, 4, 10, STEEL.shade); c.set(4, 9, STEEL.hi); },
  boost: (c) => { c.poly([[1, 3], [7, 8], [1, 13]], GOLD.base); c.poly([[8, 3], [14, 8], [8, 13]], GOLD.base); c.line(1, 4, 5, 8, GOLD.hi); c.line(8, 4, 12, 8, GOLD.hi); },
  cone: (c) => { c.poly([[8, 1], [12, 12], [4, 12]], PUMPKIN.base); c.rect(2, 12, 12, 2, PUMPKIN.shade); c.hline(6, 9, 7, WHITE); c.hline(5, 11, 10, WHITE); },
  mud: (c) => { c.ellipse(8, 10, 7, 3.6, WOOD.dark); c.ellipse(7, 9, 4.4, 1.8, WOOD.mid); c.set(5, 8, WOOD.hi); c.set(12, 11, WOOD.mid); },
  flag: (c) => { c.vline(3, 1, 15, WOOD.dark); for (let y = 0; y < 8; y++) for (let x = 0; x < 11; x++) c.set(4 + x, 2 + y, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? INK : WHITE); },
  mallet: (c) => { c.line(3, 14, 9, 8, WOOD.light); c.line(4, 14, 10, 8, WOOD.mid); c.poly([[5, 5], [10, 1], [15, 7], [10, 11]], ROSE.base); c.line(6, 5, 10, 2, ROSE.hi); },
  bug_green: (c) => { c.ellipse(8, 9, 5, 4.4, LEAF.base); c.circle(8, 4.6, 3, LEAF.hi); c.set(7, 4, INK); c.set(9, 4, INK); c.line(6, 2, 4, 0, INK); c.line(10, 2, 12, 0, INK); c.hline(5, 11, 9, LEAF.shade); c.hline(5, 11, 11, LEAF.shade); c.set(7, 6, INK); c.set(8, 6, INK); },
  bug_red: (c) => { c.ellipse(8, 9, 5.4, 4.6, TERRA.base); c.circle(8, 4.6, 3.2, TERRA.hi); c.set(6, 4, INK); c.set(10, 4, INK); c.line(5, 3, 7, 4, INK); c.line(11, 3, 9, 4, INK); c.vline(8, 7, 13, TERRA.deep); c.line(6, 2, 4, 0, INK); c.line(10, 2, 12, 0, INK); },
  bug_gold: (c) => { c.ellipse(8, 9, 5.4, 4.6, GOLD.base); c.circle(8, 4.6, 3.2, GOLD.hi); c.set(7, 4, INK); c.set(9, 4, INK); c.vline(8, 7, 13, GOLD.deep); c.set(5, 7, WHITE); c.line(6, 2, 4, 0, INK); c.line(10, 2, 12, 0, INK); },
  bee_friend: (c) => { c.ellipse(4, 6, 3, 2.4, '#e8f6ff'); c.ellipse(12, 6, 3, 2.4, '#e8f6ff'); c.ellipse(8, 9, 4.4, 4, GOLD.base); c.hline(5, 11, 8, INK); c.hline(5, 11, 11, INK); c.circle(8, 4.4, 2.8, GOLD.hi); c.set(7, 4, INK); c.set(9, 4, INK); c.set(6, 5, ROSE.base); c.set(10, 5, ROSE.base); },
  dizzy: (c) => { for (const [x, y] of [[3, 4], [8, 2], [13, 4]]) { c.set(x, y - 1, GOLD.base); c.hline(x - 1, x + 1, y, GOLD.base); c.set(x, y + 1, GOLD.base); } },
};
export const EVENT_PROP_ORDER = Object.keys(PROPS);
export const buildEventProps = () => strip(PROPS, 16, 16);

/** A hole in the flower bed for Whack-a-Bug (34x16): 0 the back of it, 1 the grassy rim in front. */
export function buildBugHole() {
  const back = draw(34, 16, (c) => { c.ellipse(17, 8, 15, 6.4, WOOD.mid); c.ellipse(17, 8, 12, 4.6, WOOD.deep); }, false);
  const front = draw(34, 16, (c) => {
    c.ellipse(17, 8, 15, 6.4, WOOD.mid, (nx, ny) => ny > 0.25);
    c.ellipse(17, 8, 12, 4.6, WOOD.deep, (nx, ny) => ny < 0.5 && ny > 0.25);
    for (let x = 3; x < 32; x += 4) { const y = Math.round(8 + Math.sqrt(Math.max(0, 1 - ((x - 17) / 15) ** 2)) * 6); c.vline(x, y - 3, y, LEAF.base); c.set(x + 1, y - 2, LEAF.hi); c.set(x - 1, y - 1, LEAF.shade); }
  }, false);
  return sheet([[back, front]], 34, 16);
}

// ================================================================ contest obstacles (40x40, standing on the bottom)
const OBSTACLES = {
  hurdle: (c) => { c.rect(9, 18, 3, 21, WHITE); c.rect(28, 18, 3, 21, WHITE); for (const y of [20, 28]) { c.rect(8, y, 24, 4, RED.base); for (let x = 10; x < 31; x += 8) c.rect(x, y, 4, 4, WHITE); } },
  hoop: (c) => {
    for (let a = 0; a < 80; a++) { const t = (a / 40) * Math.PI, x = 20 + Math.cos(t) * 8, y = 14 + Math.sin(t) * 12; c.rect(Math.round(x) - 1, Math.round(y) - 1, 3, 3, Math.floor(a / 8) % 2 ? GOLD.base : ROSE.base); }
    c.rect(19, 27, 3, 11, WOOD.dark); c.rect(14, 37, 13, 2, WOOD.mid);
  },
  wall: (c) => { for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) c.rect(9 + i * 6 - (r % 2 ? 3 : 0), 19 + r * 5, 5, 4, (r + i) % 2 ? TERRA.base : TERRA.hi); c.rect(6, 17, 28, 2, CREAM.base); c.outline(TERRA.deep); },
  water: (c) => { c.ellipse(20, 36, 18, 3.4, SKY.shade); c.ellipse(20, 35.5, 14, 2, SKY.base); c.hline(12, 17, 35, WHITE); c.hline(24, 28, 36, WHITE); },
  tunnel: (c) => { c.ellipse(20, 26, 18, 14, SKY.shade, (nx, ny) => ny < 0.95); c.rect(2, 26, 36, 13, SKY.shade); for (const x of [8, 16, 24, 32]) c.vline(x, 14 + Math.abs(x - 20) / 3, 38, SKY.deep); c.ellipse(9, 30, 6, 8, INK); c.rect(3, 30, 12, 9, INK); c.hline(10, 28, 14, SKY.hi); },
};
export const OBSTACLE_ORDER = Object.keys(OBSTACLES);
export const buildObstacleSheet = () => strip(OBSTACLES, 40, 40);

/** Cups (16x18): 0 an empty place, then bronze, silver, gold. */
function drawCup(level) {
  const P = [null, BRONZE, STEEL, GOLD][level];
  return draw(16, 18, (c) => {
    if (!P) { c.rect(4, 15, 8, 2, WOOD.dark); return; }
    c.rect(4, 15, 8, 2, WOOD.dark); c.rect(7, 11, 2, 4, P.shade); c.rect(5, 14, 6, 1, P.base);
    c.poly([[3, 1], [13, 1], [12, 7], [9, 11], [7, 11], [4, 7]], P.base);
    c.vline(5, 2, 7, P.hi); c.vline(11, 2, 6, P.shade); c.hline(3, 12, 1, P.hi);
    c.line(2, 2, 1, 5, P.shade); c.line(1, 5, 4, 8, P.shade); c.line(13, 2, 14, 5, P.shade); c.line(14, 5, 11, 8, P.shade);
    c.set(8, 5, WHITE); c.set(7, 5, WHITE); c.set(8, 4, WHITE);
  });
}
export const buildCupSheet = () => sheet([[0, 1, 2, 3].map(drawCup)], 16, 18);
/** The cup shelf (44x32): the best agility cup on the left, the best tricks cup on the right (frame = agility * 4 + tricks). */
export function buildCupShelfSheet() {
  const frames = [];
  for (let a = 0; a < 4; a++) for (let t = 0; t < 4; t++) {
    const c = new PixelCanvas(44, 32);
    c.rect(1, 23, 42, 5, WOOD.mid); c.hline(1, 42, 23, WOOD.hi); c.hline(1, 42, 27, WOOD.dark);
    c.poly([[6, 28], [10, 28], [6, 31]], WOOD.dark); c.poly([[34, 28], [38, 28], [38, 31]], WOOD.dark);
    c.rect(8, 25, 8, 2, GOLD.shade); c.rect(28, 25, 8, 2, GOLD.shade);
    c.outline(INK);
    if (a) c.blit(drawCup(a), 4, 6); else c.hline(8, 15, 22, WOOD.deep);
    if (t) c.blit(drawCup(t), 24, 6); else c.hline(28, 35, 22, WOOD.deep);
    frames.push(c);
  }
  return sheet([frames], 44, 32);
}

// ================================================================ festivals: little finds (16x16)
export const FESTIVAL_ORDER = ['spring', 'summer', 'halloween', 'winter', 'birthday'];
const petals = (c, x, y, r, col, mid = GOLD.base) => { for (let i = 0; i < 5; i++) c.circle(x + Math.cos(i * 1.257 - 1.57) * r, y + Math.sin(i * 1.257 - 1.57) * r, r * 0.72, col); c.circle(x, y, r * 0.5, mid); };
const present = (c, x, y, w, h, col, bow) => { c.rect(x, y + 3, w, h - 3, col.base); c.rect(x - 1, y + 2, w + 2, 3, col.hi); c.rect(x + w / 2 - 1, y + 2, 2, h - 2, bow); c.ellipse(x + w / 2 - 2.5, y + 1, 2, 1.4, bow); c.ellipse(x + w / 2 + 2, y + 1, 2, 1.4, bow); };
const balloon = (c, x, y, r, P) => { c.ellipse(x, y, r, r * 1.15, P.base); c.ellipse(x - r * 0.35, y - r * 0.4, r * 0.3, r * 0.35, P.hi); c.set(Math.round(x), Math.round(y + r * 1.2), P.shade); };
const FINDS = {
  spring: (c) => { c.vline(8, 9, 14, LEAF.shade); c.ellipse(5, 13, 2.4, 1.2, LEAF.base); c.ellipse(11, 12, 2.4, 1.2, LEAF.base); petals(c, 8, 6, 3.2, ROSE.base); },
  summer: (c) => { c.poly([[8, 14], [1, 7], [4, 2], [12, 2], [15, 7]], PEACH.base); for (const x of [4, 6, 8, 10, 12]) c.line(8, 13, x, 3, PEACH.shade); c.hline(4, 12, 2, PEACH.hi); c.rect(6, 13, 5, 2, PEACH.shade); },
  halloween: (c) => { c.poly([[1, 4], [5, 8], [1, 12]], ROSE.hi); c.poly([[15, 4], [11, 8], [15, 12]], ROSE.hi); c.circle(8, 8, 4.4, PUMPKIN.base); c.line(5, 6, 10, 11, WHITE); c.line(7, 4, 12, 9, WHITE); },
  winter: (c) => present(c, 3, 2, 10, 12, RED, GOLD.base),
  birthday: (c) => { balloon(c, 8, 5.5, 4.6, SKY); c.vline(8, 11, 15, WHITE); },
};
export const buildFestivalFinds = () => sheet([FESTIVAL_ORDER.map((id) => draw(16, 16, FINDS[id]))], 16, 16);

// ================================================================ festivals: game targets (24x24)
const flowerOf = (col, mid) => (c) => { c.vline(12, 14, 22, LEAF.shade); c.ellipse(8, 20, 3.4, 1.6, LEAF.base); c.ellipse(16, 19, 3.4, 1.6, LEAF.base); petals(c, 12, 9, 5, col, mid); };
const stem = (c) => { c.vline(12, 14, 22, LEAF.shade ?? LEAF.deep); c.ellipse(8, 20, 3, 1.4, LEAF.base); c.ellipse(16, 20, 3, 1.4, LEAF.base); };
const sled = (c, col) => { c.line(2, 21, 20, 21, WOOD.dark); c.line(20, 21, 22, 18, WOOD.dark); c.rect(3, 16, 16, 3, col); c.vline(6, 18, 21, WOOD.dark); c.vline(16, 18, 21, WOOD.dark); };
const TARGETS = {
  // four flowers that differ in shape as well as colour: rose, sunflower, bluebell (a cup), daisy (thin petals)
  flower_rose: flowerOf(ROSE.base),
  flower_gold: (c) => {
    stem(c);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; c.poly([[12 + Math.cos(a - 0.3) * 4, 9 + Math.sin(a - 0.3) * 4], [12 + Math.cos(a + 0.3) * 4, 9 + Math.sin(a + 0.3) * 4], [12 + Math.cos(a) * 9, 9 + Math.sin(a) * 8.6]], GOLD.base); }
    c.circle(12, 9, 4.2, WOOD.dark); c.set(10, 8, WOOD.light); c.set(13, 7, WOOD.light); c.set(12, 11, WOOD.light);
  },
  flower_sky: (c) => { stem(c); c.poly([[5, 2], [9, 6], [12, 1], [15, 6], [19, 2], [18, 11], [15, 15], [9, 15], [6, 11]], SKY.shade); c.vline(9, 7, 12, SKY.hi); c.vline(12, 5, 13, SKY.deep); c.vline(15, 7, 12, SKY.deep); },
  flower_white: (c) => {
    stem(c);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; c.line(12, 9, Math.round(12 + Math.cos(a) * 8), Math.round(9 + Math.sin(a) * 7.6), WHITE); c.circle(12 + Math.cos(a) * 6.5, 9 + Math.sin(a) * 6.2, 1.5, WHITE); }
    c.circle(12, 9, 2.4, GOLD.base);
  },
  swim_ring: (c) => { c.circle(12, 12, 9, RED.base); for (const [x, y] of [[12, 4], [12, 20], [4, 12], [20, 12]]) c.circle(x, y, 2.6, WHITE); for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if ((x - 12) ** 2 + (y - 12) ** 2 <= 17) c.clear(x, y); },
  beach_ball: (c) => { c.circle(12, 12, 9, WHITE); c.ellipse(7, 12, 3, 8, SKY.base); c.ellipse(17, 12, 3, 8, RED.base); c.ellipse(12, 12, 1.6, 8.6, GOLD.base); c.set(8, 6, WHITE); },
  golden_duck: (c) => { c.ellipse(11, 16, 8, 5, GOLD.base); c.circle(16, 8, 4.6, GOLD.base); c.poly([[20, 8], [23, 9], [20, 11]], PUMPKIN.base); c.set(17, 7, INK); c.ellipse(9, 15, 4, 2.4, GOLD.shade); c.set(14, 5, WHITE); },
  picnic: (c) => { c.rect(4, 12, 16, 9, WOOD.light); for (let x = 5; x < 20; x += 4) c.vline(x, 12, 20, WOOD.mid); c.hline(4, 19, 16, WOOD.mid); c.poly([[3, 12], [21, 12], [18, 9], [6, 9]], RED.base); c.set(9, 10, WHITE); c.set(14, 10, WHITE); for (let a = 0; a < 20; a++) c.set(Math.round(12 + Math.cos(Math.PI + (a / 19) * Math.PI) * 6), Math.round(9 + Math.sin(Math.PI + (a / 19) * Math.PI) * 6), WOOD.dark); },
  ghost: (c) => { c.ellipse(12, 10, 7, 8, WHITE); c.rect(5, 10, 15, 9, WHITE); for (const x of [6, 11, 16]) c.poly([[x - 1, 19], [x + 3, 19], [x + 1, 22]], WHITE); c.ellipse(9.5, 9, 1.2, 1.8, INK); c.ellipse(14.5, 9, 1.2, 1.8, INK); c.ellipse(12, 13.5, 1.6, 1.4, INK); c.vline(18, 9, 17, '#dfe4f2'); c.set(8, 12, ROSE.hi); c.set(16, 12, ROSE.hi); },
  bat: (c) => { c.poly([[12, 9], [1, 5], [4, 12], [7, 11], [9, 15]], PLUM.shade); c.poly([[12, 9], [23, 5], [20, 12], [17, 11], [15, 15]], PLUM.shade); c.ellipse(12, 12, 3.6, 4.4, PLUM.base); c.poly([[9, 9], [9, 5], [12, 8]], PLUM.base); c.poly([[15, 9], [15, 5], [12, 8]], PLUM.base); c.set(11, 11, GOLD.hi); c.set(13, 11, GOLD.hi); c.set(11, 14, WHITE); c.set(13, 14, WHITE); },
  kitten: (c) => { c.ellipse(12, 16, 6, 5.6, '#3f3a52'); c.circle(12, 9, 5, '#3f3a52'); c.poly([[7, 7], [7, 2], [11, 5]], '#3f3a52'); c.poly([[17, 7], [17, 2], [13, 5]], '#3f3a52'); c.set(10, 9, MINT.base); c.set(14, 9, MINT.base); c.set(12, 11, ROSE.base); c.ellipse(12, 17, 2.6, 3, '#6a6382'); },
  sled_red: (c) => { sled(c, RED.base); c.circle(11, 8, 4, PEACH.hi); c.rect(7, 11, 9, 5, SKY.shade); c.ellipse(11, 5, 4.4, 2.4, RED.base); c.set(12, 8, INK); c.set(14, 8, INK); c.circle(8, 3, 1.4, WHITE); },
  sled_present: (c) => { sled(c, MINT.shade); present(c, 6, 4, 11, 12, GOLD, RED.base); },
  penguin: (c) => { c.ellipse(12, 13, 6, 8, '#3a4666'); c.ellipse(12, 15, 4, 5.4, WHITE); c.circle(12, 6, 4, '#3a4666'); c.set(10, 6, WHITE); c.set(14, 6, WHITE); c.poly([[11, 7], [14, 7], [12, 9]], PUMPKIN.base); c.ellipse(9, 21, 2, 1, PUMPKIN.base); c.ellipse(15, 21, 2, 1, PUMPKIN.base); },
  balloon_rose: (c) => { balloon(c, 12, 9, 7.6, ROSE); c.vline(12, 18, 23, WHITE); },
  balloon_sky: (c) => { balloon(c, 12, 9, 7.6, SKY); c.vline(12, 18, 23, WHITE); },
  balloon_gift: (c) => { balloon(c, 12, 6, 6, GOLD); c.vline(12, 13, 15, WHITE); present(c, 8, 13, 8, 9, PLUM, GOLD.hi); },
  balloon_cake: (c) => { balloon(c, 12, 5, 5, MINT); c.vline(12, 11, 13, WHITE); c.rect(5, 17, 14, 5, ROSE.base); c.rect(5, 15, 14, 3, WHITE); c.vline(9, 12, 14, SKY.base); c.vline(15, 12, 14, GOLD.base); },
  pumpkin: (c) => { c.ellipse(12, 16, 10, 7, PUMPKIN.shade); c.ellipse(11, 15, 9, 6, PUMPKIN.base); for (const x of [7, 12, 17]) c.vline(x, 11, 20, PUMPKIN.shade); c.rect(11, 6, 2, 4, LEAF.deep); c.poly([[7, 15], [10, 15], [8, 13]], INK); c.poly([[14, 15], [17, 15], [15, 13]], INK); c.hline(8, 16, 18, INK); },
  water_balloon: (c) => { c.ellipse(12, 13, 5, 6, SKY.shade); c.ellipse(10, 11, 1.6, 2, SKY.hi); c.rect(11, 6, 3, 2, SKY.deep); },
  snowball: (c) => { c.circle(12, 12, 5.4, ICE.base); c.ellipse(13, 14, 3, 2.4, ICE.shade); c.circle(10, 10, 1.6, ICE.hi); },
  splash: (c) => { for (let a = 0; a < 10; a++) c.line(12, 12, Math.round(12 + Math.cos(a * 0.628) * 10), Math.round(12 + Math.sin(a * 0.628) * 10), a % 2 ? SKY.base : SKY.hi); c.circle(12, 12, 4, SKY.hi); },
  poof: (c) => { for (const [x, y, r] of [[7, 12, 4], [16, 11, 4.6], [12, 7, 4], [12, 16, 4]]) c.circle(x, y, r, ICE.base); c.circle(12, 12, 3, ICE.hi); },
};
export const TARGET_ORDER = Object.keys(TARGETS);
export const buildFestivalTargets = () => strip(TARGETS, 24, 24, ['splash', 'poof']);

// ================================================================ festivals: the stall and the decorations
/** What each festival looks like: awning, bunting, and the sign over the counter. */
const THEME = {
  spring: { a: ROSE.hi, b: WHITE, wood: WOOD, sign: FINDS.spring, goods: [ROSE.base, GOLD.base, PERI.base] },
  summer: { a: SKY.base, b: WHITE, wood: WOOD, sign: FINDS.summer, goods: [PEACH.base, SKY.shade, GOLD.base] },
  halloween: { a: PUMPKIN.base, b: PLUM.shade, wood: { hi: '#7a6a80', light: '#5e5068', mid: '#4d4058', dark: '#3a2f46' }, sign: FINDS.halloween, goods: [PUMPKIN.base, PLUM.hi, MINT.base] },
  winter: { a: RED.base, b: WHITE, wood: WOOD, sign: FINDS.winter, goods: [MINT.shade, RED.base, GOLD.base] },
  birthday: { a: GOLD.base, b: PERI.base, wood: WOOD, sign: FINDS.birthday, goods: [ROSE.base, SKY.base, MINT.base] },
};
/** The festival stall (56x60), one frame per festival. */
function drawStall(id) {
  const T = THEME[id], W = T.wood;
  const c = new PixelCanvas(56, 60);
  c.rect(6, 14, 3, 44, W.dark); c.rect(47, 14, 3, 44, W.dark);
  c.rect(9, 20, 38, 16, id === 'halloween' ? '#2f2640' : '#7a5238');
  c.rect(4, 36, 48, 4, W.light); c.hline(4, 51, 36, W.hi);
  c.rect(6, 40, 44, 18, W.mid);
  for (const y of [45, 51]) c.hline(6, 49, y, W.dark);
  // the awning, scalloped
  for (let i = 0; i < 8; i++) { const col = i % 2 ? T.b : T.a; c.rect(2 + i * 6.5 | 0, 6, 7, 10, col); c.ellipse(5 + i * 6.5, 16, 3.2, 3, col); }
  c.rect(4, 4, 48, 3, W.light);
  // goods on the counter
  T.goods.forEach((col, i) => { c.ellipse(14 + i * 13, 33, 4, 3.2, col); c.set(12 + i * 13, 31, WHITE); });
  c.outline(INK);
  const sign = draw(16, 16, T.sign);
  c.rect(19, 41, 18, 16, CREAM.base); c.strokeRect(19, 41, 18, 16, W.dark);
  c.blit(sign, 20, 41);
  return c;
}
export const buildStallSheet = () => sheet([FESTIVAL_ORDER.map(drawStall)], 56, 60);

/** Over every door (40x18), one frame per festival. */
const DOOR = {
  spring: (c) => { for (let x = 0; x < 40; x++) c.set(x, Math.round(3 + Math.sin((x / 39) * Math.PI) * 5), LEAF.shade); for (let i = 0; i < 6; i++) { const x = 4 + i * 6.4, y = 4 + Math.sin((x / 39) * Math.PI) * 5; petals(c, x, y, 2.2, [ROSE.base, WHITE, PERI.base][i % 3]); } c.poly([[17, 11], [23, 11], [20, 17]], MINT.base); },
  summer: (c) => { for (let x = 0; x < 40; x++) c.set(x, Math.round(2 + Math.sin((x / 39) * Math.PI) * 5), WOOD.mid); for (let i = 0; i < 5; i++) { const x = 5 + i * 7.5, y = Math.round(3 + Math.sin((x / 39) * Math.PI) * 5); if (i % 2) c.circle(x, y + 3, 2.6, PEACH.base); else c.poly([[x, y], [x + 1.5, y + 3], [x + 4, y + 3.5], [x + 2, y + 5], [x + 2.6, y + 8], [x, y + 6], [x - 2.6, y + 8], [x - 2, y + 5], [x - 4, y + 3.5], [x - 1.5, y + 3]], GOLD.base); } },
  halloween: (c) => { for (const x of [0, 10, 20, 30, 39]) c.line(20, 0, x, 14, '#d8d4e4'); for (const r of [5, 10]) for (let a = 0; a <= 24; a++) c.set(Math.round(20 + Math.cos((a / 24) * Math.PI) * r * 1.7), Math.round(Math.sin((a / 24) * Math.PI) * r), '#d8d4e4'); c.vline(29, 8, 13, WHITE); c.circle(29, 14, 2.4, INK); c.set(28, 14, RED.base); c.set(30, 14, RED.base); },
  winter: (c) => { for (let x = 0; x < 40; x++) { const y = Math.round(2 + Math.abs(Math.sin((x / 39) * Math.PI * 2)) * 6); c.set(x, y, LEAF.deep); c.set(x, y + 1, LEAF.shade); } [2, 8, 14, 20, 26, 32, 37].forEach((x, i) => { const y = Math.round(4 + Math.abs(Math.sin((x / 39) * Math.PI * 2)) * 6); c.ellipse(x, y + 1, 1.6, 2.2, [RED.base, GOLD.base, SKY.base, MINT.base][i % 4]); }); },
  birthday: (c) => { c.hline(1, 38, 2, WHITE); for (let i = 0; i < 6; i++) c.poly([[2 + i * 6.3, 3], [7.4 + i * 6.3, 3], [4.7 + i * 6.3, 10]], [ROSE.base, GOLD.base, SKY.base][i % 3]); balloon(c, 5, 11, 3.6, RED); balloon(c, 35, 11, 3.6, PERI); },
};
export const buildFestivalDoors = () => sheet([FESTIVAL_ORDER.map((id) => draw(40, 18, DOOR[id], id !== 'halloween'))], 40, 18);

/** In the garden, by the fence (44x36), one frame per festival. */
const YARD = {
  spring: (c) => { c.rect(4, 22, 36, 12, WOOD.light); c.hline(4, 39, 22, WOOD.hi); c.vline(16, 22, 33, WOOD.mid); c.vline(28, 22, 33, WOOD.mid); [[9, 16, ROSE.base], [17, 12, WHITE], [25, 15, PERI.base], [34, 13, GOLD.base], [13, 20, GOLD.base], [30, 20, ROSE.base]].forEach(([x, y, col]) => { c.vline(x, y, 22, LEAF.shade); petals(c, x, y, 3, col, col === GOLD.base ? TERRA.base : GOLD.base); }); },
  summer: (c) => { c.ellipse(22, 28, 20, 7, SKY.shade); c.ellipse(22, 25, 20, 6, RED.base); c.ellipse(22, 24, 16, 4.4, SKY.base); c.hline(12, 20, 23, WHITE); c.hline(26, 31, 25, WHITE); for (let x = 5; x < 40; x += 8) c.rect(x, 28, 4, 3, WHITE); c.circle(30, 20, 4, GOLD.base); c.set(31, 19, INK); c.poly([[34, 20], [37, 21], [34, 22]], PUMPKIN.base); },
  halloween: (c) => { c.ellipse(13, 26, 11, 8, PUMPKIN.base); for (const x of [8, 13, 18]) c.vline(x, 20, 32, PUMPKIN.shade); c.poly([[7, 25], [11, 25], [9, 22]], GOLD.hi); c.poly([[15, 25], [19, 25], [17, 22]], GOLD.hi); c.poly([[7, 28], [19, 28], [16, 31], [10, 31]], GOLD.hi); c.rect(12, 15, 2, 4, LEAF.deep); c.poly([[27, 34], [27, 14], [33, 8], [39, 14], [39, 34]], STEEL.shade); c.hline(30, 36, 16, STEEL.deep); c.hline(30, 36, 19, STEEL.deep); c.hline(30, 34, 22, STEEL.deep); },
  winter: (c) => { c.poly([[14, 2], [24, 14], [20, 14], [27, 24], [1, 24], [8, 14], [4, 14]], LEAF.shade); c.rect(12, 24, 4, 6, WOOD.dark); for (const [x, y, col] of [[14, 8, RED.base], [10, 14, GOLD.base], [18, 13, SKY.base], [7, 21, RED.base], [14, 20, GOLD.base], [21, 21, MINT.hi]]) c.circle(x, y, 1.3, col); c.poly([[14, 0], [15, 2], [17, 2], [15.5, 4], [14, 6], [12.5, 4], [11, 2], [13, 2]], GOLD.base); present(c, 23, 21, 9, 12, RED, WHITE); present(c, 33, 25, 8, 8, SKY, GOLD.base); c.hline(6, 9, 18, WHITE); c.hline(17, 20, 17, WHITE); },
  birthday: (c) => { c.rect(6, 24, 32, 10, WHITE); for (let x = 6; x < 38; x += 6) c.rect(x, 24, 3, 10, ROSE.hi); c.rect(4, 22, 36, 3, ROSE.base); c.rect(14, 13, 16, 9, PEACH.hi); c.rect(14, 12, 16, 3, WHITE); for (const x of [17, 22, 27]) { c.vline(x, 8, 11, SKY.base); c.set(x, 7, PUMPKIN.base); } balloon(c, 7, 8, 4.6, SKY); c.vline(7, 14, 22, WHITE); balloon(c, 37, 7, 4.6, GOLD); c.vline(37, 13, 22, WHITE); },
};
export const buildFestivalYard = () => sheet([FESTIVAL_ORDER.map((id) => draw(44, 36, YARD[id]))], 44, 36);

// ================================================================ prizes: furniture
/** A flower arch (56x64): spring. */
export const buildFlowerArch = () => draw(56, 64, (c) => {
  for (const x of [6, 47]) { c.rect(x, 22, 3, 41, WHITE); for (let y = 26; y < 62; y += 6) { c.ellipse(x + 1, y, 3, 1.8, LEAF.base); c.set(x - 1, y - 1, LEAF.hi); } }
  for (let a = 0; a <= 60; a++) { const t = Math.PI + (a / 60) * Math.PI; c.rect(Math.round(28 + Math.cos(t) * 21) - 1, Math.round(24 + Math.sin(t) * 19) - 1, 3, 3, LEAF.shade); }
  for (let i = 0; i <= 10; i++) { const t = Math.PI + (i / 10) * Math.PI; petals(c, 28 + Math.cos(t) * 21, 24 + Math.sin(t) * 19, 3, [ROSE.base, WHITE, PERI.base, PEACH.base][i % 4]); }
  petals(c, 7, 34, 2.4, ROSE.base); petals(c, 48, 42, 2.4, PERI.base); petals(c, 8, 50, 2.4, WHITE);
});
/** A beach parasol with a towel (56x58): summer. */
export const buildParasol = () => draw(56, 58, (c) => {
  c.poly([[24, 54], [52, 54], [46, 48], [20, 48]], SKY.base); for (const x of [26, 34, 42]) c.poly([[x, 54], [x + 3, 54], [x, 48], [x - 3, 48]], WHITE);
  c.rect(18, 14, 2, 42, WOOD.light);
  c.ellipse(19, 18, 18, 14, RED.base, (nx, ny) => ny < 0.05);
  for (const k of [-0.55, 0.15]) c.ellipse(19 + k * 14, 18, 3.4, 13, WHITE, (nx, ny) => ny < 0.05);
  c.hline(1, 37, 18, RED.shade); c.circle(19, 3, 1.4, GOLD.base);
  c.circle(42, 45, 4, GOLD.base); c.vline(42, 42, 48, RED.base);
});
/** A friendly ghost lamp (26x36): 0 lit, 1 dark. */
function drawGhostLamp(on) {
  return draw(26, 36, (c) => {
    const P = on ? { base: '#fff6d8', shade: '#ffe08a' } : { base: '#d6d9e8', shade: '#b2b7cc' };
    c.ellipse(13, 13, 9, 11, P.base); c.rect(4, 13, 19, 14, P.base);
    for (const x of [5, 11, 17]) c.poly([[x - 1, 27], [x + 5, 27], [x + 2, 31]], P.base);
    c.vline(21, 12, 26, P.shade); c.vline(20, 14, 26, P.shade);
    c.ellipse(10, 12, 1.6, 2.4, INK); c.ellipse(16, 12, 1.6, 2.4, INK); c.ellipse(13, 17, 2, 1.4, INK); c.set(8, 16, ROSE.base); c.set(18, 16, ROSE.base);
    c.rect(6, 32, 14, 3, PLUM.shade);
  });
}
export const buildGhostLampSheet = () => sheet([[drawGhostLamp(true), drawGhostLamp(false)]], 26, 36);
/** A decorated tree (48x70): 0 lights on, 1 off. */
function drawFestiveTree(on) {
  return draw(48, 70, (c) => {
    c.rect(21, 58, 6, 6, WOOD.dark); c.rect(15, 62, 18, 7, RED.base); c.hline(15, 32, 62, RED.hi);
    [[24, 6, 11, 18], [24, 16, 15, 34], [24, 28, 19, 48], [24, 40, 22, 59]].forEach(([x, top, w, bottom]) => { c.poly([[x, top], [x + w, bottom], [x - w, bottom]], LEAF.shade); c.poly([[x, top], [x - 2, bottom], [x - w, bottom]], LEAF.base); c.hline(x - w + 1, x + w - 1, bottom, LEAF.deep); });
    const cols = on ? [GOLD.hi, '#ff9aa6', '#a8e4ff', '#c8f2cf'] : [GOLD.deep, RED.deep, SKY.deep, MINT.deep];
    [[20, 15], [27, 17], [17, 27], [24, 30], [31, 32], [12, 41], [21, 43], [29, 45], [36, 46], [9, 54], [18, 56], [27, 55], [38, 56]].forEach(([x, y], i) => c.circle(x, y, 1.4, cols[i % 4]));
    c.poly([[24, 0], [26, 4], [30, 4], [27, 7], [28, 11], [24, 8], [20, 11], [21, 7], [18, 4], [22, 4]], on ? GOLD.hi : GOLD.shade);
  });
}
export const buildFestiveTreeSheet = () => sheet([[drawFestiveTree(true), drawFestiveTree(false)]], 48, 70);
/** A bunch of balloons on a weight (34x66): birthday. */
export const buildBalloonBunch = () => draw(34, 66, (c) => {
  for (const [x, y] of [[8, 20], [17, 12], [26, 19], [13, 28], [22, 29]]) c.line(x, y + 6, 17, 56, WHITE);
  balloon(c, 8, 18, 6.4, ROSE); balloon(c, 26, 17, 6.4, SKY); balloon(c, 12, 27, 6, MINT); balloon(c, 23, 28, 6, PLUM); balloon(c, 17, 9, 7, GOLD);
  present(c, 11, 53, 12, 11, RED, GOLD.base);
});

// ================================================================ icons (16x16, after every other icon in ui/food.png)
export const EVENT_ICONS = {
  game_fishing: (c) => { c.line(2, 14, 11, 2, WOOD.mid); c.line(3, 14, 12, 2, WOOD.dark); c.vline(12, 3, 8, WHITE); c.ellipse(11, 11, 3.6, 2.2, SKY.shade); c.poly([[8, 11], [5, 9], [5, 13]], SKY.shade); c.set(13, 10, INK); },
  game_whack: (c) => PROPS.mallet(c),
  game_racing: (c) => PROPS.flag(c),
  game_agility: (c) => { c.rect(2, 5, 2, 10, WHITE); c.rect(12, 5, 2, 10, WHITE); for (const y of [6, 10]) { c.rect(1, y, 14, 2, RED.base); c.rect(5, y, 2, 2, WHITE); c.rect(10, y, 2, 2, WHITE); } },
  game_tricks: (c) => { c.poly([[8, 0], [10, 5], [15, 5], [11, 8], [12, 13], [8, 10], [4, 13], [5, 8], [1, 5], [6, 5]], GOLD.base); c.set(8, 5, WHITE); c.rect(3, 13, 10, 2, PLUM.base); },
};
