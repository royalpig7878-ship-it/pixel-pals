// Placeholder art for the garden (room 6), the bathroom shower and mop, and the training stage.
// Same conventions as home.mjs: furniture anchored bottom-centre, ink outline, shared palette.
import { PixelCanvas, sheet, rng, withAlpha } from '../lib/canvas.mjs';
import { INK, WHITE, CREAM, PEACH, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, WOOD, RED, TILE } from './palette.mjs';

const SOIL = { hi: '#a5714b', base: '#8a5a3a', shade: '#6b4229', wet: '#5d3a29', wetShade: '#4a2d22' };
const STONE = { hi: '#dcd6de', base: '#b4abb8', shade: '#8a8092', deep: '#6a6074' };
const BARK = { hi: '#b57c52', base: '#8f5a38', shade: '#6b4029' };

// ---------------------------------------------------------------- sky
const SKIES = {
  day: { bands: ['#8fd0ff', '#9cd7ff', '#aadeff', '#b9e4ff', '#c8ebff', '#d8f1ff', '#e8f7ff'], far: '#a9dcc0', mid: '#86cb9d', near: '#69b681', tree: '#4f9c69', treeHi: '#6bb57f' },
  sunset: { bands: ['#6f6bb0', '#9a78b8', '#c98abb', '#ee9fae', '#ffb694', '#ffcf8f', '#ffe6a6'], far: '#b48fae', mid: '#8f7ba0', near: '#6f7f8a', tree: '#54667a', treeHi: '#6b7d8a' },
  night: { bands: ['#171b40', '#1c2250', '#222a5f', '#29336d', '#313d7a', '#3a4886', '#445491'], far: '#37487a', mid: '#2c3c68', near: '#233358', tree: '#1a2848', treeHi: '#2a3a60' },
  // grey weather (ADR-48): no sun or stars, a low lid of cloud
  overcast_day: { bands: ['#97a4b8', '#a2aec1', '#adb8ca', '#b8c2d2', '#c2cbda', '#ccd4e1', '#d6dce8'], far: '#97ab9f', mid: '#7f9988', near: '#698874', tree: '#587b64', treeHi: '#6c8d76', cloud: ['#c9d0dc', '#dde2ea', '#aeb7c6'] },
  overcast_sunset: { bands: ['#665f82', '#786a8b', '#8a7693', '#9c8399', '#ad909e', '#bd9da3', '#cbaaa8'], far: '#8d8096', mid: '#77708a', near: '#626a78', tree: '#525a6a', treeHi: '#646c7a', cloud: ['#9c8fa6', '#b3a6b6', '#857a94'] },
  overcast_night: { bands: ['#1b1f2e', '#212637', '#272d40', '#2d3449', '#343b51', '#3b4359', '#424a60'], far: '#33405a', mid: '#2b374f', near: '#232e44', tree: '#1c263a', treeHi: '#283248', cloud: ['#30374a', '#3a4256', '#272d3e'] },
};

/** The view over the garden fence (480x158): sky, hills and distant trees. */
export function buildGardenSky(kind) {
  const W = 480, H = 158;
  const P = SKIES[kind];
  const c = new PixelCanvas(W, H);
  const band = 120 / P.bands.length;
  for (let y = 0; y < H; y++) {
    const f = y / band;
    const i = Math.min(P.bands.length - 1, Math.floor(f));
    c.hline(0, W - 1, y, P.bands[i]);
    // dithered step between two bands
    if (i + 1 < P.bands.length && f - i > 0.72) for (let x = y % 2; x < W; x += 2) c.set(x, y, P.bands[i + 1]);
  }
  const r = rng(kind === 'night' ? 7 : 11);
  if (P.cloud) {
    // soft rolls of cloud, darker underneath
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(r() * (W + 60)) - 30, y = 6 + Math.floor(r() * 64), rx = 22 + r() * 30, ry = 6 + r() * 6;
      c.ellipse(x, y + 2, rx, ry, P.cloud[2]);
      c.ellipse(x, y, rx, ry * 0.85, P.cloud[0]);
      c.ellipse(x - rx * 0.2, y - ry * 0.35, rx * 0.55, ry * 0.45, P.cloud[1]);
    }
  } else if (kind === 'night') {
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * 92);
      c.set(x, y, i % 5 ? '#aab6e6' : '#ffffff');
      if (i % 17 === 0) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, '#8592cf');
    }
    c.circle(392, 34, 15, '#fff4cf');
    c.ellipse(392, 34, 15, 15, '#e9dcb0', (nx, ny) => nx + ny > 0.75);
    c.circle(387, 30, 3, '#e9dcb0'); c.circle(396, 38, 2, '#e9dcb0'); c.circle(397, 27, 1.4, '#e9dcb0');
  } else if (kind === 'sunset') {
    c.circle(372, 92, 19, '#fff0b8');
    c.circle(372, 92, 16, '#fff9dc');
  } else {
    c.circle(398, 34, 17, '#fff6c8');
    c.circle(398, 34, 13, GOLD.hi);
  }
  // rolling hills, back to front
  const hill = (base, a, b, p, col) => {
    for (let x = 0; x < W; x++) c.vline(x, base + Math.round(Math.sin(x / a + p) * 7 + Math.sin(x / b + p * 2) * 3), H - 1, col);
  };
  hill(92, 52, 21, 0.4, P.far);
  hill(104, 64, 27, 2.1, P.mid);
  for (let x = 14; x < W; x += 23 + Math.floor(r() * 22)) {
    const y = 106 + Math.round(Math.sin(x / 64 + 2.1) * 7 + Math.sin(x / 27 + 4.2) * 3);
    const s = 4 + r() * 3;
    c.rect(x - 1, y - 4, 2, 6, P.tree);
    c.circle(x, y - 5 - s / 2, s, P.tree);
    c.circle(x - 1, y - 6 - s / 2, s * 0.55, P.treeHi);
  }
  hill(120, 71, 33, 4.4, P.near);
  return c;
}

// ---------------------------------------------------------------- fences (wall panel slot, 46 high) and ground
/** White picket fence tile (24x46), see-through between the pickets. */
export function buildFencePicket() {
  const c = new PixelCanvas(24, 46);
  for (const y of [17, 33]) {
    c.rect(0, y, 24, 4, '#f3ead9');
    c.hline(0, 23, y, WHITE);
    c.hline(0, 23, y + 3, '#cdbfa8');
    c.hline(0, 23, y + 4, withAlpha(INK, 0.25));
  }
  for (const x of [1, 13]) {
    c.poly([[x, 10], [x + 4.5, 4], [x + 9, 10]], '#fbf4e6');
    c.rect(x, 10, 9, 36, '#fbf4e6');
    c.vline(x, 10, 45, WHITE);
    c.vline(x + 8, 10, 45, '#d9ccb6');
    c.vline(x + 7, 12, 45, '#eadfca');
    for (const y of [18, 34]) c.set(x + 4, y, '#b9a88e');
    // grass growing at the foot
    for (const [dx, h] of [[0, 3], [3, 5], [6, 2], [8, 4]]) c.vline(x + dx, 45 - h, 45, LEAF.shade);
  }
  for (const [x, h] of [[0, 4], [10, 3], [11, 6], [12, 2], [22, 5], [23, 3]]) c.vline(x, 45 - h, 45, LEAF.base);
  return c;
}

/** Clipped hedge tile (48x46) with a few roses. */
export function buildFenceHedge() {
  const c = new PixelCanvas(48, 46);
  c.rect(0, 8, 48, 38, LEAF.shade);
  const r = rng(23);
  for (let i = 0; i < 12; i++) c.ellipse((i * 4 + 2) % 48, 9 + (i % 3), 3.5, 3, LEAF.shade);
  for (let i = 0; i < 150; i++) {
    const x = Math.floor(r() * 48), y = 8 + Math.floor(r() * 37);
    const col = r() < 0.45 ? LEAF.base : r() < 0.7 ? LEAF.deep : LEAF.hi;
    c.set(x, y, col); c.set((x + 1) % 48, y, col);
  }
  for (const [x, y] of [[8, 16], [27, 24], [41, 14], [16, 33], [36, 37]]) {
    c.circle(x, y, 2.3, ROSE.base); c.set(x - 1, y - 1, ROSE.hi); c.set(x, y, ROSE.shade);
  }
  c.hline(0, 47, 45, LEAF.deep);
  return c;
}

/** Wooden slat fence tile (40x46) with ivy. */
export function buildFenceSlats() {
  const c = new PixelCanvas(40, 46);
  for (let i = 0; i < 5; i++) {
    const y = 4 + i * 8;
    c.rect(0, y, 40, 7, i % 2 ? WOOD.mid : WOOD.light);
    c.hline(0, 39, y, WOOD.hi);
    c.hline(0, 39, y + 6, WOOD.dark);
    c.hline(6 + i * 3, 15 + i * 3, y + 3, WOOD.dark);
  }
  c.rect(0, 44, 40, 2, WOOD.dark);
  c.rect(17, 0, 6, 46, WOOD.mid); c.vline(17, 0, 45, WOOD.hi); c.vline(22, 0, 45, WOOD.dark); c.hline(17, 22, 0, WOOD.hi);
  for (const [x, y] of [[24, 8], [27, 13], [25, 19], [29, 24], [26, 30], [31, 35], [35, 39], [3, 40], [6, 36], [2, 31]]) {
    c.ellipse(x, y, 2.4, 1.8, LEAF.shade); c.set(x - 1, y - 1, LEAF.hi); c.set(x, y - 1, LEAF.base);
  }
  return c;
}

function grassBase(size, seed) {
  const c = new PixelCanvas(size, size);
  c.rect(0, 0, size, size, '#8ccf63');
  const r = rng(seed);
  for (let i = 0; i < size * 1.1; i++) {
    const x = Math.floor(r() * size), y = Math.floor(r() * size);
    const k = r();
    const col = k < 0.45 ? '#7cc156' : k < 0.8 ? '#9ddb74' : '#6fb44c';
    c.set(x, y, col);
    c.set(x, (y + size - 1) % size, col);
    if (k > 0.9) c.set((x + 1) % size, (y + size - 2) % size, '#b2e78a');
  }
  return c;
}

export const buildFloorLawn = () => grassBase(48, 5);

/** Wild flower meadow. */
export function buildFloorMeadow() {
  const c = grassBase(64, 9);
  for (const [x, y, col] of [[8, 10, WHITE], [40, 6, ROSE.base], [22, 26, GOLD.base], [54, 30, PERI.hi], [12, 46, ROSE.hi], [34, 52, WHITE], [58, 56, GOLD.base], [46, 42, PLUM.hi]]) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, col);
    c.set(x, y, col === GOLD.base ? PEACH.shade : GOLD.base);
    c.set(x, y + 2, '#5ba242');
  }
  return c;
}

/** Garden paving: rounded stones with grass between them. */
export function buildFloorPaving() {
  const c = grassBase(48, 13);
  for (const [x, y, w, h] of [[1, 1, 22, 13], [25, 1, 21, 13], [1, 16, 13, 14], [16, 16, 18, 14], [36, 16, 11, 14], [1, 32, 19, 14], [22, 32, 24, 14]]) {
    c.rect(x + 1, y, w - 2, h, STONE.base);
    c.rect(x, y + 1, w, h - 2, STONE.base);
    c.hline(x + 1, x + w - 2, y, STONE.hi);
    c.hline(x + 1, x + w - 2, y + h - 1, STONE.shade);
    c.vline(x + w - 1, y + 2, y + h - 3, STONE.shade);
    c.set(x + 4, y + 5, STONE.shade); c.set(x + w - 6, y + 8, STONE.hi);
  }
  return c;
}

// ---------------------------------------------------------------- gate
function drawGate(open) {
  const W = 46, H = 66;
  const c = new PixelCanvas(W, H);
  // rose arch
  for (const x of [1, 39]) {
    c.rect(x, 14, 6, 52, '#fbf4e6');
    c.vline(x, 14, 65, WHITE); c.vline(x + 5, 14, 65, '#d9ccb6');
  }
  c.ellipse(23, 17, 22, 15, '#fbf4e6', (nx, ny) => ny < 0.1 && nx * nx + ny * ny > 0.62);
  const r = rng(31);
  for (let i = 0; i < 30; i++) {
    const a = Math.PI + (i / 29) * Math.PI;
    const x = 23 + Math.cos(a) * 20 + (r() - 0.5) * 3, y = 17 + Math.sin(a) * 13 + (r() - 0.5) * 3;
    c.circle(x, y, 2.4, i % 2 ? LEAF.base : LEAF.shade);
  }
  for (const [x, y] of [[4, 24], [3, 34], [42, 22], [43, 31], [41, 40]]) c.circle(x, y, 2, LEAF.base);
  for (const [x, y] of [[6, 9], [14, 4], [23, 2.5], [32, 4], [40, 9], [4, 20], [43, 19]]) { c.circle(x, y, 2, ROSE.base); c.set(Math.floor(x) - 1, Math.floor(y) - 1, ROSE.hi); }
  if (open) {
    // swung open: a sunny path and the gate seen edge-on
    c.rect(7, 32, 4, 34, '#eadfca'); c.vline(10, 32, 65, '#cdbfa8');
    c.poly([[17, 66], [35, 66], [29, 50], [22, 50]], '#e3d3ac');
  } else {
    for (const y of [38, 56]) { c.rect(7, y, 32, 4, '#f3ead9'); c.hline(7, 38, y + 3, '#cdbfa8'); }
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 8, top = 33 - (i === 1 || i === 2 ? 3 : 0);
      c.poly([[x, top + 3], [x + 3, top - 1], [x + 6, top + 3]], '#fbf4e6');
      c.rect(x, top + 3, 6, 66 - top - 3, '#fbf4e6');
      c.vline(x, top + 3, 65, WHITE); c.vline(x + 5, top + 3, 65, '#d9ccb6');
    }
    c.circle(35, 48, 1.5, GOLD.base);
  }
  c.outline(INK);
  return c;
}
export const buildGateSheet = () => sheet([[drawGate(false), drawGate(true)]], 46, 66);

// ---------------------------------------------------------------- garden furniture
/** Big apple tree (84x112). */
export function buildAppleTree() {
  const W = 84, H = 112;
  const c = new PixelCanvas(W, H);
  c.poly([[35, 60], [49, 60], [50, 96], [56, 111], [28, 111], [34, 96]], BARK.base);
  c.poly([[35, 60], [38, 60], [38, 96], [33, 111], [28, 111], [34, 96]], BARK.hi);
  c.poly([[46, 60], [49, 60], [50, 96], [56, 111], [51, 111], [46, 96]], BARK.shade);
  c.line(41, 70, 41, 80, BARK.shade); c.line(44, 84, 43, 94, BARK.shade);
  c.ellipse(42, 88, 3, 4, '#4a2d22'); c.ellipse(42, 87.5, 2, 3, '#33201a'); // owl-sized hole
  const blobs = [[42, 26, 24, 21], [20, 42, 18, 17], [64, 42, 18, 17], [42, 48, 25, 18], [28, 28, 17, 16], [57, 27, 17, 16]];
  for (const [x, y, rx, ry] of blobs) c.ellipse(x, y, rx, ry, LEAF.shade);
  for (const [x, y, rx, ry] of blobs) c.ellipse(x - 1, y - 3, rx - 3, ry - 4, LEAF.base);
  for (const [x, y, rx, ry] of blobs) c.ellipse(x - 4, y - 7, rx * 0.45, ry * 0.35, LEAF.hi);
  const r = rng(41);
  for (let i = 0; i < 70; i++) {
    const x = Math.floor(6 + r() * 72), y = Math.floor(8 + r() * 54);
    if (c.alpha(x, y)) { const col = r() < 0.5 ? LEAF.shade : LEAF.hi; c.set(x, y, col); c.set(x + 1, y, col); }
  }
  for (const [x, y] of [[18, 46], [33, 34], [51, 22], [66, 44], [46, 54], [28, 56], [60, 30], [40, 14]]) {
    c.circle(x, y, 3.2, INK); c.circle(x, y, 2.4, RED.base); c.set(x - 1, y - 2, RED.hi); c.set(x, y - 4, BARK.shade);
  }
  c.outline(INK);
  return c;
}

/** Raised vegetable bed with three plots (100x30); crops are drawn on top by the game. */
export function buildGardenBed() {
  const W = 100, H = 30;
  const c = new PixelCanvas(W, H);
  c.rect(1, 5, 98, 24, WOOD.light);
  c.rect(4, 8, 92, 12, SOIL.base);
  c.hline(4, 95, 8, SOIL.shade);
  const r = rng(3);
  for (let i = 0; i < 70; i++) c.set(4 + Math.floor(r() * 92), 9 + Math.floor(r() * 11), r() < 0.5 ? SOIL.hi : SOIL.shade);
  for (const x of [34, 65]) { c.rect(x, 6, 2, 14, WOOD.mid); c.vline(x, 6, 19, WOOD.hi); }
  c.hline(1, 98, 5, WOOD.hi); c.hline(1, 98, 6, WOOD.hi); c.hline(1, 98, 7, WOOD.mid);
  c.rect(1, 20, 98, 9, WOOD.light); c.hline(1, 98, 20, WOOD.hi); c.hline(1, 98, 28, WOOD.dark); c.hline(1, 98, 24, WOOD.mid);
  // corner posts, and one in the middle of the front board only (through the soil it split a plot)
  for (const x of [1, 95]) { c.rect(x, 3, 4, 26, WOOD.mid); c.vline(x, 3, 28, WOOD.hi); c.hline(x, x + 3, 3, WOOD.hi); }
  c.rect(48, 20, 4, 9, WOOD.mid); c.vline(48, 20, 28, WOOD.hi);
  c.outline(INK);
  return c;
}

/** Darker, freshly watered soil that fills one plot of the bed (28x11, the soil between the boards). */
export function buildWetSoil() {
  const c = new PixelCanvas(28, 11);
  c.rect(0, 0, 28, 11, SOIL.wet);
  for (const [x, y] of [[0, 0], [27, 0], [0, 10], [27, 10]]) c.clear(x, y);
  c.hline(1, 26, 0, SOIL.wetShade);
  for (const [x, y] of [[4, 3], [10, 7], [16, 2], [21, 6], [7, 9], [24, 9]]) { c.set(x, y, SOIL.wetShade); c.set(x + 1, y, '#7a95b8'); }
  return c;
}

// Crops: 24x30 frames, rooted at the bottom centre. Stages: sprout, small, big, ripe.
const CROPS = {
  carrot(c, s) {
    const h = [4, 8, 12, 14][s];
    for (const [dx, k] of [[-4, 0.75], [-2, 1], [0, 1.1], [2, 1], [4, 0.75]]) c.line(12, 28, 12 + dx * (0.4 + s * 0.3), 28 - h * k, dx % 4 ? LEAF.base : LEAF.shade);
    if (s === 3) { c.ellipse(12, 28, 3.5, 2.5, PEACH.shade); c.hline(10, 12, 27, PEACH.base); }
  },
  strawberry(c, s) {
    const n = [1, 3, 5, 6][s];
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n - 1) - 0.5) * 2;
      c.ellipse(12 + a * (2 + s * 1.8), 26 - (1 - Math.abs(a)) * (s + 1), 2.4 + s * 0.3, 1.8 + s * 0.3, i % 2 ? LEAF.base : LEAF.shade);
    }
    if (s === 2) for (const [x, y] of [[7, 23], [15, 22]]) { c.circle(x, y, 1.4, WHITE); c.set(x, y, GOLD.base); }
    if (s === 3) for (const [x, y] of [[6, 26], [12, 27], [18, 25]]) { c.circle(x, y, 2.4, RED.base); c.set(x - 1, y - 1, GOLD.hi); c.set(x + 1, y + 1, GOLD.hi); c.hline(x - 1, x + 1, y - 3, LEAF.hi); }
  },
  tomato(c, s) {
    const h = [4, 10, 18, 20][s];
    if (s > 0) c.vline(12, 28 - h - 2, 28, WOOD.mid);
    c.vline(11, 28 - h, 28, LEAF.shade);
    for (let y = 27; y > 28 - h; y -= 4) { c.ellipse(8.5, y - 1, 2.6, 1.6, LEAF.base); c.ellipse(15, y - 2.5, 2.6, 1.6, LEAF.shade); }
    if (s === 2) for (const [x, y] of [[7, 17], [16, 13]]) c.circle(x, y, 1.6, LEAF.hi);
    if (s === 3) for (const [x, y] of [[7, 16], [16, 12], [15, 21], [8, 24]]) { c.circle(x, y, 2.6, RED.base); c.set(x - 1, y - 2, RED.hi); c.set(x, y - 3, LEAF.hi); }
  },
  pumpkin(c, s) {
    const w = [2, 5, 8, 9][s];
    c.ellipse(12 - w * 0.6, 26, 2 + s * 0.7, 1.8 + s * 0.4, LEAF.shade);
    c.ellipse(12 + w * 0.6, 25, 2 + s * 0.7, 1.8 + s * 0.4, LEAF.base);
    if (s === 1) c.circle(12, 23, 1.6, GOLD.base);
    if (s === 2) c.circle(12, 25, 3, LEAF.hi);
    if (s === 3) {
      c.ellipse(12, 23, 7.5, 5.5, PEACH.shade);
      c.ellipse(12, 23, 4, 5.5, PEACH.base); c.vline(12, 18, 28, PEACH.shade); c.ellipse(7, 22, 1.5, 3, PEACH.base);
      c.rect(11, 15, 3, 3, LEAF.shade); c.line(14, 16, 17, 15, LEAF.base);
    }
  },
  moonflower(c, s) {
    const h = [4, 10, 17, 18][s];
    c.vline(12, 28 - h, 28, MINT.shade);
    for (let y = 26; y > 30 - h; y -= 5) { c.line(12, y, 8, y - 3, MINT.base); c.line(12, y - 2, 16, y - 5, MINT.shade); }
    if (s === 2) { c.ellipse(12, 28 - h, 2.2, 3, PERI.base); c.set(11, 27 - h, PERI.hi); }
    if (s === 3) {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; c.circle(12 + Math.cos(a) * 4, 9 + Math.sin(a) * 4, 2.3, i % 2 ? PERI.hi : WHITE); }
      c.circle(12, 9, 2, GOLD.hi);
    }
  },
  // rare seeds, only from digging (ADR-51)
  sunflower(c, s) {
    const h = [5, 12, 20, 24][s];
    c.vline(12, 28 - h, 28, LEAF.shade); c.vline(13, 28 - h + 2, 28, LEAF.base);
    for (let y = 26; y > 32 - h; y -= 5) { c.ellipse(9, y, 2.6, 1.4, LEAF.base); c.ellipse(16, y - 2, 2.6, 1.4, LEAF.shade); }
    if (s === 2) c.circle(12, 28 - h, 2.4, LEAF.hi);
    if (s === 3) {
      const cy = 28 - h + 2;
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; c.ellipse(12 + Math.cos(a) * 5, cy + Math.sin(a) * 5, 2, 2, i % 2 ? GOLD.base : GOLD.hi); }
      c.circle(12, cy, 3.2, WOOD.dark); c.set(11, cy - 1, WOOD.light); c.set(13, cy + 1, WOOD.light);
    }
  },
  glimmerbell(c, s) {
    const h = [4, 9, 15, 17][s];
    c.line(12, 28, 12, 28 - h, MINT.shade); c.line(12, 28 - h, 15, 26 - h, MINT.shade);
    for (let y = 26; y > 30 - h; y -= 4) c.ellipse(9.5, y, 2.4, 1.3, MINT.base);
    if (s >= 2) for (const [x, y] of s === 3 ? [[16, 29 - h], [9, 31 - h], [15, 36 - h]] : [[16, 29 - h]]) {
      c.poly([[x - 2.5, y + 3], [x, y - 1], [x + 2.5, y + 3]], s === 3 ? PERI.hi : PERI.base);
      c.set(x, y + 3, GOLD.hi);
    }
    if (s === 3) { c.set(6, 10, WHITE); c.set(19, 8, WHITE); c.set(18, 16, GOLD.hi); }
  },
};
export const CROP_ORDER = Object.keys(CROPS);
export function buildCropSheet() {
  return sheet(CROP_ORDER.map((id) => [0, 1, 2, 3].map((s) => {
    const c = new PixelCanvas(24, 30);
    CROPS[id](c, s);
    c.outline(INK);
    return c;
  })), 24, 30);
}

/** Flower patch (50x34). */
export function buildFlowerPatch() {
  const c = new PixelCanvas(50, 34);
  c.ellipse(25, 29, 23, 4.5, SOIL.base);
  const r = rng(12);
  for (let i = 0; i < 34; i++) { const x = 4 + r() * 42; c.line(x, 31, x + (r() - 0.5) * 6, 22 + r() * 5, i % 2 ? LEAF.base : LEAF.shade); }
  const bloom = (x, y, col, hi, R = 3.4) => {
    c.vline(x, y, 30, LEAF.shade);
    for (const [dx, dy] of [[0, -1], [0.95, -0.3], [0.6, 0.8], [-0.6, 0.8], [-0.95, -0.3]]) c.circle(x + dx * R * 0.75, y + dy * R * 0.75, R * 0.55, col);
    c.circle(x, y, 1.3, GOLD.base); c.set(x - 2, y - 2, hi);
  };
  bloom(8, 15, ROSE.base, ROSE.hi); bloom(17, 8, GOLD.base, GOLD.hi, 4); bloom(26, 14, WHITE, '#ffffff'); bloom(34, 7, PLUM.hi, '#dcc0ee', 4); bloom(42, 14, PEACH.base, PEACH.hi);
  bloom(13, 21, PERI.base, PERI.hi, 2.8); bloom(30, 21, RED.base, RED.hi, 2.8); bloom(38, 22, WHITE, '#ffffff', 2.8); bloom(21, 22, ROSE.hi, WHITE, 2.6);
  c.outline(INK);
  return c;
}

function drawPond(f) {
  const W = 98, H = 34;
  const c = new PixelCanvas(W, H);
  c.ellipse(49, 17, 47, 15.5, STONE.base);
  c.ellipse(49, 17, 47, 15.5, STONE.shade, (nx, ny, d) => ny > 0.35 && d > 0.75);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const x = Math.round(49 + Math.cos(a) * 44), y = Math.round(17 + Math.sin(a) * 13.6);
    c.set(x, y, STONE.deep); c.set(x - 1, y - 1, STONE.hi);
  }
  c.ellipse(49, 17, 41, 11.8, SKY.shade);
  c.ellipse(49, 16, 39, 10, SKY.base, (nx, ny) => ny < 0.7);
  for (const [x, y, w] of [[26, 12, 9], [60, 10, 12], [70, 20, 8], [36, 22, 10], [48, 15, 7]]) {
    const dx = [0, 2, 1][f];
    c.hline(x + dx, x + dx + w, y, SKY.hi);
  }
  // a goldfish going round
  const fx = [30, 38, 46][f], fy = [18, 20, 19][f];
  c.ellipse(fx, fy, 3, 1.6, PEACH.shade); c.poly([[fx - 3, fy], [fx - 6, fy - 2], [fx - 6, fy + 2]], PEACH.base);
  // lily pads
  for (const [x, y, rx] of [[78, 14, 6], [68, 24, 4.5]]) { c.ellipse(x, y, rx, rx * 0.45, LEAF.shade); c.ellipse(x - 0.5, y - 0.5, rx - 1.2, rx * 0.32, LEAF.base); }
  c.circle(78, 11, 2.4, ROSE.hi); c.circle(78, 10.5, 1.2, WHITE);
  c.outline(INK);
  return c;
}
export const buildPondSheet = () => sheet([[drawPond(0), drawPond(1), drawPond(2)]], 98, 34);

/** Hammock between two posts (92x52). */
export function buildHammock() {
  const c = new PixelCanvas(92, 52);
  for (const x of [4, 82]) {
    c.rect(x, 4, 6, 48, WOOD.mid); c.vline(x, 4, 51, WOOD.hi); c.vline(x + 5, 4, 51, WOOD.dark);
    c.ellipse(x + 3, 4, 4, 2.5, WOOD.light);
  }
  for (let x = 0; x <= 72; x++) {
    const k = x / 72;
    const sag = Math.round(Math.sin(k * Math.PI) * 19);
    const px = 10 + x;
    const band = Math.floor(x / 8) % 3;
    const [hi, base, shade] = [[ROSE.hi, ROSE.base, ROSE.shade], ['#ffffff', CREAM.base, CREAM.shade], [SKY.hi, SKY.base, SKY.shade]][band];
    const thick = Math.round(4 + Math.sin(k * Math.PI) * 7);
    if (x < 7 || x > 65) { c.set(px, 12 + sag, WOOD.hi); c.set(px, 13 + sag, WOOD.dark); continue; }
    c.vline(px, 12 + sag, 12 + sag + thick, base);
    c.set(px, 12 + sag, hi); c.set(px, 13 + sag, hi);
    c.vline(px, 10 + sag + thick, 12 + sag + thick, shade);
  }
  c.outline(INK);
  return c;
}

function drawLantern(on) {
  const c = new PixelCanvas(22, 54);
  c.rect(9, 18, 4, 34, '#5a5468'); c.vline(9, 18, 51, '#8a8498');
  c.ellipse(11, 51, 6, 2.5, '#5a5468');
  c.poly([[3, 8], [11, 1], [19, 8]], '#5a5468'); c.hline(3, 18, 8, '#8a8498');
  c.rect(5, 9, 12, 9, on ? GOLD.hi : '#b7c6d6');
  if (on) { c.rect(8, 11, 6, 6, '#fffbe0'); c.rect(9, 13, 3, 4, GOLD.base); }
  c.vline(5, 9, 17, '#5a5468'); c.vline(16, 9, 17, '#5a5468'); c.vline(11, 9, 10, '#5a5468');
  c.rect(4, 18, 14, 2, '#5a5468');
  c.outline(INK);
  return c;
}
export const buildLanternSheet = () => sheet([[drawLantern(true), drawLantern(false)]], 22, 54);

/** Stepping stones (decal, 92x24). */
export function buildSteppingStones() {
  const c = new PixelCanvas(92, 24);
  for (const [x, y, rx, ry] of [[12, 9, 10, 5], [35, 15, 11, 5.5], [59, 8, 10, 5], [80, 16, 10, 5.5]]) {
    c.ellipse(x, y + 1.5, rx + 1, ry + 1, '#6fb44c');
    c.ellipse(x, y + 1, rx, ry, STONE.shade);
    c.ellipse(x, y, rx, ry - 0.4, STONE.base);
    c.ellipse(x - 2, y - 1, rx * 0.5, ry * 0.4, STONE.hi);
  }
  return c;
}

/** Something is buried here (18x14): 0 plain mound, 1 with a glint, 2 dug hole. */
export function buildDigSpotSheet() {
  const mound = (glint) => {
    const c = new PixelCanvas(18, 14);
    c.ellipse(9, 10, 7.5, 3.2, SOIL.base);
    c.ellipse(8, 8.5, 4.5, 2.2, SOIL.hi);
    for (const [x, y] of [[4, 10], [12, 9], [9, 11], [6, 8]]) c.set(x, y, SOIL.shade);
    c.outline(INK);
    if (glint) { c.vline(13, 1, 5, WHITE); c.hline(11, 15, 3, WHITE); c.set(13, 3, GOLD.base); } else c.set(13, 3, GOLD.hi);
    return c;
  };
  const hole = new PixelCanvas(18, 14);
  hole.ellipse(9, 10, 7.5, 3.2, SOIL.hi);
  hole.ellipse(9, 10, 5.5, 2.2, '#3e2618');
  hole.outline(INK);
  return sheet([[mound(false), mound(true), hole]], 18, 14);
}

/** A small gravestone for a pet that died (ADR-43): rounded stone, a heart, grass and a flower. 18x22. */
export function buildGrave() {
  const c = new PixelCanvas(18, 22);
  c.ellipse(9, 19.5, 8, 2.2, LEAF.shade);
  c.rect(3, 7, 12, 13, STONE.base);
  c.ellipse(9, 7, 6, 5.5, STONE.base, (nx, ny) => ny <= 0);
  c.rect(4, 7, 2, 12, STONE.hi);
  c.ellipse(8, 6, 3.5, 3.5, STONE.hi, (nx, ny) => ny < -0.2 && nx < 0.3);
  c.vline(14, 6, 19, STONE.shade);
  c.hline(4, 14, 19, STONE.shade);
  // a heart cut into the stone
  for (const [x, y] of [[7, 9], [8, 9], [10, 9], [11, 9], [7, 10], [8, 10], [9, 10], [10, 10], [11, 10], [8, 11], [9, 11], [10, 11], [9, 12]]) c.set(x, y, STONE.deep);
  c.outline(INK);
  // grass at the foot and a little flower
  for (const x of [2, 5, 12, 15]) { c.set(x, 20, LEAF.base); c.set(x, 19, LEAF.hi); }
  c.set(13, 17, ROSE.base); c.set(14, 18, ROSE.base); c.set(12, 18, ROSE.base); c.set(13, 19, ROSE.base); c.set(13, 18, GOLD.hi);
  c.set(13, 20, LEAF.base);
  return c;
}

/** Butterflies: 3 colours x 2 wing frames, 10x8 each. */
export function buildButterflySheet() {
  const draw = (col, hi, open) => {
    const c = new PixelCanvas(10, 8);
    const w = open ? 2.4 : 1.2;
    for (const s of [-1, 1]) {
      c.ellipse(5 + s * (open ? 2.4 : 1.4), 2.8, w, 2.2, col);
      c.ellipse(5 + s * (open ? 1.9 : 1.2), 5.4, w * 0.75, 1.5, hi);
    }
    c.vline(4, 1, 6, INK); c.vline(5, 1, 6, INK);
    return c;
  };
  return sheet([[PEACH, SKY, PLUM].flatMap((P) => [draw(P.base, P.hi, true), draw(P.base, P.hi, false)])], 10, 8);
}

/** Muddy paw print left on the floor (12x9). */
export function buildMudPrint() {
  const c = new PixelCanvas(12, 9);
  const M = '#4f3421', D = '#38230f'; // (dark enough to see on the wooden floors)
  c.ellipse(6, 6, 3, 2.2, M); c.set(5, 7, D); c.set(6, 7, D);
  for (const [x, y] of [[2, 3], [4.6, 1.6], [7.6, 1.6], [10, 3]]) c.circle(x, y, 1.1, M);
  return c;
}

/** Water lapping round a paddling pet's legs (34x12), drawn over its feet. */
export function buildWaterRing() {
  const c = new PixelCanvas(34, 12);
  c.ellipse(17, 6, 16, 5.4, SKY.base);
  c.ellipse(17, 6, 16, 5.4, SKY.hi, (nx, ny, d) => d > 0.78);
  c.ellipse(17, 6.5, 10, 3, SKY.hi, (nx, ny, d) => d > 0.72);
  return c;
}

// ---------------------------------------------------------------- mini-game backgrounds
/** Ball Catch: the park on a bright afternoon, grass from y 206 (480x270). */
export function buildPark(W = 480, H = 270, foot = 62) {
  const D = H - foot - 208;
  const c = new PixelCanvas(W, H);
  const sky = ['#8fd0ff', '#9cd7ff', '#aadeff', '#b9e4ff', '#c8ebff', '#d8f1ff', '#e8f7ff'];
  for (let y = 0; y < 210 + D; y++) c.hline(0, W - 1, y, sky[Math.min(6, Math.floor((y * 210) / (210 + D) / 27))]);
  for (let x = 0; x < W; x++) c.vline(x, D + 150 + Math.round(Math.sin(x / 44) * 8 + Math.sin(x / 17) * 3), D + 210, '#a9dcc0');
  for (let x = 10; x < W; x += 34) {
    const y = D + 176 + (x % 5), s = 12 + (x % 7);
    c.rect(x - 2, y, 4, 34, BARK.base);
    c.circle(x, y - 6, s, '#5faa6f'); c.circle(x - 3, y - 10, s * 0.55, '#7cc48b');
  }
  for (let x = 0; x < W; x += 24) {
    const f = D + 190;
    c.poly([[x + 3, f], [x + 7, f - 5], [x + 11, f]], '#fbf4e6'); c.rect(x + 3, f, 8, 20, '#fbf4e6'); c.vline(x + 10, f, f + 19, '#d9ccb6');
    c.hline(x, x + 23, f + 5, '#f3ead9'); c.hline(x, x + 23, f + 6, '#cdbfa8'); c.hline(x, x + 23, f + 13, '#f3ead9'); c.hline(x, x + 23, f + 14, '#cdbfa8');
  }
  const lawn = buildFloorLawn();
  for (let y = D + 208; y < H; y += 48) for (let x = 0; x < W; x += 48) c.blit(lawn, x, y);
  c.hline(0, W - 1, D + 208, '#b2e78a');
  return c;
}

/** Treasure Hunt: a beach with the sea at the top (480x270). */
export function buildBeach(W = 480, H = 270) {
  const tall = H > W;
  const c = new PixelCanvas(W, H);
  const r = rng(77);
  c.rect(0, 0, W, 40, SKY.base);
  for (let i = 0; i < 60; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * 34); c.hline(x, x + 5 + Math.floor(r() * 12), y, r() < 0.6 ? SKY.hi : SKY.shade); }
  for (let x = 0; x < W; x++) { const y = 36 + Math.round(Math.sin(x / 19) * 2.5 + Math.sin(x / 7) * 1); c.vline(x, y, y + 3, '#f4fbff'); c.vline(x, y + 4, H - 1, '#f5dfa8'); c.vline(x, y + 4, y + 8, '#e2c587'); }
  for (let i = 0; i < (420 * W * H) / 129600; i++) { const x = Math.floor(r() * W), y = 50 + Math.floor(r() * (H - 52)); c.set(x, y, r() < 0.5 ? '#e7cb8c' : '#fff0c8'); }
  for (const [x, y] of tall ? [[11, 84], [258, 150], [12, 250], [257, 330], [30, 392], [236, 470], [60, 560]] : [[18, 70], [460, 96], [24, 214], [452, 230]]) {
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * Math.PI * 2) / 5; c.line(x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7, PEACH.shade); c.line(x + 1, y, x + 1 + Math.cos(a) * 6, y + Math.sin(a) * 6, PEACH.base); }
    c.circle(x, y, 2, PEACH.hi);
  }
  for (const [x, y] of tall ? [[258, 236], [12, 330], [214, 384], [24, 500]] : [[30, 140], [448, 160]]) { c.ellipse(x, y, 8, 5, ROSE.hi); for (let k = -2; k <= 2; k++) c.line(x, y + 4, x + k * 3, y - 4, ROSE.base); }
  return c;
}

/** Treasure Hunt tiles (44x36): 0 sand, 1 dug, 2 dug with a chest in it. */
export function buildTreasureTiles() {
  const tile = (kind) => {
    const c = new PixelCanvas(44, 36);
    c.rect(2, 2, 40, 32, kind ? '#d9b676' : '#efd394');
    c.rect(1, 4, 42, 28, kind ? '#d9b676' : '#efd394');
    if (!kind) {
      c.hline(3, 40, 2, '#fff0c8'); c.vline(1, 5, 30, '#fff0c8'); c.hline(3, 40, 33, '#cfae6c'); c.vline(42, 5, 30, '#cfae6c');
      const r = rng(5);
      for (let i = 0; i < 22; i++) c.set(4 + Math.floor(r() * 36), 5 + Math.floor(r() * 26), r() < 0.5 ? '#dfc07e' : '#fbe8b6');
    } else {
      c.ellipse(22, 19, 17, 12, '#b98f56'); c.ellipse(22, 20.5, 15, 10, '#a67c48');
    }
    return c;
  };
  const chest = tile(1);
  const b = new PixelCanvas(26, 22);
  b.rect(1, 9, 24, 12, WOOD.mid); b.ellipse(13, 9, 12, 7.5, WOOD.light, (nx, ny) => ny < 0.1); b.hline(1, 24, 20, WOOD.dark);
  b.rect(1, 9, 24, 2, GOLD.base); for (const x of [4, 20]) { b.vline(x, 3, 20, GOLD.base); b.vline(x + 1, 3, 20, GOLD.shade); }
  b.rect(11, 8, 4, 5, GOLD.hi); b.set(12, 10, INK); b.set(13, 10, INK);
  b.outline(INK);
  chest.blit(b, 9, 7);
  return sheet([[tile(0), tile(1), chest]], 44, 36);
}

// ---------------------------------------------------------------- bathroom
function drawShower(f) {
  const W = 56, H = 92;
  const c = new PixelCanvas(W, H);
  // back wall of tiles
  c.rect(4, 6, 48, 78, TILE.white);
  for (let y = 6; y < 84; y += 8) c.hline(4, 51, y, TILE.grout);
  for (let y = 0; y < 10; y++) for (let x = 4 + (y % 2 ? 6 : 0); x < 52; x += 12) c.vline(x, 6 + y * 8, 13 + y * 8, TILE.grout);
  c.rect(4, 38, 48, 7, TILE.mint); c.hline(4, 51, 38, TILE.mintShade);
  // pipe and shower head
  c.vline(12, 14, 46, '#8fa3b0'); c.vline(13, 14, 46, '#d6e4ec');
  c.hline(12, 26, 13, '#8fa3b0'); c.hline(12, 26, 14, '#d6e4ec');
  c.poly([[22, 20], [34, 20], [30, 14], [26, 14]], '#b7c6d0'); c.hline(22, 34, 20, '#8fa3b0');
  c.circle(13, 49, 2.5, GOLD.base);
  // tray
  c.rect(2, 82, 52, 9, WHITE); c.hline(2, 53, 82, '#ffffff'); c.rect(2, 88, 52, 3, '#dfe6ea');
  if (f > 0) {
    for (let i = 0; i < 9; i++) {
      const x = 19 + i * 2.4;
      for (let y = 22 + ((i * 5 + f * 4) % 9); y < 80; y += 9) c.vline(Math.round(x + (i - 4) * (y - 20) * 0.012), y, y + 4, withAlpha(SKY.base, 0.85));
    }
    for (const [x, y, r] of f === 1 ? [[16, 80, 3], [26, 81, 4], [38, 80, 3.4], [45, 81, 2.4]] : [[14, 81, 2.6], [22, 80, 3.4], [33, 81, 4], [43, 80, 3]]) { c.circle(x, y, r, '#f4fbff'); c.set(Math.round(x) - 1, Math.round(y) - 1, SKY.hi); }
  }
  // frame and a half-open curtain
  c.rect(2, 2, 52, 4, '#b7c6d0'); c.hline(2, 53, 2, '#e6f0f4');
  c.rect(2, 2, 3, 84, '#b7c6d0'); c.rect(51, 2, 3, 84, '#b7c6d0');
  for (let x = 41; x < 51; x++) {
    const k = (x - 41) % 5;
    c.vline(x, 6, 80 - (k === 2 ? 1 : 0), k === 0 ? PERI.shade : k < 3 ? PERI.hi : PERI.base);
  }
  for (const [x, y] of [[43, 16], [47, 28], [43, 41], [47, 54], [43, 67]]) { c.set(x, y, WHITE); c.set(x + 1, y, WHITE); c.set(x, y + 1, WHITE); }
  c.outline(INK);
  return c;
}
/** The curtain pulled shut, alone (drawn over the pet while it showers): see-through enough to show a shape. */
function drawShowerCurtain() {
  const c = new PixelCanvas(56, 92);
  for (let x = 5; x < 51; x++) {
    const k = (x - 5) % 6;
    const col = k === 0 ? PERI.shade : k < 3 ? PERI.hi : PERI.base;
    const hem = 80 + (k === 3 ? 1 : 0);
    c.vline(x, 6, hem, withAlpha(col, 0.86));
  }
  for (let y = 12; y < 78; y += 12) for (let x = 9 + ((y / 12) % 2) * 6; x < 48; x += 12) { c.set(x, y, WHITE); c.set(x + 1, y, WHITE); c.set(x, y + 1, WHITE); }
  for (let x = 6; x < 51; x += 6) c.set(x, 6, '#e6f0f4'); // rings on the rail
  c.outline(INK);
  return c;
}
/** Walk-in shower (56x92): 0 off, 1-2 running, 3 the closed curtain on its own. */
export const buildShowerSheet = () => sheet([[drawShower(0), drawShower(1), drawShower(2), drawShowerCurtain()]], 56, 92);

/** Mop and bucket (26x46). */
/** The mop in the player's hand (28x44; the head is at the bottom left). */
export function buildMop() {
  const c = new PixelCanvas(28, 44);
  for (const [dx, col] of [[0, WOOD.dark], [1, WOOD.hi], [2, WOOD.mid]]) c.line(23 + dx, 2, 11 + dx, 29, col);
  c.poly([[7, 28], [17, 28], [18, 31], [6, 31]], SKY.shade); c.hline(7, 16, 28, SKY.hi);
  c.poly([[6, 31], [18, 31], [22, 40], [18, 42], [5, 42], [2, 40]], CREAM.base);
  for (const [x0, x1] of [[8, 5], [11, 10], [14, 15], [16, 19]]) c.line(x0, 32, x1, 41, CREAM.shade);
  c.line(9, 32, 7, 39, WHITE); c.line(13, 32, 13, 39, WHITE);
  c.outline(INK);
  return c;
}

/** Where the mop has been: a wet patch that dries (22x9, no outline). */
export function buildWetFloor() {
  const c = new PixelCanvas(22, 9);
  c.ellipse(11, 4.5, 10, 3.8, SKY.hi);
  c.hline(6, 11, 3, WHITE); c.hline(12, 16, 5, WHITE);
  return c;
}

export function buildMopBucket() {
  const c = new PixelCanvas(26, 46);
  c.line(18, 2, 13, 30, WOOD.mid); c.line(19, 2, 14, 30, WOOD.hi);
  c.poly([[3, 26], [23, 26], [20, 45], [6, 45]], SKY.base);
  c.poly([[3, 26], [8, 26], [9, 45], [6, 45]], SKY.hi);
  c.poly([[19, 26], [23, 26], [20, 45], [17, 45]], SKY.shade);
  c.ellipse(13, 26, 10, 3, SKY.shade); c.ellipse(13, 26, 8.5, 2, '#eaf7ff');
  for (const [x, y, r] of [[8, 24, 2.4], [13, 23, 3], [18, 24.5, 2]]) { c.circle(x, y, r, WHITE); c.set(x - 1, y - 1, SKY.hi); }
  c.hline(5, 21, 34, SKY.deep);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- playroom
/** Little show stage for learning tricks (64x24). */
export function buildTrickStage() {
  const c = new PixelCanvas(64, 24);
  c.rect(2, 8, 60, 10, PLUM.shade);
  c.ellipse(32, 17, 30, 6, PLUM.shade);
  c.ellipse(32, 8, 30, 6.5, PLUM.hi);
  c.ellipse(32, 7.5, 27, 5.2, PLUM.base);
  for (let x = 5; x < 60; x += 9) {
    const y = 17 + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 32) / 30) ** 2)) * 3);
    c.circle(x + 0.5, y, 1.6, GOLD.base); c.set(x, y - 1, GOLD.hi);
  }
  c.poly([[32, 3], [34, 6.5], [39, 6.5], [35, 8.8], [37, 12], [32, 10], [27, 12], [29, 8.8], [25, 6.5], [30, 6.5]], GOLD.base);
  c.outline(INK);
  return c;
}
