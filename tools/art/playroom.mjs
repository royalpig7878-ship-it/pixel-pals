// Placeholder art for Phase 6: the playroom (furniture + surfaces) and the mini-games
// (backgrounds, cards, props). Same conventions as home.mjs: furniture anchored bottom-centre,
// ink outline, shared palette.
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, RED } from './palette.mjs';

const STONE = { hi: '#d8d0d8', base: '#aaa0ae', shade: '#7e7484' };

// ---------------------------------------------------------------- surfaces
/** Playroom wall: lilac with little gold stars and dots. */
export function buildWallpaperStars() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, '#d6cdf2');
  const star = (x, y, col) => { c.set(x, y, col); c.set(x - 1, y, col); c.set(x + 1, y, col); c.set(x, y - 1, col); c.set(x, y + 1, col); };
  star(8, 9, GOLD.hi);
  star(24, 25, GOLD.hi);
  c.set(8, 9, '#fffbe0');
  c.set(24, 25, '#fffbe0');
  for (const [x, y] of [[24, 7], [6, 24], [16, 16]]) c.set(x, y, '#ebe5fb');
  for (const [x, y] of [[25, 7], [7, 24]]) c.set(x, y, '#c4b8e6');
  return c;
}

/** Playroom floor: interlocking foam play tiles in four pastel colours. */
export function buildFloorFoam() {
  const c = new PixelCanvas(32, 32);
  const cols = [['#bfe9cf', '#a3d8b9'], ['#ffd0b5', '#f2b897'], ['#c9e6fb', '#a8d0ee'], ['#fff0a8', '#f0d97a']];
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const [base, edge] = cols[ty * 2 + tx];
    c.rect(tx * 16, ty * 16, 16, 16, base);
    c.hline(tx * 16, tx * 16 + 15, ty * 16 + 15, edge);
    c.vline(tx * 16 + 15, ty * 16, ty * 16 + 15, edge);
  }
  // puzzle nubs: each tile pokes into its right and lower neighbour
  for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) {
    const [base] = cols[ty * 2 + tx];
    const rx = (tx * 16 + 16) % 32, by = (ty * 16 + 16) % 32;
    c.rect(rx, ty * 16 + 6, 2, 4, base);
    c.rect(tx * 16 + 6, by, 4, 2, base);
  }
  c.set(3, 3, '#ffffff'); c.set(19, 19, '#ffffff');
  return c;
}

// ---------------------------------------------------------------- furniture
/** Arcade cabinet: 3 frames (attract screen A/B, playing). */
function drawArcade(frame) {
  const W = 38, H = 64;
  const c = new PixelCanvas(W, H);
  const B = PLUM;
  // body
  c.rect(4, 4, 30, 58, B.base);
  c.rect(4, 4, 3, 58, B.hi);
  c.rect(31, 4, 3, 58, B.shade);
  // marquee
  c.rect(3, 2, 32, 9, GOLD.base);
  c.hline(3, 34, 2, GOLD.hi);
  c.hline(3, 34, 10, GOLD.shade);
  for (let x = 6; x < 33; x += 6) c.rect(x, 5, 3, 3, frame === 1 ? ROSE.base : WHITE);
  // screen bezel + screen
  c.rect(7, 13, 24, 19, INK);
  const scr = frame === 2 ? '#3a4f9a' : '#263064';
  c.rect(9, 15, 20, 15, scr);
  if (frame < 2) {
    // attract mode: a star and blinking "press start" dots
    const sx = frame ? 21 : 15;
    c.set(sx, 19, GOLD.hi); c.set(sx - 1, 20, GOLD.hi); c.set(sx, 20, GOLD.base); c.set(sx + 1, 20, GOLD.hi); c.set(sx, 21, GOLD.hi);
    if (frame === 0) c.hline(13, 24, 26, MINT.hi);
    c.set(11, 17, WHITE); c.set(26, 23, SKY.hi);
  } else {
    // playing: falling fruit and a little player
    c.rect(17, 26, 4, 2, PEACH.hi);
    c.set(13, 18, RED.hi); c.set(23, 21, RED.hi); c.set(19, 17, GOLD.hi);
  }
  c.hline(9, 28, 15, '#5a6fc0');
  // control panel (sloped)
  c.rect(5, 33, 28, 8, B.hi);
  c.hline(5, 32, 33, '#d3b4ea');
  c.rect(10, 35, 2, 3, INK); c.circle(11, 34.5, 1.8, RED.base); c.set(10, 34, RED.hi);
  c.circle(20, 37, 1.3, GOLD.base); c.circle(24, 36, 1.3, SKY.base); c.circle(28, 37, 1.3, MINT.base);
  // coin door + kick plate
  c.rect(14, 46, 10, 7, B.shade);
  c.rect(16, 48, 2, 3, GOLD.hi); c.rect(20, 48, 2, 3, GOLD.hi);
  c.rect(4, 57, 30, 5, B.deep);
  c.outline(INK);
  return c;
}
export const buildArcadeSheet = () => sheet([[drawArcade(0), drawArcade(1), drawArcade(2)]], 38, 64);

/** Painted toy chest: closed / open. */
function drawToyChest(open) {
  const W = 44, H = 40;
  const c = new PixelCanvas(W, H);
  const y0 = 16;
  if (open) {
    // lid tipped back, toys peeking out
    c.rect(5, 2, 34, 9, WOOD.mid);
    c.hline(5, 38, 2, WOOD.light);
    c.rect(5, 10, 34, 6, WOOD.deep);
    c.circle(13, 14, 4, RED.base); c.set(12, 12, RED.hi);
    c.rect(21, 10, 7, 7, SKY.base); c.hline(21, 27, 10, SKY.hi);
    c.circle(33, 14, 3.5, GOLD.base);
  } else {
    c.rect(4, 8, 36, 9, WOOD.light);
    c.ellipse(22, 9, 18, 3, WOOD.hi);
    c.hline(4, 39, 16, WOOD.mid);
  }
  // box
  c.rect(4, y0, 36, 22, WOOD.light);
  c.rect(4, y0, 2, 22, WOOD.hi);
  c.rect(38, y0, 2, 22, WOOD.mid);
  // painted stripes
  c.rect(6, y0 + 5, 32, 3, ROSE.base);
  c.rect(6, y0 + 12, 32, 3, SKY.base);
  c.hline(6, 37, y0 + 5, ROSE.hi);
  c.hline(6, 37, y0 + 12, SKY.hi);
  // latch
  c.rect(20, y0 + 1, 4, 4, GOLD.base);
  c.set(21, y0 + 2, GOLD.hi);
  c.rect(4, y0 + 21, 36, 1, WOOD.deep);
  c.outline(INK);
  return c;
}
export const buildToyChestSheet = () => sheet([[drawToyChest(false), drawToyChest(true)]], 44, 40);

export function buildBeanbag() {
  const W = 44, H = 30;
  const c = new PixelCanvas(W, H);
  c.ellipse(22, 19, 20, 10, PERI.shade);
  c.ellipse(22, 17, 19, 10, PERI.base);
  c.ellipse(16, 13, 11, 7, PERI.hi);
  c.ellipse(28, 18, 10, 5, PERI.base);
  c.line(22, 10, 26, 18, PERI.shade);
  c.hline(8, 36, 27, PERI.deep);
  c.set(12, 10, WHITE); c.set(13, 10, WHITE);
  c.outline(INK);
  return c;
}

export function buildToyBlocks() {
  const W = 30, H = 26;
  const c = new PixelCanvas(W, H);
  const block = (x, y, col, letter) => {
    c.rect(x, y, 11, 11, col.base);
    c.hline(x, x + 10, y, col.hi);
    c.vline(x + 10, y, y + 10, col.shade);
    c.hline(x, x + 10, y + 10, col.shade);
    c.map(letter, { w: WHITE }, x + 3, y + 3);
  };
  const A = ['.w.', 'w.w', 'www', 'w.w', 'w.w'];
  const B = ['ww.', 'w.w', 'ww.', 'w.w', 'ww.'];
  const C = ['.ww', 'w..', 'w..', 'w..', '.ww'];
  block(2, 14, RED, A);
  block(15, 14, SKY, B);
  block(8, 3, GOLD, C);
  c.outline(INK);
  return c;
}

/** Wall shelf; frames 0-4 show more trophies as achievements are unlocked. */
function drawTrophyShelf(n) {
  const W = 60, H = 30;
  const c = new PixelCanvas(W, H);
  c.rect(2, 22, 56, 4, WOOD.light);
  c.hline(2, 57, 22, WOOD.hi);
  c.hline(2, 57, 25, WOOD.mid);
  c.rect(8, 26, 3, 3, WOOD.mid); c.rect(49, 26, 3, 3, WOOD.mid);
  const cup = (x, h, col) => {
    c.rect(x + 1, 21 - 2, 6, 2, WOOD.dark);
    c.rect(x + 3, 21 - 4, 2, 2, col.shade);
    c.rect(x, 21 - h, 8, h - 4, col.base);
    c.rect(x + 1, 21 - h, 2, h - 5, col.hi);
    c.set(x - 1, 21 - h + 1, col.base); c.set(x + 8, 21 - h + 1, col.base);
  };
  const cups = [[24, 14, GOLD], [12, 11, { hi: '#f4f4f8', base: '#cfd2dc', shade: '#9ea2b2' }], [36, 11, PEACH], [4, 9, MINT], [46, 10, SKY]];
  for (let i = 0; i < Math.min(5, [0, 1, 2, 3, 5][n]); i++) cup(...cups[i]);
  if (n === 0) {
    // a little ribbon on the empty shelf
    c.rect(26, 15, 6, 6, ROSE.base);
    c.set(28, 21, ROSE.shade); c.set(29, 21, ROSE.shade);
  }
  c.outline(INK);
  return c;
}
export const buildTrophyShelfSheet = () => sheet([[0, 1, 2, 3, 4].map(drawTrophyShelf)], 60, 30);

/** Rainbow play rug (floor decal). */
export function buildRainbowRug() {
  const W = 120, H = 34;
  const c = new PixelCanvas(W, H);
  const rings = [ROSE.hi, PEACH.hi, GOLD.hi, MINT.hi, SKY.hi, PERI.hi];
  rings.forEach((col, i) => c.ellipse(60, 17, 58 - i * 8, 16 - i * 2.3, col));
  c.ellipse(60, 17, 10, 3, CREAM.base);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- mini-games
/** Daylight meadow for Berry Catch and Hop Hop (480x270). Grass starts at y=222. */
export function buildMeadow(W = 480, H = 270, foot = 48) {
  const D = H - foot - 222; // upright phones: more sky, and more ground for the finger
  const c = new PixelCanvas(W, H);
  const sky = ['#9ed8ff', '#aadeff', '#b6e3ff', '#c4e9ff', '#d2eeff', '#e0f4ff', '#ecf8ff'];
  for (let y = 0; y < 200 + D; y++) c.hline(0, W - 1, y, sky[Math.min(sky.length - 1, Math.floor((y * 200) / (200 + D) / 26))]);
  // far hills
  for (let x = 0; x < W; x++) {
    const h = D + 168 + Math.round(Math.sin(x / 47) * 9 + Math.sin(x / 19 + 1) * 4);
    c.vline(x, h, D + 205, '#a9dcb6');
  }
  // near hills
  for (let x = 0; x < W; x++) {
    const h = D + 188 + Math.round(Math.sin(x / 61 + 2) * 8 + Math.sin(x / 23) * 3);
    c.vline(x, h, D + 222, '#82c993');
    if (x % 37 === 5) { c.rect(x, h - 9, 3, 9, WOOD.mid); c.circle(x + 1, h - 12, 5, '#5faa6f'); c.circle(x, h - 14, 3, '#76bf84'); }
  }
  // grass band + soil
  c.rect(0, D + 222, W, foot, LEAF.base);
  c.hline(0, W - 1, D + 222, LEAF.hi);
  c.rect(0, D + 246, W, foot - 24, '#b98258');
  c.hline(0, W - 1, D + 246, '#a06c46');
  const r = rng(61);
  for (let i = 0; i < 140; i++) {
    const x = Math.floor(r() * W), y = D + 224 + Math.floor(r() * 20);
    c.set(x, y, r() < 0.5 ? LEAF.hi : LEAF.shade);
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * W), y = D + 226 + Math.floor(r() * 16);
    const col = [ROSE.hi, GOLD.hi, WHITE, PERI.hi][i % 4];
    c.set(x, y, col); c.set(x - 1, y, col); c.set(x + 1, y, col); c.set(x, y - 1, col); c.set(x, y, GOLD.base);
  }
  for (let i = 0; i < 40; i++) c.set(Math.floor(r() * W), D + 250 + Math.floor(r() * (foot - 30)), '#cf9a70');
  // sun
  const sx = Math.round(W * 0.85), sy = 46 + Math.round(D * 0.2);
  c.circle(sx, sy, 18, '#fff3b8');
  c.circle(sx, sy, 14, GOLD.hi);
  return c;
}

/** Scrolling ground tile for Hop Hop (32x48): grass edge over soil, matching the meadow. */
export function buildGroundTile() {
  const c = new PixelCanvas(32, 48);
  c.rect(0, 0, 32, 24, LEAF.base);
  c.hline(0, 31, 0, LEAF.hi);
  for (const [x, y] of [[3, 4], [11, 9], [20, 3], [27, 13], [7, 17], [16, 20]]) { c.set(x, y, LEAF.hi); c.set(x + 1, y + 1, LEAF.shade); }
  c.rect(0, 24, 32, 24, '#b98258');
  c.hline(0, 31, 24, '#a06c46');
  for (const [x, y] of [[5, 30], [18, 36], [26, 29], [10, 42]]) c.set(x, y, '#cf9a70');
  return c;
}

/** Tablecloth tile for Memory Match (32x32 gingham). */
export function buildClothTile() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, '#fde8ea');
  for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) {
    c.set(i, j, '#f7c7cf');
    c.set(j, i, '#f7c7cf');
  }
  c.rect(0, 0, 8, 8, '#efaab6');
  return c;
}

/** Memory cards (30x36): back, face, matched face. */
function drawCard(kind) {
  const W = 30, H = 36;
  const c = new PixelCanvas(W, H);
  if (kind === 'back') {
    c.rect(1, 1, 28, 34, PLUM.base);
    c.strokeRect(3, 3, 24, 30, PLUM.hi);
    const star = (x, y) => { c.set(x, y, GOLD.hi); c.set(x - 1, y, GOLD.base); c.set(x + 1, y, GOLD.base); c.set(x, y - 1, GOLD.base); c.set(x, y + 1, GOLD.base); };
    star(15, 18); star(8, 9); star(22, 27); star(22, 9); star(8, 27);
  } else {
    c.rect(1, 1, 28, 34, CREAM.base);
    c.hline(1, 28, 1, WHITE);
    c.strokeRect(3, 3, 24, 30, kind === 'match' ? MINT.base : CREAM.shade);
    if (kind === 'match') c.strokeRect(2, 2, 26, 32, MINT.hi);
  }
  c.outline(INK);
  return c;
}
export const buildCardSheet = () => sheet([[drawCard('back'), drawCard('face'), drawCard('match')]], 30, 36);

/** Mini-game props (16x16): berry, golden berry, pebble, star, block. */
export function buildGameProps() {
  const berry = (gold) => {
    const c = new PixelCanvas(16, 16);
    const col = gold ? GOLD : RED;
    c.circle(8, 9.5, 5, col.base);
    c.ellipse(8, 10.5, 4.5, 4, col.shade, (nx, ny) => nx + ny > 0.8);
    c.set(6, 7, col.hi); c.set(7, 7, col.hi); c.set(6, 8, col.hi);
    for (const [x, y] of [[9, 9], [7, 11], [10, 12]]) c.set(x, y, gold ? WHITE : RED.hi);
    c.rect(7, 3, 2, 2, LEAF.base); c.set(9, 3, LEAF.hi); c.set(6, 4, LEAF.shade);
    if (gold) { c.set(13, 4, WHITE); c.set(2, 9, GOLD.hi); }
    c.outline(INK);
    return c;
  };
  const pebble = () => {
    const c = new PixelCanvas(16, 16);
    c.ellipse(8, 10, 6, 4.5, STONE.base);
    c.ellipse(8, 11, 5.5, 3.5, STONE.shade, (nx, ny) => ny > 0.3);
    c.set(5, 8, STONE.hi); c.set(6, 8, STONE.hi);
    c.outline(INK);
    return c;
  };
  const star = () => {
    const c = new PixelCanvas(16, 16);
    c.poly([[8, 1], [10, 6], [15, 6], [11, 9], [13, 14], [8, 11], [3, 14], [5, 9], [1, 6], [6, 6]], GOLD.base);
    c.poly([[8, 3], [9, 7], [7, 7]], GOLD.hi);
    c.set(7, 9, WHITE);
    c.outline(INK);
    return c;
  };
  const block = () => {
    const c = new PixelCanvas(16, 16);
    c.rect(1, 2, 14, 13, WOOD.light);
    c.hline(1, 14, 2, WOOD.hi);
    c.vline(14, 2, 14, WOOD.mid);
    c.hline(1, 14, 14, WOOD.mid);
    c.strokeRect(3, 4, 10, 9, WOOD.mid);
    c.line(4, 5, 11, 11, WOOD.mid);
    c.outline(INK);
    return c;
  };
  const ball = (P, stripe) => {
    const c = new PixelCanvas(16, 16);
    c.circle(8, 8, 6, P.base);
    c.ellipse(8, 8, 6, 6, P.shade, (nx, ny) => nx + ny > 0.75);
    if (stripe) { c.ellipse(8, 8, 2.2, 6, stripe); c.ellipse(13, 8, 2, 5, SKY.base, (nx, ny, d, x, y) => (x - 7.5) ** 2 + (y - 7.5) ** 2 < 34); }
    else c.hline(2, 13, 8, WHITE);
    c.set(5, 5, P.hi); c.set(6, 4, WHITE); c.set(5, 4, P.hi);
    c.outline(INK);
    return c;
  };
  const chest = () => {
    const c = new PixelCanvas(16, 16);
    c.rect(1, 7, 14, 8, WOOD.mid); c.ellipse(8, 7.5, 7, 5, WOOD.light, (nx, ny) => ny < 0);
    c.hline(1, 14, 7, GOLD.base); c.vline(3, 3, 14, GOLD.base); c.vline(12, 3, 14, GOLD.base); c.rect(7, 6, 2, 4, GOLD.hi);
    c.outline(INK);
    return c;
  };
  const coins = () => {
    const c = new PixelCanvas(16, 16);
    for (const [x, y] of [[5, 12], [11, 12], [8, 10], [6, 7.5], [10, 7.5]]) { c.ellipse(x, y, 3.4, 2, GOLD.shade); c.ellipse(x, y - 0.8, 3.2, 1.7, GOLD.base); c.set(x - 1, y - 1, GOLD.hi); }
    c.outline(INK);
    return c;
  };
  return sheet([[berry(false), berry(true), pebble(), star(), block(), ball(RED), ball(GOLD), ball({ hi: WHITE, base: CREAM.base, shade: CREAM.shade }, ROSE.base), chest(), coins()]], 16, 16);
}
export const GAME_PROP_ORDER = ['berry', 'golden', 'pebble', 'star', 'block', 'ball', 'ball_gold', 'ball_beach', 'chest', 'coins'];

