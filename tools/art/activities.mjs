// Art for the room activities of version 1.9.0 (expansion phase 5, ADR-50): new furniture for every
// room, garden visitors (birds and bugs), weather props, seasonal decorations, garden themes and the
// props of five new mini-games. Same conventions as home.mjs: furniture anchored bottom-centre, ink
// outline, shared palette.
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import {
  INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, TERRA, RED,
} from './palette.mjs';

const STEEL = { hi: '#e3e6f2', base: '#b5bbd2', shade: '#8389a8', deep: '#565b7c' };
const QUILT = { a: '#f6a6b8', b: '#9fd6f2', c: '#ffe39a', d: '#b8e6b0' };
const FIRE = { hi: '#fff3b0', base: '#ffc23f', shade: '#ff8a2a', deep: '#e0482c' };
const BRICK = { hi: '#d98872', base: '#c06a55', shade: '#9a4e3e', mortar: '#ecd0bd' };

// ================================================================ bedroom
/** Blanket fort (72x50): two chairs with a patchwork quilt over them. 0 dark inside, 1 a lantern lit. */
function drawFort(lit) {
  const c = new PixelCanvas(72, 50);
  // chair backs sticking up at both ends
  for (const x of [6, 62]) { c.rect(x, 4, 4, 44, WOOD.mid); c.vline(x, 4, 47, WOOD.hi); c.rect(x - 1, 3, 6, 3, WOOD.dark); }
  // the quilt: a tent shape with patches
  c.poly([[2, 47], [10, 10], [36, 4], [62, 10], [70, 47]], QUILT.a);
  const cols = [QUILT.a, QUILT.b, QUILT.c, QUILT.d];
  for (let y = 8; y < 47; y += 8) for (let x = 0; x < 72; x += 9) {
    const col = cols[((x / 9) + (y / 8)) % 4 | 0];
    c.ellipse(x + 4, y + 4, 4, 3.5, col, (nx, ny) => true);
  }
  // keep the patches inside the tent outline
  const inside = (x, y) => {
    const left = 2 + (47 - y) * (8 / 37), right = 70 - (47 - y) * (8 / 37);
    return y >= 4 && y <= 47 && x >= left && x <= right && !(y < 10 && (x < 10 + (10 - y) * 4 || x > 62 - (10 - y) * 4));
  };
  for (let y = 0; y < 50; y++) for (let x = 0; x < 72; x++) if (c.alpha(x, y) && !inside(x, y) && !(x >= 5 && x <= 10) && !(x >= 61 && x <= 66)) c.clear(x, y);
  // stitching
  for (let y = 12; y < 47; y += 8) for (let x = 8; x < 66; x += 3) if (inside(x, y)) c.set(x, y, WHITE);
  // the doorway: dark (see-through below, so the pet shows inside)
  c.poly([[22, 47], [29, 22], [43, 22], [50, 47]], lit ? '#7a4a3a' : '#3b2a40');
  c.poly([[25, 47], [31, 26], [41, 26], [47, 47]], lit ? '#a86a46' : '#4a3550');
  if (lit) { c.circle(36, 31, 3.5, GOLD.hi); c.circle(36, 31, 2, WHITE); c.rect(35, 27, 2, 1, STEEL.shade); }
  // a flap tied back on each side
  c.poly([[22, 47], [29, 22], [26, 30], [19, 47]], QUILT.b);
  c.poly([[50, 47], [43, 22], [46, 30], [53, 47]], QUILT.c);
  c.set(24, 34, RED.base); c.set(48, 34, RED.base);
  // pillows peeking out
  c.ellipse(14, 45, 7, 3, CREAM.base); c.ellipse(58, 45, 7, 3, PERI.hi);
  c.outline(INK);
  // cut the doorway out so the pet inside can be seen (drawn behind the fort)
  for (let y = 30; y < 47; y++) for (let x = 27; x < 46; x++) if (Math.abs(x - 36) < 4 + (y - 30) * 0.42) c.clear(x, y);
  return c;
}
export const buildFortSheet = () => sheet([[drawFort(false), drawFort(true)]], 72, 50);

/** Baby mobile (44x46): stars and moons on strings under a little canopy; 4 frames turning. */
function drawMobile(f) {
  const c = new PixelCanvas(44, 46);
  c.vline(22, 0, 7, WOOD.dark);
  c.ellipse(22, 9, 15, 3, WOOD.light); c.hline(8, 36, 9, WOOD.mid); c.ellipse(22, 8, 14, 2, WOOD.hi);
  const things = [
    (x, y) => { c.poly([[x, y - 4], [x + 1.4, y - 1], [x + 4, y - 1], [x + 2, y + 1], [x + 3, y + 4], [x, y + 2], [x - 3, y + 4], [x - 2, y + 1], [x - 4, y - 1], [x - 1.4, y - 1]], GOLD.base); c.set(x, y - 2, GOLD.hi); },
    (x, y) => { c.circle(x, y, 3.6, GOLD.hi); for (let yy = -4; yy <= 4; yy++) for (let xx = -4; xx <= 4; xx++) if (Math.hypot(xx - 1.8, yy + 1) < 2.8) c.clear(x + xx, y + yy); c.set(x - 2, y, WHITE); },
    (x, y) => { c.circle(x, y, 3.2, ROSE.base); c.circle(x - 1, y - 1, 1, ROSE.hi); },
    (x, y) => { c.ellipse(x, y, 4, 2.6, SKY.base); c.set(x + 2, y - 1, INK); c.poly([[x - 4, y], [x - 6, y - 2], [x - 6, y + 2]], SKY.base); },
  ];
  // they turn: each hangs on its own string at a place that moves round with the frame
  for (let i = 0; i < 4; i++) {
    const a = ((i + f / 4) / 4) * Math.PI * 2;
    const x = Math.round(22 + Math.cos(a) * 13), depth = Math.sin(a);
    const len = 16 + (i % 2) * 8;
    c.vline(x, 10, 10 + len - 4, '#a89a9a');
    things[i](x, 10 + len + Math.round(depth));
  }
  c.outline(INK);
  return c;
}
export const buildMobileSheet = () => sheet([[0, 1, 2, 3].map(drawMobile)], 44, 46);

/** Nightlight (14x16) plugged into the wall: 0 off, then one frame per colour (activities.json order). */
export const NIGHTLIGHT_COLOURS = ['#ffd77a', '#8fd0ff', '#97f0b6', '#ffa6c6', '#c8acff'];
function drawNightlight(colour) {
  const c = new PixelCanvas(14, 16);
  c.rect(3, 8, 8, 7, CREAM.shade); c.rect(4, 9, 6, 5, CREAM.base); c.set(5, 11, INK); c.set(8, 11, INK);
  // a star-shaped shade on top
  const col = colour ?? '#d8d0d8';
  c.poly([[7, 0], [8.6, 3.6], [12.6, 4], [9.6, 6.6], [10.4, 10.4], [7, 8.4], [3.6, 10.4], [4.4, 6.6], [1.4, 4], [5.4, 3.6]], col);
  if (colour) { c.set(7, 4, WHITE); c.set(6, 5, WHITE); c.set(7, 5, WHITE); }
  c.outline(INK);
  return c;
}
export const buildNightlightSheet = () => sheet([[drawNightlight(null), ...NIGHTLIGHT_COLOURS.map(drawNightlight)]], 14, 16);

/** Plush shelf (70x26): a long wall shelf with eight little places; the plushies are drawn on it in the game. */
export function buildPlushShelf() {
  const c = new PixelCanvas(70, 26);
  c.rect(1, 18, 68, 4, WOOD.light); c.hline(1, 68, 18, WOOD.hi); c.hline(1, 68, 21, WOOD.dark);
  for (const x of [8, 61]) { c.poly([[x - 3, 22], [x + 3, 22], [x, 26]], WOOD.mid); }
  // a name board with little stars
  c.rect(24, 22, 22, 4, CREAM.base);
  for (const x of [27, 35, 43]) c.set(x, 23, GOLD.base);
  c.outline(INK);
  return c;
}

/** Sleeping-pose plushies: one per creature, 16x16 icons (they go in the item icon sheet). */
const PLUSH_LOOK = {
  plush_kit: { body: PEACH.base, hi: PEACH.hi, ears: 'cat' },
  plush_pup: { body: SKY.base, hi: SKY.hi, ears: 'dog' },
  plush_bun: { body: '#f3f0e6', hi: WHITE, ears: 'bun' },
  plush_fox: { body: TERRA.hi, hi: PEACH.hi, ears: 'cat' },
  plush_drake: { body: LEAF.base, hi: LEAF.hi, ears: 'horn' },
  plush_slime: { body: MINT.base, hi: MINT.hi, ears: 'none' },
  plush_zibbit: { body: PERI.base, hi: PERI.hi, ears: 'antenna' },
  plush_gloom: { body: PLUM.base, hi: PLUM.hi, ears: 'horn' },
};
export const PLUSH_ORDER = Object.keys(PLUSH_LOOK);
export function drawPlushIcon(c, id) {
  const L = PLUSH_LOOK[id];
  if (L.ears === 'cat') { c.poly([[4, 6], [5, 1], [8, 5]], L.body); c.poly([[12, 6], [11, 1], [8, 5]], L.body); }
  if (L.ears === 'dog') { c.ellipse(4, 7, 2, 3.6, '#5a8fc0'); c.ellipse(12, 7, 2, 3.6, '#5a8fc0'); }
  if (L.ears === 'bun') { c.ellipse(6, 3, 1.6, 4, L.body); c.ellipse(10, 3, 1.6, 4, L.body); c.vline(6, 1, 5, ROSE.hi); c.vline(10, 1, 5, ROSE.hi); }
  if (L.ears === 'horn') { c.poly([[5, 5], [5, 1], [7, 4]], GOLD.hi); c.poly([[11, 5], [11, 1], [9, 4]], GOLD.hi); }
  if (L.ears === 'antenna') { c.vline(6, 1, 5, INK); c.vline(10, 1, 5, INK); c.set(6, 1, GOLD.base); c.set(10, 1, GOLD.base); }
  c.ellipse(8, 9, 5.6, 5, L.body);
  c.ellipse(8, 13.5, 4.5, 2.2, L.body);
  c.ellipse(7, 7.5, 2.4, 1.6, L.hi);
  c.set(6, 9, INK); c.set(10, 9, INK); c.set(8, 11, ROSE.shade);
  c.set(5, 11, ROSE.hi); c.set(11, 11, ROSE.hi);
  // a stitched seam
  c.set(8, 14, CREAM.deep); c.set(8, 15, CREAM.deep);
}

// ================================================================ bathroom
/** Hair dryer (24x30) on a wall hook: 0 hanging, 1 blowing warm air. */
function drawDryer(on) {
  const c = new PixelCanvas(24, 30);
  c.rect(10, 0, 4, 4, STEEL.shade); c.set(11, 1, STEEL.hi);
  // the cord loops down
  for (let y = 4; y < 28; y++) c.set(Math.round(18 + Math.sin(y / 3) * 2), y, INK);
  c.ellipse(10, 11, 7, 5.5, ROSE.base); c.ellipse(9, 9.5, 4, 2.5, ROSE.hi);
  c.rect(2, 8, 5, 6, ROSE.shade); c.rect(1, 9, 2, 4, STEEL.base);
  c.rect(10, 15, 5, 11, ROSE.base); c.vline(10, 15, 25, ROSE.hi); c.rect(11, 18, 3, 2, on ? GOLD.base : WHITE);
  if (on) { c.set(0, 10, FIRE.hi); c.set(0, 12, FIRE.hi); }
  c.outline(INK);
  return c;
}
export const buildDryerSheet = () => sheet([[drawDryer(false), drawDryer(true)]], 24, 30);

/** Bath toys floating in the tub (16x12): 0 boat, 1 whale. */
export function buildBathToysSheet() {
  const boat = new PixelCanvas(16, 12);
  boat.poly([[1, 7], [15, 7], [12, 11], [4, 11]], RED.base); boat.hline(2, 14, 7, RED.hi);
  boat.vline(8, 0, 7, WOOD.dark); boat.poly([[9, 1], [14, 6], [9, 6]], WHITE);
  boat.outline(INK);
  const whale = new PixelCanvas(16, 12);
  whale.ellipse(8, 8, 6.5, 3.6, SKY.shade); whale.ellipse(7, 7, 4, 2, SKY.base);
  whale.poly([[14, 8], [16, 5], [16, 11]], SKY.shade); whale.set(5, 7, INK);
  whale.vline(7, 1, 3, SKY.hi); whale.set(6, 1, SKY.hi); whale.set(8, 1, SKY.hi);
  whale.outline(INK);
  return sheet([[boat, whale]], 16, 12);
}

// ================================================================ living room
/** Record player (36x40) on a little cabinet: 0 stopped, 1-2 the record turning. */
function drawRecordPlayer(f) {
  const c = new PixelCanvas(36, 40);
  c.rect(3, 18, 30, 20, WOOD.mid); c.hline(3, 32, 18, WOOD.hi); c.rect(5, 22, 12, 13, WOOD.dark); c.rect(19, 22, 12, 13, WOOD.dark);
  c.set(15, 28, GOLD.base); c.set(20, 28, GOLD.base);
  c.rect(4, 38, 3, 2, WOOD.deep); c.rect(29, 38, 3, 2, WOOD.deep);
  // the player on top
  c.rect(2, 11, 32, 7, ROSE.shade); c.hline(2, 33, 11, ROSE.base);
  c.ellipse(15, 11, 11, 3.6, '#2c2433'); c.ellipse(15, 11, 4, 1.4, f ? GOLD.base : RED.base);
  if (f) { c.set(f === 1 ? 9 : 21, 10, '#6c5c78'); c.set(f === 1 ? 21 : 9, 12, '#6c5c78'); }
  c.line(30, 6, 26, 11, STEEL.base); c.rect(29, 5, 3, 3, STEEL.shade);
  // a note floats up while it plays
  if (f) { const x = f === 1 ? 27 : 30; c.rect(x, 1, 2, 2, INK); c.vline(x + 1, 0, 2, INK); }
  c.outline(INK);
  return c;
}
export const buildRecordPlayerSheet = () => sheet([[0, 1, 2].map(drawRecordPlayer)], 36, 40);

/** Fireplace (72x66): brick, mantel, a grate; 0 cold, 1-3 flames. */
function drawFireplace(f) {
  const c = new PixelCanvas(72, 66);
  c.rect(2, 14, 68, 50, BRICK.base);
  for (let y = 16; y < 64; y += 5) {
    c.hline(2, 69, y, BRICK.mortar);
    for (let x = 2 + ((y / 5) % 2) * 5; x < 70; x += 10) c.vline(x, y, y + 4, BRICK.mortar);
  }
  // mantel shelf with a candle and a little clock
  c.rect(0, 8, 72, 6, WOOD.light); c.hline(0, 71, 8, WOOD.hi); c.hline(0, 71, 13, WOOD.dark);
  c.rect(10, 2, 4, 6, CREAM.base); c.set(11, 1, f ? FIRE.base : INK);
  c.circle(58, 4, 3.6, GOLD.base); c.circle(58, 4, 2.4, CREAM.hi); c.set(58, 3, INK); c.set(59, 4, INK);
  // the hearth opening
  c.rect(14, 26, 44, 38, '#2b2230');
  c.ellipse(36, 27, 22, 8, '#2b2230');
  c.rect(14, 60, 44, 4, '#3d3340');
  // logs
  c.rect(20, 54, 32, 5, WOOD.mid); c.circle(20, 56.5, 2.5, WOOD.light); c.circle(52, 56.5, 2.5, WOOD.light);
  c.rect(26, 50, 22, 4, WOOD.dark); c.circle(26, 52, 2, WOOD.hi);
  if (f) {
    // flames that flicker frame by frame
    const r = rng(f * 13);
    for (let i = 0; i < 7; i++) {
      const x = 24 + i * 4 + Math.round(r() * 2), h = 10 + Math.round(r() * 12);
      c.poly([[x - 3.5, 52], [x, 52 - h], [x + 3.5, 52]], FIRE.deep);
      c.poly([[x - 2.2, 52], [x + (f - 2) * 0.6, 52 - h * 0.75], [x + 2.2, 52]], FIRE.shade);
      c.poly([[x - 1.2, 52], [x, 52 - h * 0.45], [x + 1.2, 52]], FIRE.base);
    }
    c.hline(22, 50, 51, FIRE.hi);
  }
  // a stone hearth step
  c.rect(8, 62, 56, 4, '#b4abb8'); c.hline(8, 63, 62, '#dcd6de');
  c.outline(INK);
  return c;
}
export const buildFireplaceSheet = () => sheet([[0, 1, 2, 3].map(drawFireplace)], 72, 66);

/** Board game table (50x28): a low table with a 3 by 3 board, paws and bones. */
export function buildBoardGame() {
  const c = new PixelCanvas(50, 28);
  c.rect(4, 14, 3, 13, WOOD.dark); c.rect(43, 14, 3, 13, WOOD.dark);
  c.ellipse(25, 12, 24, 6, WOOD.light); c.ellipse(25, 11, 23, 5, WOOD.hi);
  c.rect(4, 12, 42, 3, WOOD.mid);
  c.poly([[13, 12], [37, 12], [33, 6], [17, 6]], CREAM.base);
  c.line(21, 6, 19, 12, WOOD.mid); c.line(29, 6, 31, 12, WOOD.mid); c.hline(15, 35, 8, WOOD.mid); c.hline(14, 36, 10, WOOD.mid);
  c.circle(19, 7, 1, ROSE.shade); c.circle(31, 11, 1, ROSE.shade); c.hline(24, 26, 9, PERI.shade);
  // dice
  c.rect(40, 7, 4, 4, WHITE); c.set(41, 8, INK); c.set(42, 9, INK);
  c.outline(INK);
  return c;
}

// ================================================================ playroom
/** Treat puzzle (24x20): a wooden box of sliders. 0 shut, 1 open with a biscuit. */
function drawPuzzle(open) {
  const c = new PixelCanvas(24, 20);
  c.rect(2, 7, 20, 12, WOOD.light); c.hline(2, 21, 7, WOOD.hi); c.rect(2, 16, 20, 3, WOOD.mid);
  for (const [x, col] of [[4, ROSE.base], [10, SKY.base], [16, GOLD.base]]) {
    c.rect(x, 9, 4, 6, col); c.set(x + 1, 10, WHITE);
  }
  if (open) {
    c.rect(10, 9, 4, 6, '#5c3a2a');
    c.circle(12, 6, 3, GOLD.shade); c.set(11, 5, GOLD.hi); c.set(13, 6, WOOD.dark);
    c.rect(14, 3, 4, 6, SKY.base);
  } else {
    c.circle(12, 4, 2, ROSE.base); c.vline(12, 6, 7, INK);
  }
  c.outline(INK);
  return c;
}
export const buildPuzzleSheet = () => sheet([[drawPuzzle(false), drawPuzzle(true)]], 24, 20);

/** Easel (36x54): three legs and a blank canvas (the painting is drawn on it in the game). */
export function buildEasel() {
  const c = new PixelCanvas(36, 54);
  c.line(10, 54, 16, 4, WOOD.mid); c.line(26, 54, 20, 4, WOOD.mid); c.line(18, 4, 18, 54, WOOD.dark);
  c.line(11, 53, 16, 5, WOOD.hi);
  c.rect(4, 6, 28, 24, WHITE); c.rect(5, 7, 26, 22, CREAM.base);
  c.rect(3, 30, 30, 3, WOOD.light); c.hline(3, 32, 30, WOOD.hi);
  // a palette on the ledge
  c.ellipse(27, 29, 4, 2, CREAM.shade); c.set(26, 28, RED.base); c.set(28, 28, SKY.base); c.set(27, 30, GOLD.base);
  c.rect(6, 1, 24, 5, WOOD.light);
  c.outline(INK);
  // a lighter frame inside so the painting has a border
  for (let y = 8; y < 28; y++) for (let x = 6; x < 30; x++) c.set(x, y, CREAM.base, true);
  return c;
}

/** Obstacle course (124x40): a hurdle, a hoop on a stand and a tunnel. */
export function buildAgilityCourse() {
  const c = new PixelCanvas(124, 40);
  // hurdle
  c.rect(4, 22, 3, 18, WHITE); c.rect(29, 22, 3, 18, WHITE);
  c.rect(4, 26, 28, 3, RED.base); for (let x = 6; x < 30; x += 6) c.rect(x, 26, 3, 3, WHITE);
  c.rect(2, 38, 7, 2, STEEL.shade); c.rect(27, 38, 7, 2, STEEL.shade);
  // hoop
  for (let a = 0; a < 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    c.set(Math.round(58 + Math.cos(t) * 11), Math.round(18 + Math.sin(t) * 11), a % 8 < 4 ? GOLD.base : SKY.base);
    c.set(Math.round(58 + Math.cos(t) * 10), Math.round(18 + Math.sin(t) * 10), a % 8 < 4 ? GOLD.shade : SKY.shade);
  }
  c.rect(57, 29, 3, 10, STEEL.base); c.rect(52, 38, 13, 2, STEEL.shade);
  // tunnel: a striped tube seen from the side
  c.rect(80, 14, 42, 24, MINT.base);
  for (let x = 82; x < 122; x += 6) c.rect(x, 14, 3, 24, MINT.shade);
  c.ellipse(80, 26, 5, 12, MINT.hi); c.ellipse(80, 26, 3.4, 10, '#2e3b38');
  c.ellipse(122, 26, 2, 12, MINT.shade);
  c.hline(80, 121, 14, MINT.hi);
  c.outline(INK);
  return c;
}

/** Claw machine (42x68): glass box of plushies, a claw on a rail; 0 idle, 1-2 lights chasing. */
function drawClaw(f) {
  const c = new PixelCanvas(42, 68);
  c.rect(2, 0, 38, 8, RED.base); c.hline(2, 39, 0, RED.hi);
  for (let i = 0; i < 6; i++) c.circle(6 + i * 6, 4, 1.4, (i + f) % 3 === 0 ? GOLD.hi : f ? GOLD.shade : '#e8c070');
  c.rect(2, 8, 38, 34, '#bfe8f4'); c.rect(3, 9, 36, 32, '#d6f1f8');
  c.line(6, 12, 12, 30, WHITE); c.line(8, 12, 14, 26, WHITE);
  c.hline(4, 37, 11, STEEL.shade);
  c.vline(24, 11, 20, STEEL.base); c.poly([[21, 20], [27, 20], [29, 25], [19, 25]], STEEL.shade); c.set(19, 26, STEEL.deep); c.set(29, 26, STEEL.deep);
  // the prize pile
  const pile = [[9, 37, PEACH.base], [16, 36, SKY.base], [23, 37, MINT.base], [31, 36, PERI.base], [12, 33, ROSE.base], [27, 33, GOLD.base], [20, 32, LEAF.base]];
  for (const [x, y, col] of pile) { c.circle(x, y, 3.6, col); c.set(x - 1, y - 1, WHITE); c.set(x - 1, y + 1, INK); c.set(x + 1, y + 1, INK); }
  c.rect(2, 42, 38, 24, RED.base); c.vline(2, 42, 65, RED.hi);
  c.rect(6, 45, 30, 8, RED.shade); c.circle(13, 49, 2.2, INK); c.vline(13, 44, 48, STEEL.base); c.circle(13, 44, 1.6, RED.hi);
  c.circle(27, 49, 2.6, f ? GOLD.hi : GOLD.base);
  c.rect(16, 57, 10, 6, '#2c2433'); c.hline(16, 25, 57, STEEL.shade);
  c.rect(2, 66, 38, 2, RED.deep);
  c.outline(INK);
  return c;
}
export const buildClawSheet = () => sheet([[0, 1, 2].map(drawClaw)], 42, 68);

/** Second arcade cabinet (38x64), "Snack Stack": 0-2 attract mode with a tower of snacks. */
function drawStackCabinet(f) {
  const c = new PixelCanvas(38, 64);
  c.rect(4, 0, 30, 9, MINT.shade); c.hline(4, 33, 0, MINT.hi);
  for (let x = 8; x < 31; x += 5) c.rect(x, 3, 3, 3, (x / 5 + f) % 2 ? GOLD.hi : WHITE);
  c.rect(3, 9, 32, 52, MINT.base); c.vline(3, 9, 60, MINT.hi); c.vline(34, 9, 60, MINT.deep);
  c.rect(7, 12, 24, 20, '#1d2a2e');
  const cols = [PEACH.base, GOLD.base, ROSE.base, SKY.base];
  for (let i = 0; i < 3 + f; i++) c.rect(12 + ((i * 3) % 5) - 1, 28 - i * 4, 12 - (i % 2) * 2, 3, cols[i % 4]);
  c.rect(5, 34, 28, 8, MINT.shade); c.hline(5, 32, 34, MINT.hi);
  c.circle(12, 38, 2, RED.base); c.circle(19, 38, 2, GOLD.base); c.circle(26, 38, 2, SKY.base);
  c.rect(14, 46, 10, 6, '#2c2433'); c.set(18, 48, GOLD.base);
  c.rect(3, 60, 32, 4, MINT.deep);
  c.outline(INK);
  return c;
}
export const buildStackCabinetSheet = () => sheet([[0, 1, 2].map(drawStackCabinet)], 38, 64);

// ================================================================ garden
/** Bird feeder (28x60) on a pole: 0 empty, 1 full of seed. */
function drawFeeder(full) {
  const c = new PixelCanvas(28, 60);
  c.rect(12, 20, 4, 40, WOOD.mid); c.vline(12, 20, 59, WOOD.hi);
  c.poly([[3, 10], [14, 2], [25, 10]], RED.base); c.hline(4, 24, 10, RED.shade); c.line(3, 10, 14, 2, RED.hi);
  c.rect(6, 11, 16, 7, '#d6f1f8'); c.vline(6, 11, 17, WHITE);
  if (full) { c.rect(7, 13, 14, 5, GOLD.shade); for (const x of [8, 11, 15, 18]) c.set(x, 13, GOLD.hi); }
  c.rect(3, 18, 22, 3, WOOD.light); c.hline(3, 24, 18, WOOD.hi);
  if (full) for (const x of [5, 9, 19, 23]) c.set(x, 17, GOLD.base);
  c.ellipse(14, 59, 6, 1.5, LEAF.shade);
  c.outline(INK);
  return c;
}
export const buildFeederSheet = () => sheet([[drawFeeder(false), drawFeeder(true)]], 28, 60);

/** Garden birds (14x12): two frames each (perched, wings up), one row per bird (activities.json order). */
const BIRDS = {
  sparrow: { body: '#b0855c', belly: '#ead7b8', wing: '#7a5536', beak: GOLD.shade },
  robin: { body: '#8a6a50', belly: '#ef7a4a', wing: '#5e4632', beak: GOLD.shade },
  bluebird: { body: SKY.shade, belly: PEACH.hi, wing: SKY.deep, beak: INK },
  goldfinch: { body: GOLD.base, belly: GOLD.hi, wing: INK, beak: PEACH.shade },
  owl: { body: '#9a7a5c', belly: '#d8c4a4', wing: '#6e543c', beak: GOLD.base, owl: true },
  hummingbird: { body: MINT.shade, belly: MINT.hi, wing: '#cfe8e0', beak: INK, long: true },
};
export const BIRD_ORDER = Object.keys(BIRDS);
function drawBird(id, flap) {
  const B = BIRDS[id];
  const c = new PixelCanvas(14, 12);
  c.ellipse(7, 7, B.owl ? 4.4 : 4, B.owl ? 4.4 : 3.2, B.body);
  c.ellipse(6, 8, 2.6, 2.2, B.belly);
  c.circle(B.owl ? 7 : 9, B.owl ? 4 : 4.5, B.owl ? 3.2 : 2.4, B.body);
  if (B.owl) { c.set(6, 4, GOLD.hi); c.set(8, 4, GOLD.hi); c.set(6, 1, B.body); c.set(9, 1, B.body); c.set(7, 5, B.beak); }
  else { c.set(10, 4, INK); c.hline(11, B.long ? 13 : 12, 5, B.beak); }
  c.poly([[2, 7], [0, 5], [0, 9]], B.wing);
  if (flap) c.poly([[5, 6], [8, 6], [4, 0]], B.wing);
  else c.ellipse(7, 7, 2.6, 1.6, B.wing);
  c.vline(6, 10, 11, PEACH.deep); c.vline(8, 10, 11, PEACH.deep);
  c.outline(INK);
  return c;
}
export const buildBirdSheet = () => sheet(BIRD_ORDER.map((id) => [drawBird(id, false), drawBird(id, true)]), 14, 12);

/** Garden bugs (12x12): two frames each, one row per bug (activities.json order). */
const BUGS = {
  butterfly: (c, f) => { c.ellipse(4, 5, 3, f ? 2 : 3.4, ROSE.base); c.ellipse(8, 5, 3, f ? 2 : 3.4, ROSE.base); c.ellipse(4, 8, 2, 2, GOLD.base); c.ellipse(8, 8, 2, 2, GOLD.base); c.vline(6, 3, 9, INK); },
  ladybug: (c, f) => { c.circle(6, 7, 4, RED.base); c.circle(6, 3.5, 2, INK); c.vline(6, 4, 10, INK); for (const [x, y] of [[4, 6], [8, 6], [4, 9], [8, 9]]) c.set(x, y, INK); if (f) { c.set(2, 10, INK); c.set(10, 10, INK); } },
  beetle: (c, f) => { c.ellipse(6, 7, 3.6, 4.2, '#3c6a54'); c.ellipse(5, 6, 1.4, 2.4, '#6fb49a'); c.circle(6, 2.8, 1.8, INK); c.set(f ? 3 : 2, 9, INK); c.set(f ? 9 : 10, 9, INK); },
  bee: (c, f) => { c.ellipse(6, 7, 4, 3, GOLD.base); c.vline(5, 4, 10, INK); c.vline(8, 4, 10, INK); c.ellipse(5, f ? 2 : 3, 2.4, 1.8, '#e8f6ff'); c.ellipse(8, f ? 2 : 3, 2.4, 1.8, '#e8f6ff'); c.set(10, 7, INK); },
  firefly: (c, f) => { c.ellipse(6, 6, 2, 3, '#5a4a3a'); c.ellipse(6, 9, 2.4, 2.4, f ? GOLD.hi : '#d8e870'); c.ellipse(4, 5, 2, 1.4, '#e8f6ff'); c.ellipse(8, 5, 2, 1.4, '#e8f6ff'); },
  snail: (c, f) => { c.ellipse(5, 10, 4.5, 1.6, '#c8b8a0'); c.circle(6, 7, 3.4, PEACH.shade); c.circle(6.5, 7, 2, PEACH.base); c.set(7, 7, PEACH.deep); c.vline(10, f ? 6 : 7, 9, '#c8b8a0'); c.set(10, f ? 5 : 6, INK); },
  dragonfly: (c, f) => { c.hline(2, 11, 6, SKY.shade); c.circle(10, 6, 1.6, SKY.deep); c.ellipse(5, f ? 3 : 4, 3, 1.2, '#d6f1ff'); c.ellipse(5, f ? 9 : 8, 3, 1.2, '#d6f1ff'); c.ellipse(8, f ? 3 : 4, 2, 1.2, '#d6f1ff'); c.ellipse(8, f ? 9 : 8, 2, 1.2, '#d6f1ff'); },
  cricket: (c, f) => { c.ellipse(6, 8, 4, 2, LEAF.shade); c.circle(9.5, 7, 1.8, LEAF.base); c.line(4, 7, 1, f ? 3 : 4, LEAF.deep); c.line(7, 9, 9, 11, LEAF.deep); c.line(10, 6, 12, 2, INK); },
};
export const BUG_ORDER = Object.keys(BUGS);
export function buildBugSheet() {
  return sheet(BUG_ORDER.map((id) => [0, 1].map((f) => { const c = new PixelCanvas(12, 12); BUGS[id](c, f); c.outline(INK); return c; })), 12, 12);
}

/** A rain puddle (44x12), and the snowman as it is built (28x36, 3 frames: a ball, two, done). */
export function buildPuddle() {
  const c = new PixelCanvas(44, 12);
  c.ellipse(22, 6, 21, 5, '#6d8fb0'); c.ellipse(22, 5.5, 18, 3.6, '#8fb2d0');
  c.hline(12, 20, 4, '#cfe4f2'); c.hline(26, 30, 7, '#cfe4f2');
  c.outline('#4a6a88');
  return c;
}
function drawSnowman(n) {
  const c = new PixelCanvas(28, 36);
  const snow = (x, y, r) => { c.circle(x, y, r, '#f4f8ff'); c.ellipse(x - r * 0.3, y - r * 0.3, r * 0.5, r * 0.4, WHITE); c.ellipse(x + r * 0.3, y + r * 0.5, r * 0.6, r * 0.3, '#d8e2f2'); };
  snow(14, 28, 7.5);
  if (n >= 1) snow(14, 17, 5.5);
  if (n >= 2) {
    snow(14, 8, 4.5);
    c.set(12, 7, INK); c.set(16, 7, INK); c.poly([[14, 9], [19, 10], [14, 10.5]], PEACH.shade);
    c.rect(9, 12, 10, 2, RED.base); c.rect(16, 12, 2, 5, RED.base);
    c.set(14, 17, INK); c.set(14, 20, INK);
    c.line(8, 17, 3, 13, WOOD.dark); c.line(20, 17, 25, 13, WOOD.dark);
    c.rect(10, 1, 8, 3, PLUM.shade); c.rect(9, 3, 10, 1, PLUM.base);
  }
  c.outline(INK);
  return c;
}
export const buildSnowmanSheet = () => sheet([[0, 1, 2].map(drawSnowman)], 28, 36);

/** Seasonal decorations: a spring flower garland over the doors (40x14), summer paper lanterns (64x30), autumn leaves (44x14). */
export function buildGarland() {
  const c = new PixelCanvas(40, 14);
  for (let x = 0; x < 40; x++) c.set(x, Math.round(3 + Math.sin((x / 39) * Math.PI) * 6), LEAF.shade);
  const cols = [ROSE.base, GOLD.base, WHITE, PERI.base];
  for (let i = 0; i < 7; i++) {
    const x = 3 + i * 5.6, y = 3 + Math.sin((x / 39) * Math.PI) * 6;
    c.circle(x, y, 2, cols[i % 4]); c.set(Math.round(x), Math.round(y), GOLD.hi);
    c.set(Math.round(x + 2), Math.round(y + 2), LEAF.base);
  }
  c.outline(INK);
  return c;
}
export function buildLanterns() {
  const c = new PixelCanvas(64, 30);
  for (let x = 0; x < 64; x++) c.set(x, Math.round(2 + Math.sin((x / 63) * Math.PI) * 8), WOOD.dark);
  const cols = [RED.base, GOLD.base, MINT.base, ROSE.base];
  for (let i = 0; i < 4; i++) {
    const x = 9 + i * 15, y = Math.round(2 + Math.sin((x / 63) * Math.PI) * 8);
    c.vline(x, y, y + 3, INK);
    c.ellipse(x, y + 9, 5, 6, cols[i]); c.hline(x - 4, x + 4, y + 6, withShade(cols[i])); c.hline(x - 4, x + 4, y + 12, withShade(cols[i]));
    c.rect(x - 2, y + 3, 5, 2, GOLD.deep); c.rect(x - 2, y + 15, 5, 2, GOLD.deep);
    c.set(x - 2, y + 8, WHITE);
  }
  c.outline(INK);
  return c;
}
const withShade = (col) => ({ [RED.base]: RED.shade, [GOLD.base]: GOLD.shade, [MINT.base]: MINT.shade, [ROSE.base]: ROSE.shade })[col] ?? col;
export function buildLeafPile() {
  const c = new PixelCanvas(44, 14);
  const r = rng(31);
  c.ellipse(22, 10, 20, 4, '#c8722e');
  const cols = ['#e8963a', '#d4562c', GOLD.shade, '#b0482a', '#f0b04a'];
  for (let i = 0; i < 46; i++) {
    const x = 3 + r() * 38, y = 5 + r() * 8;
    c.ellipse(x, y, 2, 1.2, cols[i % 5]);
  }
  c.outline(INK);
  return c;
}

// ================================================================ garden themes (the view over the fence)
const THEME_SKY = {
  day: { bands: ['#8fd0ff', '#9cd7ff', '#aadeff', '#b9e4ff', '#c8ebff', '#d8f1ff', '#e8f7ff'] },
  sunset: { bands: ['#6f6bb0', '#9a78b8', '#c98abb', '#ee9fae', '#ffb694', '#ffcf8f', '#ffe6a6'] },
  night: { bands: ['#171b40', '#1c2250', '#222a5f', '#29336d', '#313d7a', '#3a4886', '#445491'] },
  overcast_day: { bands: ['#97a4b8', '#a2aec1', '#adb8ca', '#b8c2d2', '#c2cbda', '#ccd4e1', '#d6dce8'] },
  overcast_sunset: { bands: ['#665f82', '#786a8b', '#8a7693', '#9c8399', '#ad909e', '#bd9da3', '#cbaaa8'] },
  overcast_night: { bands: ['#1b1f2e', '#212637', '#272d40', '#2d3449', '#343b51', '#3b4359', '#424a60'] },
};
// how each theme's scenery looks under each light: [far, mid, near, accent]
const THEMES = {
  seaside: {
    day: ['#5fb2e0', '#7fd0dc', '#f3dba6', '#ffffff'], sunset: ['#7a6aa8', '#c98aa8', '#e8b48a', '#ffe0b0'], night: ['#22305e', '#2c3c70', '#5a5a78', '#8592cf'],
  },
  mountains: {
    day: ['#9aa8c8', '#7f92b4', '#6aa878', '#ffffff'], sunset: ['#8a74a0', '#6f6890', '#6f7f8a', '#ffd8c0'], night: ['#2e3864', '#26305a', '#233358', '#aab6e6'],
  },
  blossom: {
    day: ['#a9dcc0', '#86cb9d', '#69b681', '#ffb8cc'], sunset: ['#b48fae', '#8f7ba0', '#6f7f8a', '#ff9fb8'], night: ['#37487a', '#2c3c68', '#233358', '#c08ab8'],
  },
};
export const GARDEN_THEMES = Object.keys(THEMES);
export function buildThemeSky(theme, kind) {
  const W = 480, H = 158;
  const bands = THEME_SKY[kind].bands;
  const light = kind.replace('overcast_', '');
  const grey = kind.startsWith('overcast');
  const [far, mid, near, accent] = THEMES[theme][light].map((col) => (grey ? greyed(col) : col));
  const c = new PixelCanvas(W, H);
  const band = 120 / bands.length;
  for (let y = 0; y < H; y++) {
    const f = y / band, i = Math.min(bands.length - 1, Math.floor(f));
    c.hline(0, W - 1, y, bands[i]);
    if (i + 1 < bands.length && f - i > 0.72) for (let x = y % 2; x < W; x += 2) c.set(x, y, bands[i + 1]);
  }
  const r = rng(theme.length * 7 + kind.length);
  if (grey) {
    for (let i = 0; i < 22; i++) { const x = r() * 520 - 20, y = 6 + r() * 60, rx = 22 + r() * 30; c.ellipse(x, y, rx, 7, greyed('#dde2ea')); }
  } else if (light === 'night') {
    for (let i = 0; i < 80; i++) c.set(Math.floor(r() * W), Math.floor(r() * 80), i % 4 ? '#aab6e6' : WHITE);
    c.circle(96, 30, 13, '#fff4cf');
  } else if (light === 'sunset') {
    c.circle(120, 86, 18, '#fff0b8');
  } else {
    c.circle(90, 32, 16, '#fff6c8'); c.circle(90, 32, 12, GOLD.hi);
  }
  if (theme === 'seaside') {
    // the sea to the horizon, a lighthouse and a sailing boat
    c.rect(0, 98, W, H - 98, far);
    for (let y = 100; y < 130; y += 4) for (let x = (y * 7) % 13; x < W; x += 13) c.hline(x, x + 4, y, mid);
    c.rect(0, 128, W, H - 128, near);
    for (let x = 0; x < W; x += 9) c.set(x + ((x * 3) % 5), 129, accent);
    c.rect(396, 66, 10, 34, WHITE); for (const y of [72, 84, 96]) c.rect(396, y, 10, 4, RED.base);
    c.rect(394, 60, 14, 6, INK); c.rect(396, 61, 10, 4, light === 'day' ? GOLD.hi : GOLD.base);
    c.poly([[250, 104], [262, 104], [258, 108], [254, 108]], WOOD.mid); c.vline(256, 92, 104, WOOD.dark); c.poly([[257, 92], [264, 103], [257, 103]], accent);
  } else if (theme === 'mountains') {
    const peak = (x0, w, h, col, cap) => {
      c.poly([[x0, 124], [x0 + w / 2, 124 - h], [x0 + w, 124]], col);
      c.poly([[x0 + w / 2 - w * 0.12, 124 - h * 0.76], [x0 + w / 2, 124 - h], [x0 + w / 2 + w * 0.12, 124 - h * 0.76]], cap);
    };
    peak(-30, 200, 78, far, accent); peak(140, 220, 96, far, accent); peak(330, 190, 70, far, accent);
    peak(60, 160, 46, mid, mid); peak(270, 180, 52, mid, mid);
    for (let x = 0; x < W; x++) c.vline(x, 118 + Math.round(Math.sin(x / 40) * 4), H - 1, near);
    for (let x = 10; x < W; x += 17) { c.poly([[x - 4, 122], [x, 108], [x + 4, 122]], greyed(LEAF.deep, 0.2)); }
  } else {
    // blossom: rolling hills and pink trees
    const hill = (base, a, p, col) => { for (let x = 0; x < W; x++) c.vline(x, base + Math.round(Math.sin(x / a + p) * 7), H - 1, col); };
    hill(94, 50, 0.4, far); hill(106, 64, 2.1, mid);
    for (let x = 20; x < W; x += 34 + Math.floor(r() * 20)) {
      const y = 108 + Math.round(Math.sin(x / 64 + 2.1) * 7);
      c.rect(x - 1, y - 6, 3, 8, WOOD.dark);
      c.circle(x, y - 11, 7, accent); c.circle(x - 3, y - 13, 3.5, WHITE); c.circle(x + 4, y - 9, 3, accent);
    }
    hill(122, 71, 4.4, near);
    for (let i = 0; i < 30; i++) c.set(Math.floor(r() * W), 124 + Math.floor(r() * 30), accent);
  }
  return c;
}
/** A colour pulled towards grey (for grey weather). */
function greyed(col, amount = 0.45) {
  const n = parseInt(col.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, m = (r + g + b) / 3;
  const mix = (v) => Math.round(v + (m - v) * amount).toString(16).padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

// ================================================================ new icons (16x16, the item / food icon sheet)
export const ACTIVITY_ICONS = {
  ...Object.fromEntries(PLUSH_ORDER.map((id) => [id, (c) => drawPlushIcon(c, id)])),
  lavender_soap: (c) => { c.rect(3, 6, 10, 7, PLUM.hi); c.hline(3, 12, 6, '#d8c4f0'); c.rect(4, 12, 8, 1, PLUM.base); c.circle(6, 4, 1.6, '#e8f6ff'); c.circle(10, 3, 1.2, '#e8f6ff'); c.set(7, 9, PLUM.shade); c.set(9, 9, PLUM.shade); },
  berry_bubbles: (c) => { c.rect(5, 5, 6, 9, ROSE.base); c.rect(6, 2, 4, 3, ROSE.shade); c.vline(6, 6, 12, ROSE.hi); c.circle(12, 4, 2, '#e8f6ff'); c.circle(3, 6, 1.4, '#e8f6ff'); c.circle(8, 9, 1.4, RED.base); },
  mint_scrub: (c) => { c.ellipse(8, 10, 6, 4, MINT.base); c.ellipse(8, 9, 4.6, 2.6, MINT.hi); c.rect(6, 3, 4, 4, WHITE); c.set(7, 4, MINT.shade); c.set(5, 9, LEAF.base); c.set(10, 10, LEAF.base); },
  toy_boat: (c) => { c.poly([[1, 9], [15, 9], [12, 13], [4, 13]], RED.base); c.hline(2, 14, 9, RED.hi); c.vline(8, 2, 9, WOOD.dark); c.poly([[9, 3], [14, 8], [9, 8]], WHITE); },
  toy_whale: (c) => { c.ellipse(8, 10, 6.5, 3.6, SKY.shade); c.ellipse(7, 9, 4, 2, SKY.base); c.poly([[14, 10], [16, 7], [16, 13]], SKY.shade); c.set(5, 9, INK); c.vline(7, 3, 5, SKY.hi); c.set(6, 3, SKY.hi); c.set(8, 3, SKY.hi); },
  bird_seed: (c) => { c.poly([[3, 5], [13, 5], [12, 15], [4, 15]], CREAM.shade); c.rect(3, 3, 10, 3, WOOD.light); c.ellipse(8, 10, 3, 2.4, GOLD.shade); for (const [x, y] of [[6, 9], [9, 10], [7, 11]]) c.set(x, y, GOLD.hi); c.set(11, 7, SKY.shade); },
  star_cookies: (c) => { for (const [x, y] of [[5, 6], [11, 9], [6, 12]]) { c.poly([[x, y - 3], [x + 1, y - 1], [x + 3, y - 1], [x + 1.5, y + 0.5], [x + 2, y + 3], [x, y + 1.5], [x - 2, y + 3], [x - 1.5, y + 0.5], [x - 3, y - 1], [x - 1, y - 1]], GOLD.shade); c.set(x, y, GOLD.hi); } },
  banana_bread: (c) => { c.rect(2, 6, 12, 8, WOOD.light); c.ellipse(8, 6, 6, 2.4, WOOD.mid); c.rect(3, 8, 10, 5, '#f0d08a'); c.set(5, 10, WOOD.mid); c.set(9, 9, WOOD.mid); c.set(11, 11, WOOD.mid); },
  carrot_cake: (c) => { c.rect(2, 7, 12, 7, PEACH.shade); c.rect(2, 5, 12, 3, WHITE); c.hline(2, 13, 10, WHITE); for (const x of [4, 8, 12]) c.set(x, 8, WHITE); c.poly([[7, 1], [9, 1], [8, 5]], PEACH.base); c.set(8, 0, LEAF.base); },
  birthday_cake: (c) => { c.rect(2, 8, 12, 6, ROSE.base); c.rect(2, 7, 12, 2, WHITE); for (const x of [3, 6, 9, 12]) c.set(x, 9, WHITE); c.hline(2, 13, 11, ROSE.hi); for (const x of [5, 8, 11]) { c.vline(x, 3, 6, x === 8 ? SKY.base : GOLD.base); c.set(x, 2, '#ff9a3a'); } },
  clover_wrap: (c) => { c.poly([[2, 12], [8, 3], [14, 12]], '#f0d8a8'); c.poly([[5, 11], [8, 6], [11, 11]], LEAF.base); c.set(7, 8, LEAF.hi); c.set(9, 9, RED.base); c.hline(3, 13, 12, CREAM.deep); },
  blossom_buns: (c) => { for (const [x, y] of [[5, 9], [11, 9], [8, 12]]) { c.circle(x, y, 3.4, CREAM.base); c.set(x, y - 1, ROSE.base); c.set(x - 1, y, ROSE.hi); c.set(x + 1, y, ROSE.hi); } },
  ice_lolly: (c) => { c.rect(5, 2, 7, 9, RED.base); c.rect(5, 2, 7, 3, PEACH.base); c.rect(5, 5, 7, 3, GOLD.base); c.vline(6, 3, 9, WHITE); c.rect(8, 11, 2, 4, WOOD.light); },
  apple_crumble: (c) => { c.ellipse(8, 11, 7, 3.6, '#e8e4f2'); c.ellipse(8, 9, 6, 2.6, '#d89a5a'); for (const [x, y] of [[5, 8], [8, 9], [11, 8], [7, 7]]) c.set(x, y, '#f0c890'); c.set(9, 7, RED.base); c.set(6, 10, RED.base); },
  winter_feast: (c) => { c.ellipse(8, 11, 7.5, 3.6, WHITE); c.ellipse(8, 9, 5, 3.2, WOOD.light); c.ellipse(7, 8, 2.4, 1.4, WOOD.hi); c.set(3, 10, PEACH.shade); c.set(13, 10, LEAF.base); c.set(12, 9, RED.base); c.vline(10, 5, 7, LEAF.shade); },
  marshmallow: (c) => { c.line(2, 14, 11, 5, WOOD.light); c.rect(9, 2, 5, 5, CREAM.base); c.rect(9, 5, 5, 2, '#e0a868'); c.set(10, 3, WHITE); },
  painting: (c) => { c.rect(2, 3, 12, 10, WOOD.light); c.rect(3, 4, 10, 8, CREAM.base); c.circle(6, 7, 2, ROSE.base); c.rect(8, 8, 4, 3, SKY.base); c.set(10, 5, GOLD.base); },
};
export const ACTIVITY_ICON_ORDER = Object.keys(ACTIVITY_ICONS);

// ================================================================ mini-game props (16x16 frames)
const PROPS = {
  bubble: (c) => { c.circle(8, 8, 7, '#bfe8f8'); c.circle(8, 8, 5.6, '#e2f6ff'); c.set(5, 5, WHITE); c.set(6, 4, WHITE); c.set(4, 6, WHITE); },
  bubble_gold: (c) => { c.circle(8, 8, 7, GOLD.base); c.circle(8, 8, 5.6, GOLD.hi); c.set(5, 5, WHITE); c.set(6, 4, WHITE); c.set(8, 8, WHITE); },
  bubble_soap: (c) => { c.circle(8, 8, 7, '#c8acff'); c.circle(8, 8, 5.6, '#e4d8ff'); c.set(6, 9, INK); c.set(10, 9, INK); c.hline(6, 10, 11, INK); },
  pop: (c) => { for (const [x, y] of [[8, 1], [15, 8], [8, 15], [1, 8], [3, 3], [13, 3], [13, 13], [3, 13]]) c.line(8, 8, x, y, '#bfe8f8'); c.clear(8, 8); },
  arrow_left: (c) => { c.poly([[1, 8], [8, 1], [8, 5], [15, 5], [15, 11], [8, 11], [8, 15]], ROSE.base); c.hline(8, 14, 6, ROSE.hi); },
  arrow_up: (c) => { c.poly([[8, 1], [15, 8], [11, 8], [11, 15], [5, 15], [5, 8], [1, 8]], GOLD.base); c.vline(6, 9, 14, GOLD.hi); },
  arrow_down: (c) => { c.poly([[8, 15], [15, 8], [11, 8], [11, 1], [5, 1], [5, 8], [1, 8]], MINT.base); c.vline(6, 2, 7, MINT.hi); },
  arrow_right: (c) => { c.poly([[15, 8], [8, 1], [8, 5], [1, 5], [1, 11], [8, 11], [8, 15]], SKY.base); c.hline(2, 8, 6, SKY.hi); },
  paw: (c) => { c.ellipse(8, 10, 4, 3.4, ROSE.shade); for (const [x, y] of [[3, 5], [6.5, 3], [10, 3], [13, 5]]) c.circle(x, y, 1.7, ROSE.shade); },
  bone: (c) => { c.rect(4, 7, 8, 3, CREAM.base); for (const [x, y] of [[3, 6], [3, 10], [13, 6], [13, 10]]) c.circle(x, y, 2, CREAM.base); c.hline(4, 11, 7, WHITE); },
  claw: (c) => { c.rect(6, 0, 4, 4, STEEL.base); c.rect(4, 4, 8, 3, STEEL.shade); c.line(4, 7, 2, 12, STEEL.deep); c.line(11, 7, 13, 12, STEEL.deep); c.line(2, 12, 4, 14, STEEL.deep); c.line(13, 12, 11, 14, STEEL.deep); },
  claw_shut: (c) => { c.rect(6, 0, 4, 4, STEEL.base); c.rect(4, 4, 8, 3, STEEL.shade); c.line(4, 7, 5, 12, STEEL.deep); c.line(11, 7, 10, 12, STEEL.deep); c.line(5, 12, 7, 14, STEEL.deep); c.line(10, 12, 8, 14, STEEL.deep); },
  board: (c) => { c.rect(0, 0, 16, 16, CREAM.base); c.rect(1, 1, 14, 14, '#fff8ea'); },
  star_big: (c) => { c.poly([[8, 0], [10, 6], [16, 6], [11, 10], [13, 16], [8, 12], [3, 16], [5, 10], [0, 6], [6, 6]], GOLD.base); c.set(8, 6, GOLD.hi); },
};
export const PROP_ORDER = Object.keys(PROPS);
export function buildActivityProps() {
  const frames = PROP_ORDER.map((id) => {
    const c = new PixelCanvas(16, 16);
    PROPS[id](c);
    if (!['pop', 'board'].includes(id)) c.outline(INK);
    return c;
  });
  return sheet([frames], 16, 16);
}
