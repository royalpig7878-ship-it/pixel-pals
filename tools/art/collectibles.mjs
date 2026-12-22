// Art for evolution and collectibles (version 1.10.0, expansion phase 6, ADR-51): the new garden
// treasures, the rare seeds and what they grow into, the mystery egg item, and the decorations a
// finished treasure set gives. Same conventions as the other art: 16x16 icons outlined in ink,
// furniture anchored bottom-centre.
import { PixelCanvas, sheet } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, RED } from './palette.mjs';

const STONE = { hi: '#e4dfe6', base: '#b4abb8', shade: '#8a8092', deep: '#62596a' };
const TIN = { hi: '#eef1f8', base: '#bfc6d8', shade: '#8d95ad', deep: '#5d647e' };

function seedPacket(c, picture, col) {
  c.rect(3, 2, 10, 13, CREAM.base); c.rect(3, 2, 10, 4, col); c.hline(3, 12, 2, GOLD.hi); c.vline(12, 6, 14, CREAM.shade);
  picture(c);
}

/** Item icons, appended after every other icon in ui/food.png so nothing else moves (garden.json and items.json "icon"). */
export const COLLECTIBLE_ICONS = {
  wooden_top(c) {
    c.poly([[3, 6], [13, 6], [8, 14]], WOOD.light); c.hline(3, 13, 6, WOOD.hi); c.poly([[5, 8], [11, 8], [8, 12]], RED.base);
    c.rect(7, 2, 2, 4, WOOD.dark); c.set(6, 7, WHITE);
  },
  faded_duck(c) {
    c.ellipse(8, 11, 6, 3.6, '#f2e2a0'); c.circle(11, 6, 3, '#f2e2a0'); c.poly([[13, 6], [16, 7], [13, 8]], '#e8b070');
    c.set(12, 5, INK); c.ellipse(7, 10.5, 3, 1.6, '#e0cc84'); c.set(5, 9, WHITE);
  },
  tin_robot(c) {
    c.rect(4, 6, 8, 7, TIN.base); c.rect(5, 2, 6, 4, TIN.base); c.vline(8, 0, 1, TIN.deep); c.set(8, 0, RED.base);
    c.set(6, 3, SKY.base); c.set(9, 3, SKY.base); c.hline(6, 9, 4, TIN.deep);
    c.rect(6, 8, 4, 3, TIN.shade); c.set(7, 9, GOLD.base); c.rect(4, 13, 2, 2, TIN.deep); c.rect(10, 13, 2, 2, TIN.deep);
    c.vline(12, 7, 9, GOLD.shade); c.set(13, 8, GOLD.shade); c.set(5, 7, TIN.hi);
  },
  fern_fossil(c) {
    c.ellipse(8, 8.5, 6.5, 6, STONE.base); c.ellipse(9, 10, 5, 4, STONE.shade, (nx, ny) => ny > 0.4);
    c.line(4, 13, 12, 4, STONE.deep);
    for (let i = 0; i < 4; i++) { const x = 5 + i * 2, y = 12 - i * 2; c.line(x, y, x - 2, y - 2, STONE.deep); c.line(x, y, x + 2, y + 1, STONE.deep); }
    c.set(4, 5, STONE.hi);
  },
  trilobite(c) {
    c.ellipse(8, 8.5, 4.5, 6.5, '#c4a982'); c.ellipse(8, 4, 4, 2.2, '#a88c64');
    for (let y = 6; y <= 13; y += 2) c.hline(4, 12, y, '#8a7050');
    c.vline(8, 3, 14, '#d8c09a'); c.set(6, 3, INK); c.set(10, 3, INK);
  },
  amethyst(c) {
    c.poly([[3, 14], [5, 6], [8, 2], [11, 6], [13, 14]], PLUM.base);
    c.poly([[8, 2], [11, 6], [10, 14], [8, 14]], PLUM.shade); c.line(6, 6, 6, 12, PLUM.hi); c.set(7, 4, '#e0c8f2');
    c.hline(3, 13, 14, PLUM.deep);
  },
  rose_quartz(c) {
    c.poly([[3, 10], [6, 3], [11, 2], [14, 8], [11, 14], [5, 14]], ROSE.hi);
    c.poly([[11, 2], [14, 8], [11, 14], [9, 8]], ROSE.base); c.line(5, 9, 8, 4, WHITE); c.set(12, 6, ROSE.shade);
  },
  moon_crystal(c) {
    c.poly([[6, 15], [4, 7], [8, 1], [12, 7], [10, 15]], SKY.hi); c.poly([[8, 1], [12, 7], [10, 15], [8, 15]], SKY.base);
    c.line(6, 7, 7, 12, WHITE); c.set(8, 4, WHITE);
    c.set(2, 3, GOLD.hi); c.set(14, 5, GOLD.hi); c.set(13, 13, WHITE);
  },
  silver_coin(c) {
    c.circle(8, 8.5, 6, TIN.shade); c.circle(8, 8.5, 4.6, TIN.base); c.circle(8, 8.5, 2.2, TIN.shade);
    c.set(8, 8, TIN.hi); c.set(5, 5, WHITE); c.set(6, 5, WHITE); c.set(11, 12, TIN.deep);
  },
  sunflower_seeds: (c) => seedPacket(c, (d) => {
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; d.set(8 + Math.round(Math.cos(a) * 3), 10 + Math.round(Math.sin(a) * 3), GOLD.base); }
    d.circle(8, 10, 1.6, WOOD.dark);
  }, GOLD.shade),
  glimmer_seeds: (c) => seedPacket(c, (d) => {
    d.poly([[5, 13], [8, 7], [11, 13]], PERI.hi); d.set(8, 13, GOLD.hi); d.set(5, 8, WHITE); d.set(11, 9, WHITE);
  }, PERI.deep),
  sunflower_hearts(c) {
    c.ellipse(8, 11, 6, 3.6, WOOD.light); c.hline(3, 13, 11, WOOD.mid);
    for (const [x, y] of [[5, 8], [8, 7], [11, 8], [6, 10], [10, 10], [8, 9]]) { c.ellipse(x, y, 1.4, 1, '#5c4a3a'); c.set(x, y, '#e8dcc0'); }
  },
  glimmer_pod(c) {
    c.poly([[3, 12], [8, 2], [13, 12]], PERI.base); c.poly([[8, 2], [13, 12], [8, 12]], PERI.shade);
    c.ellipse(8, 12.5, 5, 1.6, PERI.deep); c.circle(8, 13, 1.2, GOLD.base); c.line(6, 6, 5, 9, PERI.hi);
    c.set(2, 4, WHITE); c.set(14, 6, GOLD.hi);
  },
  mystery_egg(c) {
    c.ellipse(8, 9, 5.2, 6.4, '#f1e6cf'); c.ellipse(9.5, 10.5, 3.5, 4.4, '#d6c4a2', (nx, ny) => nx + ny > 0.6);
    c.hline(4, 12, 9, PLUM.hi); c.hline(5, 11, 10, '#5fc0d8');
    c.hline(7, 9, 4, PLUM.base); c.set(10, 5, PLUM.base); c.set(9, 6, PLUM.base); c.set(8, 7, PLUM.base);
    c.set(6, 5, WHITE);
  },
};

// ---------------------------------------------------------------- set-reward decorations
/** Nature Walk set: a frame with a pressed leaf, a feather and a clover (30x26, wall). */
export function buildNatureFrame() {
  const c = new PixelCanvas(30, 26);
  c.rect(0, 0, 30, 26, WOOD.mid); c.rect(2, 2, 26, 22, CREAM.base); c.hline(0, 29, 0, WOOD.hi); c.hline(0, 29, 25, WOOD.dark);
  // the leaf
  c.ellipse(9, 12, 4, 7, LEAF.base); c.line(9, 6, 9, 20, LEAF.shade); for (const y of [9, 12, 15]) { c.line(9, y, 6, y - 2, LEAF.shade); c.line(9, y, 12, y - 2, LEAF.shade); }
  // the feather
  c.line(22, 4, 17, 20, SKY.deep); c.poly([[22, 4], [19, 7], [17, 16], [19, 17], [22, 9]], SKY.base); c.line(21, 6, 18, 14, SKY.hi);
  // the clover
  for (const [x, y] of [[14, 19], [16, 19], [15, 18], [15, 20]]) c.set(x, y, LEAF.hi);
  c.set(15, 21, LEAF.shade); c.set(15, 22, LEAF.shade);
  c.outline(INK);
  return c;
}

/** Lost Toys set: a wooden rocking horse (40x34, floor). */
export function buildRockingHorse() {
  const c = new PixelCanvas(40, 34);
  // rockers
  for (let x = 2; x < 38; x++) { const y = Math.round(30 - Math.cos(((x - 20) / 20) * 1.2) * 3); c.rect(x, y, 1, 2, WOOD.dark); }
  for (const x of [10, 27]) c.line(x, 22, x - 2, 28, WOOD.mid);
  for (const x of [12, 29]) c.line(x, 22, x + 1, 28, WOOD.mid);
  // body, neck, head
  c.ellipse(20, 18, 11, 5, '#f3eee4'); c.ellipse(20, 20, 10, 3, '#dcd2c2', (nx, ny) => ny > 0.3);
  c.poly([[27, 17], [30, 7], [34, 8], [32, 18]], '#f3eee4'); c.ellipse(34, 9, 4, 3, '#f3eee4');
  c.set(34, 8, INK); c.ellipse(37, 10, 1.6, 1.2, ROSE.hi);
  // mane, saddle, tail
  for (let i = 0; i < 6; i++) c.set(28 + Math.round(i * 0.4), 8 + i * 2, RED.base);
  c.rect(14, 13, 9, 4, RED.base); c.hline(14, 22, 13, RED.hi);
  c.poly([[9, 16], [4, 22], [7, 22], [10, 18]], WOOD.light);
  // spots
  for (const [x, y] of [[13, 19], [23, 19], [18, 21]]) c.set(x, y, '#9a8ab0');
  c.outline(INK);
  return c;
}

/** Fossils set: a glass case with a skull, a shell and a tooth (34x44, floor). */
export function buildFossilDisplay() {
  const c = new PixelCanvas(34, 44);
  c.rect(2, 26, 30, 18, WOOD.mid); c.hline(2, 31, 26, WOOD.hi); c.rect(5, 30, 24, 10, WOOD.dark); c.rect(6, 31, 22, 8, WOOD.light);
  // the glass case
  c.rect(3, 4, 28, 22, '#d6f1ffcc'); c.rect(3, 2, 28, 3, WOOD.dark);
  c.line(5, 8, 9, 4, '#ffffff'); c.line(5, 12, 12, 5, '#ffffff99');
  // a little dino skull, a fossil shell and a tooth on a stand
  c.ellipse(13, 21, 6, 3.6, '#efe6d2'); c.poly([[18, 19], [24, 21], [18, 23]], '#efe6d2'); c.circle(12, 20, 1.2, INK); c.hline(18, 23, 22, '#c8b89a');
  c.circle(25, 13, 3.4, '#c4a982'); c.circle(25, 13, 2, '#a88c64'); c.set(25, 13, '#8a7050');
  c.poly([[8, 9], [11, 9], [9.5, 15]], CREAM.base); c.rect(7, 15, 5, 1, WOOD.dark);
  c.rect(3, 25, 28, 1, WOOD.dark);
  c.outline(INK);
  return c;
}

/** Crystals set: a lamp made of one big glowing crystal (22x44 frames: on, off; floor). */
export function buildCrystalLampSheet() {
  const frame = (on) => {
    const c = new PixelCanvas(22, 44);
    c.rect(5, 38, 12, 5, STONE.shade); c.hline(5, 16, 38, STONE.base); c.rect(7, 35, 8, 3, STONE.base);
    const lit = on ? { hi: '#ffffff', base: SKY.hi, shade: SKY.base } : { hi: SKY.hi, base: SKY.base, shade: SKY.shade };
    c.poly([[6, 35], [4, 20], [11, 3], [18, 20], [16, 35]], lit.base);
    c.poly([[11, 3], [18, 20], [16, 35], [11, 35]], lit.shade);
    c.line(7, 20, 9, 30, lit.hi); c.line(10, 8, 8, 16, lit.hi);
    c.poly([[3, 35], [2, 27], [6, 33]], lit.base); c.poly([[19, 35], [20, 26], [16, 33]], lit.shade);
    if (on) for (const [x, y] of [[11, 14], [13, 22], [9, 27]]) c.set(x, y, GOLD.hi);
    c.outline(INK);
    if (on) for (const [x, y] of [[1, 12], [20, 8], [3, 2]]) c.set(x, y, '#ffffffcc');
    return c;
  };
  return sheet([[frame(true), frame(false)]], 22, 44, 2);
}

/** Buried Treasure set: an open chest of gold (40x30, floor). */
export function buildTreasureChest() {
  const c = new PixelCanvas(40, 30);
  // the lid, open and leaning back
  c.poly([[5, 12], [7, 2], [33, 2], [35, 12]], WOOD.mid); c.hline(7, 33, 2, WOOD.hi); c.rect(8, 4, 24, 6, WOOD.dark);
  // coins and gems spilling over
  c.ellipse(20, 13, 15, 4, GOLD.base);
  for (const [x, y] of [[9, 12], [14, 11], [19, 10], [25, 11], [30, 12], [12, 14], [27, 14]]) { c.circle(x, y, 1.6, GOLD.shade); c.set(x - 1, y - 1, GOLD.hi); }
  c.set(17, 12, RED.base); c.set(23, 12, SKY.base); c.set(22, 11, MINT.base); c.set(16, 11, '#ffffff');
  // the box
  c.rect(4, 14, 32, 14, WOOD.light); c.hline(4, 35, 14, WOOD.hi); c.hline(4, 35, 27, WOOD.dark);
  for (const x of [4, 33]) c.rect(x, 14, 3, 14, GOLD.shade);
  c.rect(4, 19, 32, 2, GOLD.shade); c.rect(18, 18, 4, 5, GOLD.base); c.set(19, 20, INK); c.set(20, 20, INK);
  c.ellipse(37, 27, 1.6, 1, GOLD.base); c.ellipse(2, 28, 1.6, 1, GOLD.base);
  c.outline(INK);
  return c;
}
