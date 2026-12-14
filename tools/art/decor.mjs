// Placeholder art for Phase 7 (customization): shop furniture, decorations, rugs and the
// wallpaper / wall panel / floor tiles of the four themed sets (ocean, forest, candy, space),
// plus the thumbnail sheet used by the shop and the decorate drawer.
// Same conventions as home.mjs: furniture anchored bottom-centre, ink outline, shared palette.
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import {
  INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, TERRA, RED, TRIM,
} from './palette.mjs';

const SEA = { hi: '#bdeef2', base: '#7fd0dc', shade: '#4fa8c0', deep: '#2f7698' };
const SAND = { hi: '#fff0cc', base: '#f3dba6', shade: '#dcbd82', deep: '#b8945c' };
const STEEL = { hi: '#e3e6f2', base: '#b5bbd2', shade: '#8389a8', deep: '#565b7c' };
const SPACE = { hi: '#5a63a8', base: '#2c3168', shade: '#20244f', deep: '#161938' };

const star = (c, x, y, col, mid = col) => {
  c.set(x, y - 1, col); c.set(x - 1, y, col); c.set(x + 1, y, col); c.set(x, y + 1, col); c.set(x, y, mid);
};
const heart = (c, x, y, col) => c.map(['w.w', 'www', '.w.'], { w: col }, x, y);

// ================================================================ surfaces
// ---------------------------------------------------------------- ocean
export function buildWallpaperOcean() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, '#a9dfe8');
  const wave = [2, 1, 0, 0, 0, 0, 1, 2, 3, 4, 4, 4, 4, 4, 3, 3];
  for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x++) {
    const dy = wave[(x + y) % 16];
    c.set(x, y + dy, '#c6ecf2');
    c.set(x, y + dy + 1, '#95d0dd');
  }
  // little fish and bubble trails
  c.map(['..pp..p', '.pppppp', 'pkpppp.', '.pppppp', '..pp..p'], { p: '#ffb58e', k: INK }, 5, 12);
  c.set(3, 10, WHITE); c.set(4, 7, WHITE); c.set(2, 5, '#dff6f9');
  c.map(['p..pp..', 'pppppp.', '.ppppkp', 'pppppp.', 'p..pp..'], { p: '#ffe08a', k: INK }, 20, 25);
  c.set(28, 22, WHITE); c.set(29, 19, WHITE);
  return c;
}

export function buildPanelOcean() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, '#f2f8f6');
  for (let x = 0; x < 32; x += 8) { c.vline(x, 5, 35, '#b9d3d6'); c.vline(x + 1, 5, 35, WHITE); }
  c.rect(0, 0, 32, 5, SEA.shade);
  c.hline(0, 31, 0, SEA.base);
  c.hline(0, 31, 4, SEA.deep);
  // rope moulding
  for (let x = 0; x < 32; x++) c.set(x, 2, x % 4 < 2 ? SAND.hi : SAND.shade);
  return c;
}

export function buildFloorSand() {
  const c = new PixelCanvas(64, 40);
  c.rect(0, 0, 64, 40, SAND.base);
  const r = rng(71);
  for (let y = 5; y < 40; y += 10) for (let x = 0; x < 64; x++) {
    const dy = Math.round(Math.sin(((x + y * 3) / 64) * Math.PI * 4) * 1.4);
    c.set(x, y + dy, SAND.shade);
    c.set(x, y + dy + 1, SAND.hi);
  }
  for (let i = 0; i < 70; i++) c.set(Math.floor(r() * 64), Math.floor(r() * 40), r() < 0.5 ? SAND.hi : SAND.shade);
  // shell and starfish
  c.map(['.ppp.', 'pwpwp', 'pwpwp', '.www.'], { p: ROSE.hi, w: WHITE }, 12, 12);
  c.map(['..o..', 'ooooo', '.ooo.', 'o...o'], { o: PEACH.shade }, 44, 31);
  return c;
}

// ---------------------------------------------------------------- forest
export function buildWallpaperForest() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, '#cfe3bd');
  // birch trunks
  for (const x of [4, 20]) {
    c.rect(x, 0, 5, 32, '#f3efe2');
    c.vline(x + 4, 0, 31, '#d6d2c0');
    for (const y of [4, 13, 22, 29]) c.hline(x + (y % 2), x + 1 + (y % 2), (y + x) % 32, '#7c7466');
  }
  const leaf = (x, y, col) => { c.set(x, y, col); c.set(x + 1, y, col); c.set(x + 1, y + 1, col); c.set(x, y + 1, col); c.set(x + 2, y + 1, col); };
  for (const [x, y] of [[11, 5], [14, 18], [27, 10], [28, 25], [0, 16], [12, 27]]) leaf(x, y, '#9cc586');
  for (const [x, y] of [[15, 9], [28, 3], [1, 26]]) leaf(x, y, '#b5d69f');
  return c;
}

export function buildPanelForest() {
  const c = new PixelCanvas(32, 36);
  // split-log fence with a mossy top rail
  for (let x = 0; x < 32; x += 8) {
    c.rect(x, 4, 8, 32, WOOD.mid);
    c.vline(x + 1, 5, 35, WOOD.light);
    c.vline(x + 7, 4, 35, WOOD.deep);
    c.vline(x + 5, 8, 20 + (x % 5), WOOD.dark);
  }
  c.rect(0, 0, 32, 4, LEAF.shade);
  for (let x = 0; x < 32; x++) c.set(x, 4 + ((x * 7) % 3 === 0 ? 1 : 0), LEAF.shade);
  for (let x = 0; x < 32; x += 3) c.set(x, 1, LEAF.hi);
  c.hline(0, 31, 0, LEAF.base);
  return c;
}

export function buildFloorMoss() {
  const c = new PixelCanvas(64, 40);
  c.rect(0, 0, 64, 40, '#8cc07a');
  const r = rng(73);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(r() * 64), y = Math.floor(r() * 40);
    for (let k = 0; k < 5; k++) c.set((x + k) % 64, y, '#82b571');
  }
  for (let i = 0; i < 80; i++) {
    const x = Math.floor(r() * 64), y = Math.floor(r() * 40);
    c.set(x, y, r() < 0.5 ? '#a8d496' : '#74a765');
    c.set(x, (y + 1) % 40, '#74a765');
  }
  for (const [x, y, col] of [[10, 8, WHITE], [36, 20, GOLD.hi], [54, 33, ROSE.hi], [22, 31, WHITE]]) star(c, x, y, col, GOLD.base);
  return c;
}

// ---------------------------------------------------------------- candy
export function buildWallpaperCandy() {
  const c = new PixelCanvas(32, 32);
  for (let x = 0; x < 32; x++) c.vline(x, 0, 31, x % 16 < 8 ? '#ffdbe4' : '#fff0f3');
  const lolly = (x, y, a, b) => {
    c.circle(x + 0.5, y + 0.5, 3, a);
    c.set(x, y, b); c.set(x + 1, y - 1, b); c.set(x - 1, y + 1, b); c.set(x + 1, y + 1, b);
    c.vline(x, y + 4, y + 7, '#e8c7a8');
  };
  lolly(4, 6, ROSE.base, WHITE);
  lolly(20, 20, MINT.base, WHITE);
  for (const [x, y, col] of [[12, 4, SKY.base], [27, 8, GOLD.base], [11, 21, PERI.base], [28, 28, ROSE.base], [5, 27, GOLD.base]]) { c.set(x, y, col); c.set(x + 1, y, col); }
  return c;
}

export function buildPanelCandy() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, '#ffc4d2');
  c.strokeRect(3, 12, 26, 20, '#f39ab0');
  c.hline(4, 27, 13, '#ffe3ea');
  c.vline(4, 13, 30, '#ffe3ea');
  heart(c, 14, 20, WHITE);
  // dripping icing with sprinkles
  c.rect(0, 0, 32, 5, WHITE);
  const drip = [2, 3, 4, 4, 3, 1, 0, 0, 1, 2, 2, 1, 0, 0, 1, 3];
  for (let x = 0; x < 32; x++) {
    const d = drip[x % 16];
    if (d) c.vline(x, 5, 4 + d, WHITE);
    c.set(x, 5 + d, '#f39ab0');
  }
  for (const [x, col] of [[3, ROSE.base], [10, SKY.shade], [17, GOLD.base], [25, MINT.shade]]) { c.set(x, 2, col); c.set(x + 1, 2, col); }
  return c;
}

export function buildFloorWafer() {
  const c = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y += 8) for (let x = 0; x < 32; x += 8) {
    const pink = (x / 8 + y / 8) % 2 === 0;
    const lo = pink ? '#eeb0bf' : '#e6c99f', hi = pink ? '#ffe9ee' : '#fff8ea';
    c.rect(x, y, 8, 8, pink ? '#ffd3dc' : '#fbe9cf');
    c.hline(x, x + 7, y, hi); c.vline(x, y, y + 7, hi);
    c.hline(x, x + 7, y + 7, lo); c.vline(x + 7, y, y + 7, lo);
  }
  return c;
}

// ---------------------------------------------------------------- space
export function buildWallpaperSpace() {
  const c = new PixelCanvas(64, 32);
  c.rect(0, 0, 64, 32, SPACE.base);
  const r = rng(77);
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(r() * 64), y = Math.floor(r() * 32);
    for (let k = 0; k < 7; k++) c.set((x + k) % 64, y, '#323873');
  }
  for (let i = 0; i < 26; i++) c.set(Math.floor(r() * 64), Math.floor(r() * 32), ['#8f98dc', '#d7dcff', '#ffe9a8'][i % 3]);
  star(c, 10, 8, '#ffe9a8', WHITE);
  star(c, 50, 25, '#bcd9ff', WHITE);
  // ringed planet
  c.circle(34, 12, 4, '#f08fb0');
  c.hline(32, 36, 10, '#ffb9cf');
  c.line(28, 15, 40, 9, '#ffe0a0');
  c.hline(33, 35, 12, '#f08fb0');
  // crescent moon
  c.circle(17, 24, 3, '#ffe9a8');
  c.circle(18.5, 23, 2.5, SPACE.base);
  return c;
}

export function buildPanelSpace() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, STEEL.base);
  c.rect(0, 0, 32, 4, STEEL.hi);
  c.hline(0, 31, 4, STEEL.deep);
  c.strokeRect(1, 7, 30, 26, STEEL.shade);
  c.hline(2, 29, 8, STEEL.hi);
  for (const [x, y] of [[4, 11], [27, 11], [4, 29], [27, 29]]) c.set(x, y, STEEL.deep);
  // light strip and buttons
  c.rect(7, 18, 18, 5, SPACE.shade);
  c.hline(8, 23, 20, '#7be0ff');
  for (const [x, col] of [[9, RED.base], [13, GOLD.base], [17, MINT.base]]) { c.set(x, 27, col); c.set(x + 1, 27, col); }
  return c;
}

export function buildFloorMoon() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, '#8d92b8');
  for (const [x, y] of [[0, 0], [16, 16]]) c.rect(x, y, 16, 16, '#979cc2');
  for (let k = 0; k < 32; k += 16) {
    c.hline(0, 31, k, '#b3b8da'); c.vline(k, 0, 31, '#b3b8da');
    c.hline(0, 31, k + 15, '#6d7299'); c.vline(k + 15, 0, 31, '#6d7299');
  }
  for (let y = 0; y < 32; y += 16) for (let x = 0; x < 32; x += 16) for (const [dx, dy] of [[2, 2], [12, 2], [2, 12], [12, 12]]) c.set(x + dx, y + dy, '#5d628a');
  c.hline(5, 10, 8, '#c4efff');
  c.hline(21, 26, 24, '#c4efff');
  return c;
}

// ================================================================ furniture
export function buildBedCanopy() {
  const W = 84, H = 78;
  const c = new PixelCanvas(W, H);
  const post = (x) => {
    c.rect(x, 8, 4, 68, GOLD.shade); c.vline(x, 8, 75, GOLD.base); c.vline(x + 3, 8, 75, GOLD.deep);
    c.circle(x + 2, 6, 2.6, GOLD.base); c.set(x + 1, 5, GOLD.hi);
  };
  // back drape
  c.rect(6, 12, W - 12, 44, '#f3c3dc');
  for (let x = 8; x < W - 8; x += 6) { c.vline(x, 14, 55, '#e6a6c8'); c.vline(x + 1, 14, 55, '#ffdcec'); }
  post(2); post(W - 6);
  // canopy top with scallops
  c.rect(3, 8, W - 6, 6, ROSE.base);
  c.hline(3, W - 4, 8, ROSE.hi);
  for (let x = 4; x < W - 4; x += 8) { c.ellipse(x + 4, 14, 4, 3.5, ROSE.base, (nx, ny) => ny > 0); c.set(x + 4, 16, GOLD.hi); }
  // side curtains, tied
  for (const [x, d] of [[6, 1], [W - 15, -1]]) {
    for (let y = 14; y < 62; y++) {
      const w = y < 40 ? 9 - Math.floor((y - 14) / 6) : 5 + Math.floor((y - 40) / 8);
      const x0 = d > 0 ? x : x + 9 - w;
      for (let k = 0; k < w; k++) c.set(x0 + k, y, k % 3 === 0 ? ROSE.shade : k % 3 === 1 ? ROSE.hi : ROSE.base);
    }
    c.rect(d > 0 ? x : x + 4, 39, 5, 2, GOLD.base);
  }
  // mattress, pillow, blanket
  c.rect(6, 54, W - 12, 12, '#f7f1ec');
  c.ellipse(20, 52, 9, 5, WHITE);
  c.ellipse(20, 52, 9, 5, '#e6dde8', (nx, ny) => ny > 0.45);
  c.rect(32, 50, W - 38, 18, PLUM.hi);
  c.rect(32, 49, W - 38, 4, CREAM.base);
  c.hline(32, W - 7, 52, CREAM.shade);
  for (let y = 56; y < 66; y += 5) for (let x = 36 + (y % 2) * 4; x < W - 9; x += 8) heart(c, x, y, '#d3b4ea');
  // frame
  c.rect(4, 67, W - 8, 7, WOOD.light);
  c.hline(4, W - 5, 67, WOOD.hi);
  c.hline(4, W - 5, 73, WOOD.mid);
  c.rect(3, 74, 4, 3, WOOD.dark); c.rect(W - 7, 74, 4, 3, WOOD.dark);
  c.outline(INK);
  return c;
}

export function buildPetCushion() {
  const c = new PixelCanvas(50, 22);
  c.ellipse(25, 13, 24, 8, MINT.shade);
  c.ellipse(25, 11, 23, 8, MINT.base);
  c.ellipse(25, 10, 18, 5.5, CREAM.base);
  c.ellipse(25, 11, 16, 4.5, '#fffaf0');
  for (let x = 12; x < 40; x += 6) c.set(x, 17, MINT.hi);
  c.outline(INK);
  return c;
}

export function buildArmchair() {
  const c = new PixelCanvas(52, 48);
  const S = SEA;
  c.rect(9, 8, 34, 24, S.shade);
  c.ellipse(26, 9, 17, 7, S.shade);
  c.rect(12, 10, 28, 20, S.base);
  c.ellipse(26, 11, 14, 5, S.base);
  c.hline(18, 33, 7, S.hi);
  for (const [x, y] of [[19, 15], [26, 14], [33, 15], [22, 21], [30, 21]]) c.set(x, y, S.deep);
  c.rect(11, 28, 30, 8, S.hi);
  c.hline(11, 40, 35, S.shade);
  c.rect(8, 36, 36, 6, S.shade);
  c.hline(8, 43, 41, S.deep);
  for (const x of [2, 40]) { c.rect(x, 20, 10, 22, S.base); c.ellipse(x + 5, 21, 5, 4, S.hi); c.vline(x + 9, 23, 41, S.shade); }
  c.rect(5, 42, 3, 4, WOOD.dark); c.rect(44, 42, 3, 4, WOOD.dark);
  c.outline(INK);
  return c;
}

export function buildMushroomStool() {
  const c = new PixelCanvas(34, 30);
  c.rect(12, 15, 10, 12, CREAM.base);
  c.vline(21, 15, 26, CREAM.shade); c.vline(20, 17, 26, CREAM.shade);
  c.ellipse(17, 26, 7, 2, CREAM.shade);
  c.ellipse(17, 13, 16, 11, RED.base, (nx, ny) => ny < 0.35);
  c.ellipse(17, 13, 16, 11, RED.shade, (nx, ny) => ny < 0.35 && ny > 0.05);
  c.ellipse(11, 8, 4, 2, RED.hi);
  for (const [x, y, rx] of [[9, 11, 2.2], [18, 6, 2.6], [26, 11, 2.2], [17, 14, 1.6]]) c.ellipse(x, y, rx, rx * 0.8, WHITE);
  c.outline(INK);
  return c;
}

export function buildTeepee() {
  const c = new PixelCanvas(58, 66);
  // poles
  c.line(24, 1, 34, 14, WOOD.mid); c.line(34, 1, 24, 14, WOOD.mid); c.line(29, 1, 29, 12, WOOD.dark);
  c.line(25, 1, 35, 14, WOOD.dark);
  c.poly([[29, 9], [56, 64], [2, 64]], CREAM.base);
  c.poly([[29, 9], [56, 64], [44, 64]], CREAM.shade);
  // painted bands
  for (const [y, col] of [[26, ROSE.base], [42, SKY.shade]]) for (let k = 0; k < 3; k++) {
    const half = ((y + k - 9) / 55) * 27;
    for (let x = Math.ceil(30 - half); x < 28 + half; x++) c.set(x, y + k + (x % 4 < 2 ? 1 : 0), col);
  }
  // opening
  c.poly([[29, 24], [42, 64], [16, 64]], '#5b3a55');
  c.poly([[29, 30], [37, 64], [21, 64]], '#46293f');
  c.poly([[29, 24], [16, 64], [11, 64]], PEACH.hi);
  c.poly([[29, 24], [42, 64], [47, 64]], PEACH.base);
  // a string of bulbs
  for (const [x, y, col] of [[24, 19, GOLD.base], [29, 20, MINT.base], [34, 19, ROSE.base]]) { c.set(x, y, col); c.set(x, y + 1, col); }
  c.ellipse(29, 61, 9, 3, PERI.base);
  c.hline(24, 34, 59, PERI.hi);
  c.outline(INK);
  return c;
}

function drawFishTank(f) {
  const c = new PixelCanvas(56, 54);
  // stand
  c.rect(4, 36, 48, 15, WOOD.mid);
  c.hline(4, 51, 36, WOOD.hi);
  c.rect(8, 40, 18, 9, WOOD.dark); c.rect(30, 40, 18, 9, WOOD.dark);
  c.rect(9, 41, 16, 7, WOOD.light); c.rect(31, 41, 16, 7, WOOD.light);
  c.set(23, 44, GOLD.hi); c.set(33, 44, GOLD.hi);
  // tank
  c.rect(5, 6, 46, 30, STEEL.hi);
  c.rect(7, 8, 42, 26, SEA.base);
  c.rect(7, 8, 42, 3, SEA.hi);
  c.rect(7, 22, 42, 8, SEA.shade);
  c.rect(7, 30, 42, 4, SAND.base);
  c.hline(7, 48, 30, SAND.hi);
  // water plants sway
  for (const x of [12, 15, 41, 44]) for (let y = 17 + (x % 3) * 2; y < 31; y++) c.set(x + (Math.floor((y + f * 2) / 3) % 2), y, x % 2 ? LEAF.base : LEAF.shade);
  // a tiny castle
  c.rect(24, 25, 8, 6, ROSE.shade); c.rect(26, 22, 4, 3, ROSE.base); c.rect(27, 28, 2, 3, INK);
  // two fish swim back and forth
  const x1 = [17, 20, 23, 20][f], x2 = [35, 32, 30, 33][f];
  c.map(['p..oo.', 'poooko', 'p..oo.'], { p: PEACH.shade, o: PEACH.base, k: INK }, x1, 14 + (f % 2));
  c.map(['.yy..y', 'ykyyyy', '.yy..y'], { y: GOLD.base, k: INK }, x2, 19 - (f % 2));
  for (const y of [24, 18, 12]) c.set(37 + (y % 4 ? 1 : 0), y - f, WHITE);
  c.vline(9, 12, 20, '#d8f6fa');
  // lid
  c.rect(4, 3, 48, 4, PERI.deep);
  c.hline(4, 51, 3, PERI.base);
  c.outline(INK);
  return c;
}
export const buildFishTankSheet = () => sheet([[0, 1, 2, 3].map(drawFishTank)], 56, 54);

export function buildTelescope() {
  const c = new PixelCanvas(42, 56);
  // tripod
  for (const [x, col] of [[7, WOOD.mid], [33, WOOD.mid], [20, WOOD.dark]]) { c.line(20, 27, x, 53, col); c.line(21, 27, x + 1, 53, WOOD.light); }
  c.hline(13, 28, 42, STEEL.shade);
  c.rect(17, 24, 7, 5, STEEL.shade);
  // tube pointing up to the right
  c.poly([[4, 29], [9, 34], [37, 12], [31, 4]], SPACE.hi);
  c.poly([[4, 29], [6, 31], [34, 8], [31, 4]], PERI.base);
  c.poly([[29, 5], [36, 14], [39, 11], [33, 2]], GOLD.base);
  c.line(31, 4, 33, 6, GOLD.hi);
  c.poly([[13, 21], [18, 27], [21, 25], [16, 19]], GOLD.shade);
  c.rect(2, 29, 5, 5, INK);
  c.rect(3, 30, 3, 3, STEEL.base);
  star(c, 24, 15, GOLD.hi);
  c.outline(INK);
  return c;
}

function drawRocket(f) {
  const c = new PixelCanvas(46, 64);
  // base
  c.rect(6, 55, 34, 7, STEEL.shade);
  c.hline(6, 39, 55, STEEL.hi);
  for (let i = 0; i < 6; i++) c.rect(9 + i * 5, 58, 2, 2, (i + f) % 2 ? GOLD.base : RED.base);
  c.rect(19, 48, 8, 7, STEEL.deep);
  if (f) { c.poly([[18, 47], [28, 47], [23, 54 + f]], GOLD.base); c.poly([[20, 47], [26, 47], [23, 51 + f]], WHITE); }
  // fins
  c.poly([[12, 32], [3, 47], [12, 46]], RED.shade);
  c.poly([[34, 32], [43, 47], [34, 46]], RED.deep);
  // body
  c.ellipse(23, 27, 12, 24, WHITE, (nx, ny) => ny < 0.82);
  c.ellipse(23, 27, 12, 24, '#dcd6e6', (nx, ny) => ny < 0.82 && nx > 0.45);
  c.ellipse(23, 27, 12, 24, RED.base, (nx, ny) => ny < -0.55);
  c.ellipse(23, 27, 12, 24, RED.shade, (nx, ny) => ny < -0.55 && nx > 0.35);
  c.rect(13, 40, 20, 3, RED.base);
  // window
  c.circle(23, 25, 6.5, GOLD.shade);
  c.circle(23, 25, 5, f === 2 ? '#ffe9a8' : SKY.base);
  c.set(21, 22, WHITE); c.set(20, 23, WHITE);
  c.outline(INK);
  return c;
}
export const buildRocketSheet = () => sheet([[0, 1, 2].map(drawRocket)], 46, 64);

function drawPiano(f) {
  const c = new PixelCanvas(58, 46);
  const B = ROSE;
  c.rect(3, 6, 52, 24, B.base);
  c.hline(3, 54, 7, B.hi);
  c.rect(3, 4, 52, 3, B.shade);
  // sheet music
  c.rect(9, 10, 40, 11, CREAM.base);
  for (const [x, y] of [[13, 17], [19, 15], [26, 16], [33, 14], [40, 17]]) { c.rect(x, y, 2, 2, INK); c.vline(x + 1, y - 3, y, INK); }
  // keys
  c.rect(2, 24, 54, 8, WHITE);
  for (let x = 6; x < 56; x += 5) c.vline(x, 24, 31, '#cfc6d6');
  for (let i = 0; i < 10; i++) if (i % 7 !== 2 && i % 7 !== 6) c.rect(5 + i * 5, 24, 3, 4, INK);
  if (f) { const x = f === 1 ? 12 : 37; c.rect(x, 28, 4, 4, GOLD.hi); c.rect(x + 10, 28, 4, 4, SKY.hi); }
  c.rect(2, 32, 54, 3, B.shade);
  c.rect(5, 35, 5, 9, B.base); c.rect(48, 35, 5, 9, B.base);
  c.vline(9, 35, 43, B.shade); c.vline(52, 35, 43, B.shade);
  c.rect(10, 35, 38, 2, B.deep);
  c.outline(INK);
  return c;
}
export const buildPianoSheet = () => sheet([[0, 1, 2].map(drawPiano)], 58, 46);

export function buildGumball() {
  const c = new PixelCanvas(30, 54);
  c.circle(15, 16, 12.5, '#e9f7fb');
  const r = rng(79);
  const cols = [RED.base, GOLD.base, MINT.base, SKY.shade, PERI.base, PEACH.base];
  for (let i = 0; i < 60; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 10.5;
    const x = 15 + Math.cos(a) * d, y = 17 + Math.sin(a) * d;
    if (y > 11) { c.circle(x, y, 1.6, cols[i % 6]); c.set(x - 1, y - 1, WHITE); }
  }
  c.vline(6, 11, 17, WHITE); c.vline(7, 9, 12, WHITE);
  c.rect(9, 1, 12, 4, RED.base); c.hline(9, 20, 1, RED.hi);
  c.poly([[6, 28], [24, 28], [26, 44], [4, 44]], RED.base);
  c.poly([[20, 28], [24, 28], [26, 44], [21, 44]], RED.shade);
  c.rect(5, 26, 20, 3, GOLD.base); c.hline(5, 24, 26, GOLD.hi);
  c.rect(11, 32, 8, 5, STEEL.base); c.circle(15, 34.5, 1.5, STEEL.deep);
  c.rect(11, 39, 8, 4, INK); c.set(14, 41, GOLD.base); c.set(15, 41, GOLD.base);
  c.rect(11, 44, 8, 5, STEEL.shade);
  c.ellipse(15, 50, 10, 2.5, RED.shade);
  c.outline(INK);
  return c;
}

// ================================================================ decorations
export function buildCactus() {
  const c = new PixelCanvas(24, 36);
  const G = LEAF;
  c.rect(9, 7, 7, 18, G.base); c.ellipse(12.5, 8, 3.5, 3.5, G.base);
  c.rect(3, 13, 4, 6, G.base); c.ellipse(5, 13, 2, 2, G.base); c.rect(5, 17, 5, 3, G.base);
  c.rect(18, 11, 4, 6, G.base); c.ellipse(20, 11, 2, 2, G.base); c.rect(15, 15, 5, 3, G.base);
  c.vline(10, 7, 23, G.hi); c.vline(14, 8, 23, G.shade);
  for (const [x, y] of [[12, 10], [12, 15], [12, 20], [4, 15], [20, 13]]) c.set(x, y, WHITE);
  c.circle(12.5, 3.5, 2, ROSE.base); c.set(12, 3, GOLD.hi);
  c.poly([[5, 24], [19, 24], [17, 35], [7, 35]], PERI.base);
  c.rect(4, 23, 16, 3, PERI.hi);
  c.vline(16, 27, 33, PERI.shade);
  for (let x = 7; x < 17; x += 3) c.set(x, 30, GOLD.hi);
  c.outline(INK);
  return c;
}

export function buildFlowerPot() {
  const c = new PixelCanvas(28, 38);
  for (const [x, y] of [[7, 12], [14, 8], [21, 13]]) c.line(x, y, 14, 26, LEAF.shade);
  c.ellipse(9, 21, 4, 2, LEAF.base); c.ellipse(19, 21, 4, 2, LEAF.base);
  const flower = (x, y, col) => {
    for (const [dx, dy] of [[0, -3], [3, -1], [2, 2], [-2, 2], [-3, -1]]) c.circle(x + dx + 0.5, y + dy + 0.5, 1.9, col.base);
    c.set(x - 1, y - 3, col.hi); c.circle(x + 0.5, y + 0.5, 1.6, GOLD.base);
  };
  flower(6, 12, ROSE); flower(14, 6, PEACH); flower(21, 13, PERI);
  c.poly([[7, 26], [21, 26], [19, 37], [9, 37]], CREAM.base);
  c.rect(6, 25, 16, 3, CREAM.shade);
  c.hline(6, 21, 25, WHITE);
  c.hline(9, 19, 32, SKY.shade); c.hline(9, 18, 34, SKY.base);
  c.outline(INK);
  return c;
}

export function buildHangingPlant() {
  const c = new PixelCanvas(28, 42);
  c.line(14, 1, 5, 15, CREAM.deep); c.line(14, 1, 23, 15, CREAM.deep); c.vline(14, 1, 14, CREAM.shade);
  c.poly([[4, 15], [24, 15], [20, 24], [8, 24]], TERRA.base);
  c.rect(3, 14, 22, 3, TERRA.hi);
  for (const [x, y0, y1] of [[4, 17, 34], [9, 18, 38], [14, 18, 30], [19, 18, 39], [23, 17, 33]]) {
    c.vline(x, y0, y1, LEAF.shade);
    for (let y = y0; y <= y1; y += 4) { c.ellipse(x - 1, y, 1.8, 1.4, LEAF.base); c.ellipse(x + 2, y + 2, 1.8, 1.4, LEAF.hi); }
  }
  for (const x of [8, 14, 20]) c.ellipse(x, 13, 3.5, 2.5, LEAF.base);
  c.outline(INK);
  return c;
}

function drawMoonLamp(on) {
  const c = new PixelCanvas(30, 46);
  const A = on ? { hi: '#fffbe0', base: '#ffe9a0', shade: '#f0cd6c' } : { hi: '#e9e6ee', base: '#cfcbdc', shade: '#aea8c2' };
  c.circle(15, 16, 13.5, A.base);
  c.ellipse(15, 16, 13.5, 13.5, A.shade, (nx, ny) => nx + ny > 0.75);
  for (const [x, y, r] of [[10, 11, 2.5], [19, 18, 3], [12, 22, 2], [20, 9, 1.5]]) { c.circle(x, y, r, A.shade); c.set(x - r + 1, y - 1, A.hi); }
  c.hline(8, 11, 5, A.hi); c.set(6, 7, A.hi);
  c.rect(13, 30, 4, 10, WOOD.mid); c.vline(13, 30, 39, WOOD.light);
  c.ellipse(15, 41, 10, 3, WOOD.mid); c.hline(8, 21, 39, WOOD.light);
  c.outline(INK);
  return c;
}
export const buildMoonLampSheet = () => sheet([[drawMoonLamp(true), drawMoonLamp(false)]], 30, 46);

function drawGlowshroom(on) {
  const c = new PixelCanvas(34, 40);
  const A = on ? { hi: '#e4fff2', base: '#8ff0cf', shade: '#4fc9a8' } : { hi: '#c3d8d2', base: '#8fb3a9', shade: '#6b9188' };
  const shroom = (x, y, r, h) => {
    c.rect(x - 1, y, 3, h, CREAM.base); c.vline(x + 1, y, y + h - 1, CREAM.shade);
    c.ellipse(x + 0.5, y, r, r * 0.85, A.base, (nx, ny) => ny < 0.25);
    c.ellipse(x + 0.5, y, r, r * 0.85, A.shade, (nx, ny) => ny < 0.25 && ny > -0.05);
    c.set(x - Math.floor(r / 2), y - Math.floor(r / 2), A.hi); c.set(x + 1, y - Math.floor(r * 0.6), A.hi); c.set(x + Math.floor(r / 2), y - 2, A.hi);
  };
  shroom(17, 11, 10, 24);
  shroom(7, 22, 6, 13);
  shroom(27, 25, 5.5, 10);
  c.ellipse(17, 36, 15, 3, LEAF.shade); c.ellipse(17, 35, 13, 2, LEAF.base);
  c.outline(INK);
  return c;
}
export const buildGlowshroomSheet = () => sheet([[drawGlowshroom(true), drawGlowshroom(false)]], 34, 40);

function drawFairyLights(on) {
  const W = 104;
  const c = new PixelCanvas(W, 18);
  const cols = [ROSE, GOLD, MINT, SKY, PERI];
  const yAt = (x) => 2 + Math.round(Math.sin(((x % 34) / 34) * Math.PI) * 7);
  for (let x = 1; x < W - 1; x++) c.set(x, yAt(x), LEAF.deep);
  for (let i = 0, x = 6; x < W - 4; x += 8, i++) {
    const p = cols[i % 5], y = yAt(x) + 1;
    c.rect(x - 1, y, 3, 4, on ? p.base : '#8f8499');
    c.set(x, y + 4, on ? p.base : '#8f8499');
    if (on) { c.set(x, y + 1, WHITE); c.set(x - 1, y, p.hi); }
  }
  for (const x of [1, 34, 68, 101]) c.rect(x, 1, 2, 3, GOLD.shade);
  c.outline(INK);
  return c;
}
export const buildFairyLightsSheet = () => sheet([[drawFairyLights(true), drawFairyLights(false)]], 104, 18);

export function buildWallClock() {
  const c = new PixelCanvas(26, 34);
  c.poly([[13, 1], [24, 9], [2, 9]], WOOD.dark);
  c.rect(4, 8, 18, 18, WOOD.mid); c.vline(5, 9, 25, WOOD.light);
  c.circle(13, 16, 7, CREAM.base);
  for (const [x, y] of [[13, 10], [13, 21], [7, 16], [18, 16]]) c.set(x, y, WOOD.dark);
  c.vline(13, 12, 16, INK); c.hline(13, 16, 16, INK);
  c.vline(10, 26, 31, GOLD.shade); c.vline(16, 26, 29, GOLD.shade);
  c.rect(9, 30, 3, 3, GOLD.base); c.rect(15, 28, 3, 3, GOLD.base);
  c.outline(INK);
  return c;
}

export function buildPosterSpace() {
  const c = new PixelCanvas(34, 42);
  c.rect(1, 1, 32, 40, WHITE);
  c.rect(3, 3, 28, 36, SPACE.base);
  c.circle(22, 12, 6, '#f2a35e'); c.hline(18, 25, 10, '#ffc98a'); c.hline(18, 26, 14, '#d27c3f'); c.line(13, 16, 30, 8, '#ffe9a8');
  c.map(['..w..', '.www.', '.wbw.', '.www.', 'rwwwr', 'r.y.r', '..y..'], { w: WHITE, b: SKY.shade, r: RED.base, y: GOLD.base }, 8, 20);
  for (const [x, y] of [[6, 7], [12, 6], [26, 24], [22, 30], [6, 33], [28, 32]]) c.set(x, y, GOLD.hi);
  c.hline(7, 26, 34, '#7be0ff'); c.hline(10, 23, 36, '#7be0ff');
  c.outline(INK);
  return c;
}

export function buildBunting() {
  const W = 104;
  const c = new PixelCanvas(W, 22);
  const cols = [ROSE, GOLD, SKY, MINT, PERI];
  const yAt = (x) => 2 + Math.round(Math.sin((x / W) * Math.PI) * 6);
  for (let i = 0, x = 4; x < W - 10; x += 12, i++) {
    const y = yAt(x + 5), p = cols[i % 5];
    c.poly([[x, y], [x + 10, y], [x + 5, y + 12]], p.base);
    c.hline(x, x + 9, y, p.hi);
    c.set(x + 4, y + 4, WHITE); c.set(x + 5, y + 4, WHITE);
  }
  for (let x = 1; x < W - 1; x++) c.set(x, yAt(x), CREAM.deep);
  c.outline(INK);
  return c;
}

function drawPorthole(phase) {
  const S = 48;
  const c = new PixelCanvas(S, S);
  const P = {
    day: ['#9ae4ee', '#5fc2d8', '#3d9fc0'], sunset: ['#f0a07c', '#b07aa8', '#5d6fae'], night: ['#24407a', '#1a2d60', '#121f48'],
  }[phase];
  c.circle(24, 24, 22, GOLD.shade);
  c.ellipse(24, 24, 22, 22, GOLD.base, (nx, ny) => nx + ny < 0.2);
  c.circle(24, 24, 17, GOLD.deep);
  c.ellipse(24, 24, 16, 16, P[0], (nx, ny) => ny < -0.25);
  c.ellipse(24, 24, 16, 16, P[1], (nx, ny) => ny >= -0.25 && ny < 0.4);
  c.ellipse(24, 24, 16, 16, P[2], (nx, ny) => ny >= 0.4);
  c.map(['p..ooo..', 'ppoooko.', 'ppoooooo', 'p..ooo..'], { p: PEACH.shade, o: PEACH.base, k: INK }, 20, 21);
  c.map(['.yy..', 'ykyyy', '.yy..'], { y: GOLD.hi, k: INK }, 14, 29);
  for (const [x, y] of [[31, 18], [32, 14], [30, 11], [14, 25], [13, 21]]) c.set(x, y, WHITE);
  for (let y = 30; y < 37; y++) { c.set(27 + (y % 2), y, LEAF.shade); c.set(31 + ((y + 1) % 2), y, LEAF.base); }
  c.line(14, 15, 18, 11, '#ffffff');
  for (let a = 0; a < 8; a++) c.circle(24 + Math.cos((a * Math.PI) / 4) * 19.5, 24 + Math.sin((a * Math.PI) / 4) * 19.5, 1.2, GOLD.hi);
  c.outline(INK);
  return c;
}
export const buildPortholeSheet = () => sheet([['day', 'sunset', 'night'].map(drawPorthole)], 48, 48);

// ================================================================ rugs (floor decals)
export function buildRugWave() {
  const W = 112, H = 32;
  const c = new PixelCanvas(W, H);
  c.ellipse(56, 16, 55, 15, SEA.deep);
  c.ellipse(56, 16, 52, 13.5, SEA.base);
  for (let y = 6; y < 28; y += 6) for (let x = 2; x < W - 2; x++) {
    const yy = y + Math.round(Math.sin((x + y * 5) / 5) * 1.5);
    if (((x - 56) / 49) ** 2 + ((yy - 16) / 12) ** 2 < 1) { c.set(x, yy, WHITE); c.set(x, yy + 1, SEA.hi); }
  }
  c.outline(INK);
  return c;
}

export function buildRugLeaf() {
  const c = new PixelCanvas(100, 34);
  c.poly([[2, 17], [16, 5], [40, 1], [68, 4], [90, 12], [98, 17], [90, 22], [68, 30], [40, 33], [16, 29]], LEAF.base);
  c.poly([[2, 17], [98, 17], [90, 22], [68, 30], [40, 33], [16, 29]], LEAF.shade);
  c.hline(4, 94, 17, LEAF.hi);
  for (let x = 16; x < 70; x += 12) { c.line(x, 17, x + 8, 8, LEAF.hi); c.line(x, 17, x + 8, 26, LEAF.base); }
  c.outline(INK);
  return c;
}

export function buildRugHeart() {
  const c = new PixelCanvas(84, 36);
  const draw = (m, col) => {
    c.ellipse(24, 12, 21 - m, 11 - m * 0.55, col);
    c.ellipse(60, 12, 21 - m, 11 - m * 0.55, col);
    c.poly([[4 + m, 14], [80 - m, 14], [42, 35 - m * 0.7]], col);
    c.rect(24, 8 + m, 36, 8, col);
  };
  draw(0, ROSE.shade); draw(3, ROSE.hi); draw(8, ROSE.base);
  c.outline(INK);
  return c;
}

export function buildRugGalaxy() {
  const c = new PixelCanvas(112, 34);
  const inside = (x, y, rx, ry) => ((x - 56) / rx) ** 2 + ((y - 17) / ry) ** 2 < 1;
  c.ellipse(56, 17, 55, 16, PLUM.base);
  c.ellipse(56, 17, 51, 14, SPACE.base);
  for (let a = 0; a < 14; a += 0.06) {
    const r = a * 3.4;
    for (const o of [0, Math.PI]) {
      const x = 56 + Math.cos(a * 0.55 + o) * r, y = 17 + Math.sin(a * 0.55 + o) * r * 0.27;
      if (inside(x, y, 49, 13)) c.set(x, y, a % 1 < 0.5 ? PLUM.hi : '#f08fb0');
    }
  }
  c.ellipse(56, 17, 6, 2.5, GOLD.hi);
  const r = rng(83);
  for (let i = 0; i < 34; i++) {
    const x = 10 + Math.floor(r() * 92), y = 5 + Math.floor(r() * 24);
    if (inside(x, y, 48, 12)) c.set(x, y, i % 3 ? WHITE : GOLD.hi);
  }
  c.outline(INK);
  return c;
}

// ================================================================ thumbnails
export const DECOR_ICON = { w: 40, h: 32 };

/** Box-average shrink by an integer factor; mostly-empty blocks stay transparent. */
function shrink(src, f) {
  const out = new PixelCanvas(Math.ceil(src.width / f), Math.ceil(src.height / f));
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let dy = 0; dy < f; dy++) for (let dx = 0; dx < f; dx++) {
      const p = src.get(x * f + dx, y * f + dy);
      if (p[3] < 128) continue;
      r += p[0]; g += p[1]; b += p[2]; n++;
    }
    if (n >= (f * f) / 2) out.set(x, y, [Math.round(r / n), Math.round(g / n), Math.round(b / n), 255], true);
  }
  return out;
}

/** Thumbnail of a furniture sprite (its first frame), as large as a whole-number shrink allows. */
export function furnitureIcon(canvas, frameW, frameH) {
  const { w, h } = DECOR_ICON;
  const frame = new PixelCanvas(frameW, frameH);
  for (let y = 0; y < frameH; y++) for (let x = 0; x < frameW; x++) frame.set(x, y, canvas.get(x, y), true);
  let f = 1;
  while (Math.ceil(frameW / f) > w || Math.ceil(frameH / f) > h) f++;
  const img = f === 1 ? frame : shrink(frame, f);
  const c = new PixelCanvas(w, h);
  c.blit(img, Math.floor((w - img.width) / 2), Math.floor((h - img.height) / 2));
  return c;
}

/** Swatch of a tileable surface inside a thin frame. */
export function surfaceIcon(tile) {
  const { w, h } = DECOR_ICON;
  const c = new PixelCanvas(w, h);
  c.rect(1, 1, w - 2, h - 2, INK);
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) c.set(x, y, tile.get((x - 2) % tile.width, (y - 2) % tile.height), true);
  c.hline(2, w - 3, 2, TRIM.hi);
  return c;
}
