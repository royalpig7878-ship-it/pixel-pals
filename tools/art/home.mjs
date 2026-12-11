// Placeholder furniture for the bathroom, kitchen, living room and doors (Phase 3).
// Same conventions as furniture.mjs: anchored bottom-centre, ink outline, shared palette.
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import {
  INK, WOOD, CREAM, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, TERRA, RED, PEACH, WHITE, TRIM,
} from './palette.mjs';

// ---------------------------------------------------------------- doors (2 frames: closed, open)
const DOOR_STYLES = {
  wood: { base: WOOD.light, shade: WOOD.mid, deep: WOOD.dark, hi: WOOD.hi },
  white: { base: '#f4efe6', shade: '#ddd3c4', deep: '#bfb19c', hi: '#ffffff' },
};

function drawDoor(style, open) {
  const P = DOOR_STYLES[style];
  const W = 38, H = 60;
  const c = new PixelCanvas(W, H);
  const x0 = 4, x1 = W - 5, y0 = 4; // opening
  if (open) {
    // dark doorway with a hint of the next room's floor
    for (let y = y0; y < H; y++) c.hline(x0, x1, y, y < H - 8 ? '#2a2033' : '#3e2f3a');
    c.hline(x0, x1, H - 9, '#4c3a44');
    // door leaf swung inward, seen edge-on
    c.rect(x0, y0, 6, H - y0, P.shade);
    c.vline(x0 + 5, y0, H - 1, P.deep);
    c.vline(x0, y0, H - 1, P.hi);
    c.circle(x0 + 3, 34, 1, GOLD.base);
  } else {
    c.rect(x0, y0, x1 - x0 + 1, H - y0, P.base);
    for (const [py, ph] of [[9, 18], [31, 23]]) {
      c.strokeRect(x0 + 5, py, x1 - x0 - 9, ph, P.shade);
      c.hline(x0 + 6, x1 - 5, py + 1, P.hi);
      c.vline(x0 + 6, py + 1, py + ph - 2, P.hi);
    }
    c.vline(x1, y0, H - 1, P.shade);
    c.circle(x1 - 4, 35, 1.6, GOLD.base);
    c.set(x1 - 5, 34, GOLD.hi);
  }
  // architrave
  c.rect(0, 0, W, 4, TRIM.base);
  c.rect(0, 0, 4, H, TRIM.base);
  c.rect(W - 4, 0, 4, H, TRIM.base);
  c.hline(0, W - 1, 0, TRIM.hi);
  c.vline(0, 0, H - 1, TRIM.hi);
  c.vline(W - 1, 0, H - 1, TRIM.shade);
  c.hline(4, W - 5, 3, TRIM.shade);
  c.vline(3, 4, H - 1, TRIM.shade);
  c.vline(W - 4, 4, H - 1, TRIM.hi);
  c.outline(INK);
  return c;
}
export const buildDoorSheet = (style) => sheet([[drawDoor(style, false), drawDoor(style, true)]], 38, 60);

// ---------------------------------------------------------------- bathroom
function drawBathtub(bubbles) {
  const W = 84, H = 44;
  const c = new PixelCanvas(W, H);
  const top = 14;
  // tub body: rounded enamel
  c.rect(6, top + 3, W - 12, 20, WHITE);
  c.ellipse(8, top + 12, 5, 10, WHITE);
  c.ellipse(W - 9, top + 12, 5, 10, WHITE);
  c.ellipse(W / 2, top + 22, W / 2 - 6, 6, WHITE);
  // shading (posterised)
  c.ellipse(W / 2, top + 22, W / 2 - 6, 6, '#e6e0e8', (nx, ny) => ny > 0.1);
  c.hline(10, W - 11, top + 8, '#ffffff');
  for (let x = 14; x < W - 14; x += 9) c.set(x, top + 12, '#ece6ee');
  // rim
  c.rect(3, top, W - 6, 4, '#f8f5fa');
  c.hline(3, W - 4, top, '#ffffff');
  c.hline(3, W - 4, top + 3, '#d8d0dc');
  // claw feet
  for (const fx of [12, W - 14]) {
    c.rect(fx, top + 26, 4, 3, GOLD.base);
    c.set(fx - 1, top + 28, GOLD.shade); c.set(fx + 4, top + 28, GOLD.shade);
    c.set(fx + 1, top + 26, GOLD.hi);
  }
  // faucet (left)
  c.rect(8, 3, 3, top - 3, GOLD.base);
  c.rect(8, 3, 9, 3, GOLD.base);
  c.set(16, 6, GOLD.shade);
  c.hline(8, 15, 3, GOLD.hi);
  c.circle(6, 9, 1.5, GOLD.shade);
  if (bubbles) {
    const r = rng(41);
    for (let i = 0; i < 14; i++) {
      const bx = 14 + i * 4.1 + r() * 2;
      const by = top - 1 - r() * 4;
      const rad = 3 + r() * 1.8;
      c.circle(bx, by, rad, '#ffffff');
      c.circle(bx, by, rad, '#e3f2fb', (nx, ny) => ny > 0.35);
    }
    c.set(30, top - 7, SKY.hi); c.set(52, top - 6, ROSE.hi); c.set(64, top - 8, SKY.hi);
  }
  c.outline(INK);
  return c;
}
export const buildBathtubSheet = () => sheet([[drawBathtub(false), drawBathtub(true)]], 84, 44);

export function buildSinkMirror() {
  const W = 34, H = 66;
  const c = new PixelCanvas(W, H);
  const cx = 17;
  // mirror
  c.ellipse(cx, 14, 11, 13, GOLD.shade);
  c.ellipse(cx, 14, 9, 11, '#cfe9f4');
  c.ellipse(cx, 14, 9, 11, '#b6dbea', (nx, ny) => nx + ny > 0.5);
  c.line(cx - 5, 9, cx - 2, 5, '#ffffff');
  c.line(cx - 4, 13, cx + 1, 7, '#e8f6fb');
  c.ellipse(cx, 2, 2, 1.5, GOLD.hi);
  // basin
  const by = 36;
  c.ellipse(cx, by + 3, 15, 5, WHITE);
  c.rect(2, by, 30, 3, WHITE);
  c.hline(2, 31, by, '#ffffff');
  c.ellipse(cx, by + 3, 15, 5, '#e2dce6', (nx, ny) => ny > 0.3);
  // tap
  c.rect(cx - 1, by - 5, 3, 5, GOLD.base);
  c.rect(cx - 1, by - 5, 6, 2, GOLD.base);
  c.set(cx, by - 5, GOLD.hi);
  c.circle(cx - 5, by - 2, 1.4, SKY.base);
  c.circle(cx + 7, by - 2, 1.4, RED.base);
  // pedestal
  c.rect(cx - 4, by + 8, 9, H - by - 10, WHITE);
  c.vline(cx + 4, by + 8, H - 3, '#e2dce6');
  c.rect(cx - 7, H - 3, 15, 3, WHITE);
  c.hline(cx - 7, cx + 7, H - 1, '#e2dce6');
  // toothbrush cup
  c.rect(27, by - 5, 4, 5, MINT.base);
  c.vline(28, by - 9, by - 5, ROSE.base);
  c.vline(30, by - 8, by - 5, SKY.base);
  c.outline(INK);
  return c;
}

export function buildTowelRack() {
  const c = new PixelCanvas(30, 28);
  c.rect(1, 2, 28, 2, GOLD.base);
  c.hline(1, 28, 2, GOLD.hi);
  c.circle(2, 3, 2, GOLD.shade);
  c.circle(27, 3, 2, GOLD.shade);
  // folded towel hanging over the bar
  c.rect(5, 3, 20, 22, ROSE.hi);
  for (let y = 6; y < 25; y += 4) c.hline(5, 24, y, '#ffffff');
  c.hline(5, 24, 20, ROSE.base);
  c.hline(5, 24, 21, ROSE.base);
  c.vline(24, 4, 24, ROSE.base);
  for (let x = 6; x < 25; x += 2) c.set(x, 25, ROSE.hi);
  c.outline(INK);
  return c;
}

export function buildBathShelf() {
  const c = new PixelCanvas(42, 24);
  c.rect(1, 17, 40, 4, WOOD.light);
  c.hline(1, 40, 17, WOOD.hi);
  c.hline(1, 40, 20, WOOD.mid);
  c.rect(4, 21, 3, 3, WOOD.mid);
  c.rect(35, 21, 3, 3, WOOD.mid);
  // bottles & jars
  const items = [
    [7, 9, 6, MINT.base, MINT.hi], [15, 5, 5, PERI.base, PERI.hi], [22, 11, 7, ROSE.base, ROSE.hi],
    [31, 8, 5, GOLD.base, GOLD.hi],
  ];
  for (const [x, top, w, col, hi] of items) {
    c.rect(x, top, w, 17 - top, col);
    c.vline(x + 1, top + 1, 15, hi);
    c.rect(x + 1, top - 2, w - 2, 2, WHITE);
  }
  c.circle(38, 14, 2.5, '#fff6d0'); // soap
  c.outline(INK);
  return c;
}

export function buildBathMat() {
  const c = new PixelCanvas(58, 14);
  c.ellipse(29, 7, 28, 6, MINT.base);
  c.ellipse(29, 7, 24, 4.5, MINT.hi);
  c.ellipse(29, 7, 20, 3, MINT.base);
  for (let x = 6; x < 54; x += 4) c.set(x, 7, '#ffffff');
  c.outline(INK);
  return c;
}

function drawDuck(f) {
  const c = new PixelCanvas(12, 12);
  const tilt = [0, -1, 0, 1][f];
  c.ellipse(6, 8 + Math.abs(tilt) * 0.3, 4.5, 3, GOLD.base);
  c.ellipse(6, 8, 4.5, 3, GOLD.shade, (nx, ny) => ny > 0.4);
  c.circle(8 + tilt * 0.5, 4.5, 2.5, GOLD.base);
  c.set(9 + tilt * 0.5, 4, INK);
  c.rect(10 + tilt * 0.5, 5, 2, 1, PEACH.shade);
  c.set(5, 7, GOLD.hi);
  c.outline(INK);
  return c;
}
export const buildDuckSheet = () => sheet([[0, 1, 2, 3].map(drawDuck)], 12, 12);

function drawSconce(on) {
  const c = new PixelCanvas(16, 22);
  c.rect(6, 12, 4, 8, GOLD.shade);
  c.rect(4, 19, 8, 2, GOLD.base);
  c.poly([[2, 13], [14, 13], [12, 4], [4, 4]], on ? '#fff3c4' : '#e6dccb');
  c.poly([[2, 13], [14, 13], [12, 4], [4, 4]], on ? GOLD.hi : '#d4c9b6', (nx) => nx > 0.3);
  c.hline(4, 11, 4, on ? '#ffffff' : '#efe6d6');
  c.outline(INK);
  return c;
}
export const buildSconceSheet = () => sheet([[drawSconce(true), drawSconce(false)]], 16, 22);

// ---------------------------------------------------------------- kitchen
function drawFridge(open) {
  const W = 36, H = 68;
  const c = new PixelCanvas(W, H);
  const body = { base: '#c8ecd8', shade: '#a6d6bc', hi: '#e6f8ee', deep: '#86bfa0' };
  c.rect(2, 4, 32, 62, body.base);
  c.ellipse(18, 6, 16, 4, body.base);
  c.vline(33, 6, 65, body.shade);
  c.vline(2, 6, 65, body.hi);
  c.hline(2, 33, 22, body.deep); // freezer split
  if (open) {
    // interior with shelves and food
    c.rect(4, 24, 28, 40, '#fffdf4');
    for (const y of [36, 48]) c.hline(4, 31, y, '#e6e0d2');
    const food = [[7, 31, RED.base, 4], [14, 30, GOLD.base, 5], [23, 32, LEAF.base, 3], [8, 43, PEACH.base, 6], [19, 42, SKY.base, 4],
      [26, 44, '#ffffff', 3], [9, 56, TERRA.base, 5], [20, 55, MINT.base, 6]];
    for (const [x, y, col, w] of food) { c.rect(x, y, w, 4, col); c.hline(x, x + w - 1, y, WHITE); }
    // door swung open to the right, edge-on
    c.rect(32, 23, 4, 43, body.shade);
    c.vline(35, 23, 65, body.deep);
  } else {
    c.rect(28, 26, 2, 12, '#ffffff');
    c.vline(30, 26, 37, body.deep);
  }
  c.rect(28, 9, 2, 8, '#ffffff');
  c.vline(30, 9, 16, body.deep);
  // magnets / note
  c.rect(8, 10, 6, 7, GOLD.hi);
  c.set(10, 9, RED.base);
  c.rect(5, 66, 4, 2, INK);
  c.rect(27, 66, 4, 2, INK);
  c.outline(INK);
  return c;
}
export const buildFridgeSheet = () => sheet([[drawFridge(false), drawFridge(true)]], 36, 68);

export function buildCounterStove() {
  const W = 76, H = 48;
  const c = new PixelCanvas(W, H);
  // cabinets
  c.rect(1, 18, W - 2, H - 20, WOOD.light);
  c.hline(1, W - 2, H - 3, WOOD.dark);
  for (const x of [3, 27, 51]) {
    c.strokeRect(x, 24, 22, 20, WOOD.mid);
    c.hline(x + 1, x + 20, 25, WOOD.hi);
    c.rect(x + 9, 27, 4, 1, GOLD.shade);
  }
  // countertop
  c.rect(0, 14, W, 5, CREAM.base);
  c.hline(0, W - 1, 14, '#ffffff');
  c.hline(0, W - 1, 18, CREAM.deep);
  // stove top (right half) with pot
  c.rect(42, 12, 30, 3, '#5a4a56');
  c.ellipse(64, 12, 5, 1.2, '#3a2e38');
  c.rect(46, 3, 16, 9, RED.base);
  c.hline(46, 61, 3, RED.hi);
  c.vline(60, 4, 11, RED.shade);
  c.rect(44, 5, 2, 2, RED.shade);
  c.rect(62, 5, 2, 2, RED.shade);
  c.rect(45, 1, 18, 2, '#c4c0c8');
  c.rect(52, 0, 4, 1, '#9c98a0');
  // cutting board + veg (left)
  c.rect(8, 11, 20, 3, WOOD.hi);
  c.circle(13, 9, 2, LEAF.base);
  c.rect(19, 9, 6, 2, PEACH.base);
  c.outline(INK);
  return c;
}

export function buildWallCabinet() {
  const c = new PixelCanvas(66, 26);
  c.rect(1, 1, 64, 23, WOOD.light);
  c.hline(1, 64, 1, WOOD.hi);
  c.hline(1, 64, 24, WOOD.dark);
  for (const x of [4, 34]) {
    c.strokeRect(x, 4, 28, 17, WOOD.mid);
    c.hline(x + 1, x + 26, 5, WOOD.hi);
  }
  c.rect(28, 12, 2, 4, GOLD.shade);
  c.rect(36, 12, 2, 4, GOLD.shade);
  c.outline(INK);
  return c;
}

function drawBowl(full) {
  const c = new PixelCanvas(22, 12);
  if (full) {
    const r = rng(9);
    c.ellipse(11, 5, 8, 3.5, '#b8743e');
    for (let i = 0; i < 14; i++) c.set(4 + Math.floor(r() * 14), 3 + Math.floor(r() * 4), i % 2 ? '#d49058' : '#8e5530');
  }
  c.ellipse(11, 8, 10, 3.5, ROSE.base);
  c.rect(2, 5, 18, 3, ROSE.base);
  c.ellipse(11, 5, 9, 2, full ? '#b8743e' : ROSE.deep);
  if (full) c.ellipse(11, 4, 7, 2.2, '#c98448');
  c.hline(4, 17, 7, ROSE.hi);
  c.ellipse(11, 9.5, 9, 2, ROSE.shade, (nx, ny) => ny > 0);
  c.set(9, 8, '#ffffff'); c.set(13, 8, '#ffffff');
  c.outline(INK);
  return c;
}
export const buildBowlSheet = () => sheet([[drawBowl(false), drawBowl(true)]], 22, 12);

export function buildTableChairs() {
  const W = 72, H = 40;
  const c = new PixelCanvas(W, H);
  // chairs (behind/side)
  for (const [x, dir] of [[6, 1], [W - 7, -1]]) {
    c.rect(x - 2, 6, 3, 32, WOOD.mid);
    c.rect(x - 2, 22, dir > 0 ? 14 : -12, 3, WOOD.mid);
    if (dir < 0) c.rect(x - 12, 22, 12, 3, WOOD.mid);
    c.rect(dir > 0 ? x + 9 : x - 11, 25, 2, 13, WOOD.dark);
    c.vline(x - 2, 6, 37, WOOD.hi);
    c.rect(x - 3, 5, 5, 2, WOOD.light);
  }
  // table
  c.rect(14, 16, 44, 4, WOOD.light);
  c.hline(14, 57, 16, WOOD.hi);
  c.hline(14, 57, 19, WOOD.dark);
  // tablecloth
  c.rect(18, 14, 36, 6, '#ffffff');
  for (let x = 18; x < 54; x += 4) for (let y = 14; y < 20; y += 2) if (((x - 18) / 4 + (y - 14) / 2) % 2 === 0) c.rect(x, y, 2, 2, RED.hi);
  c.rect(18, 20, 36, 4, '#ffffff');
  for (let x = 18; x < 54; x += 3) c.set(x, 23, RED.hi);
  c.rect(20, 24, 3, 14, WOOD.mid);
  c.rect(49, 24, 3, 14, WOOD.mid);
  // fruit bowl
  c.ellipse(36, 12, 6, 2.5, CREAM.base);
  c.circle(33, 9, 2, RED.base);
  c.circle(37, 8, 2, GOLD.base);
  c.circle(40, 10, 1.6, LEAF.base);
  c.outline(INK);
  return c;
}

function drawPendant(on) {
  const c = new PixelCanvas(26, 46);
  c.vline(13, 0, 30, INK);
  c.poly([[3, 42], [23, 42], [17, 31], [9, 31]], on ? GOLD.hi : '#d8cdb8');
  c.poly([[3, 42], [23, 42], [17, 31], [9, 31]], on ? GOLD.base : '#c4b89f', (nx) => nx > 0.3);
  c.hline(3, 22, 42, on ? GOLD.shade : '#a89c84');
  c.ellipse(13, 43, 4, 1.5, on ? '#ffffff' : '#ece4d4');
  c.rect(11, 29, 5, 2, '#5a4a56');
  c.outline(INK);
  return c;
}
export const buildPendantSheet = () => sheet([[drawPendant(true), drawPendant(false)]], 26, 46);

export function buildKitchenMat() {
  const c = new PixelCanvas(50, 12);
  c.rect(1, 1, 48, 10, '#ffffff');
  for (let y = 1; y < 11; y += 2) for (let x = 1; x < 49; x += 2) if (((x - 1) / 2 + (y - 1) / 2) % 2 === 0) c.rect(x, y, 2, 2, RED.base);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- living room
export function buildSofa() {
  const W = 98, H = 46;
  const c = new PixelCanvas(W, H);
  const S = PEACH;
  // back
  c.rect(8, 6, W - 16, 22, S.shade);
  c.ellipse(W / 2, 7, W / 2 - 8, 5, S.shade);
  for (const x of [12, 37, 62]) {
    c.rect(x, 9, 23, 18, S.base);
    c.ellipse(x + 11.5, 9, 11.5, 3, S.base);
    c.hline(x + 2, x + 20, 8, S.hi);
    c.vline(x + 22, 9, 26, S.shade);
  }
  // seat cushions
  c.rect(10, 26, W - 20, 9, S.base);
  c.hline(10, W - 11, 26, S.hi);
  c.vline(W / 2, 27, 34, S.shade);
  // base
  c.rect(6, 34, W - 12, 7, S.shade);
  c.hline(6, W - 7, 40, S.deep);
  // arms
  for (const x of [2, W - 13]) {
    c.rect(x, 18, 11, 23, S.base);
    c.ellipse(x + 5.5, 19, 5.5, 4, S.hi);
    c.vline(x + 10, 20, 40, S.shade);
  }
  // throw pillow
  c.rect(16, 18, 12, 10, PERI.base);
  c.rect(17, 19, 10, 2, PERI.hi);
  c.set(22, 23, PERI.deep);
  // feet
  for (const x of [8, W - 11]) c.rect(x, 41, 3, 4, WOOD.dark);
  c.outline(INK);
  return c;
}

function drawTv(state) {
  const W = 54, H = 56;
  const c = new PixelCanvas(W, H);
  // stand
  c.rect(3, 36, 48, 18, WOOD.light);
  c.hline(3, 50, 36, WOOD.hi);
  c.strokeRect(6, 40, 19, 11, WOOD.mid);
  c.strokeRect(29, 40, 19, 11, WOOD.mid);
  c.rect(14, 45, 3, 1, GOLD.shade);
  c.rect(37, 45, 3, 1, GOLD.shade);
  c.rect(5, 54, 3, 2, WOOD.dark);
  c.rect(46, 54, 3, 2, WOOD.dark);
  // tv body
  c.rect(8, 9, 38, 27, '#8a6a8e');
  c.hline(8, 45, 9, '#a888ac');
  c.vline(45, 10, 35, '#6a4e70');
  // antenna
  c.line(22, 9, 15, 1, INK);
  c.line(30, 9, 38, 2, INK);
  c.circle(15, 1, 1, GOLD.base);
  c.circle(38, 2, 1, GOLD.base);
  // screen
  const sx = 11, sy = 12, sw = 26, sh = 20;
  if (state === 'off') {
    c.rect(sx, sy, sw, sh, '#2f3a44');
    c.line(sx + 3, sy + 4, sx + 8, sy + 1, '#4c5a66');
  } else {
    const r = rng(state === 'a' ? 3 : 8);
    const bands = state === 'a' ? [SKY.hi, SKY.base, LEAF.hi, LEAF.base] : [GOLD.hi, PEACH.base, SKY.base, MINT.base];
    for (let y = 0; y < sh; y++) c.hline(sx, sx + sw - 1, sy + y, bands[Math.floor((y / sh) * bands.length)]);
    // a little cartoon character on screen
    const cx = state === 'a' ? sx + 10 : sx + 15;
    c.circle(cx, sy + 12, 3.5, '#ffffff');
    c.set(cx - 1, sy + 11, INK); c.set(cx + 1, sy + 11, INK);
    for (let i = 0; i < 6; i++) c.set(sx + Math.floor(r() * sw), sy + Math.floor(r() * 6), '#ffffff');
  }
  // knobs
  c.circle(41, 16, 1.6, GOLD.base);
  c.circle(41, 22, 1.6, GOLD.shade);
  for (let y = 27; y < 33; y += 2) c.hline(39, 43, y, '#6a4e70');
  c.outline(INK);
  return c;
}
export const buildTvSheet = () => sheet([[drawTv('off'), drawTv('a'), drawTv('b')]], 54, 56);

function drawFloorLamp(on) {
  const c = new PixelCanvas(22, 64);
  c.vline(11, 14, 60, WOOD.dark);
  c.vline(10, 14, 60, WOOD.mid);
  c.ellipse(11, 61, 7, 2.5, WOOD.dark);
  c.poly([[2, 16], [20, 16], [16, 2], [6, 2]], on ? '#fff3c4' : '#e8dcc6');
  c.poly([[2, 16], [20, 16], [16, 2], [6, 2]], on ? GOLD.hi : '#d6c8ae', (nx) => nx > 0.3);
  c.hline(2, 19, 16, on ? GOLD.base : '#bfb196');
  for (let x = 4; x < 20; x += 3) c.set(x, 15, on ? GOLD.shade : '#bfb196');
  c.outline(INK);
  return c;
}
export const buildFloorLampSheet = () => sheet([[drawFloorLamp(true), drawFloorLamp(false)]], 22, 64);

function drawYarn(f) {
  const c = new PixelCanvas(12, 12);
  c.circle(6, 6.5, 4.5, PLUM.hi);
  const a = (f * Math.PI) / 4;
  for (let i = -3; i <= 3; i += 2) {
    const dx = Math.cos(a) * i, dy = Math.sin(a) * i;
    c.line(6 + dx - Math.sin(a) * 3, 6.5 + dy + Math.cos(a) * 3, 6 + dx + Math.sin(a) * 3, 6.5 + dy - Math.cos(a) * 3, PLUM.base);
  }
  c.set(4, 4, '#ffffff');
  // loose strand
  const tail = [[10, 10], [11, 11]][f % 2];
  c.set(tail[0], tail[1], PLUM.base);
  c.outline(INK);
  return c;
}
export const buildYarnSheet = () => sheet([[0, 1, 2, 3].map(drawYarn)], 12, 12);

export function buildScratchPost() {
  const W = 30, H = 52;
  const c = new PixelCanvas(W, H);
  // base
  c.rect(1, 44, 28, 6, PERI.base);
  c.hline(1, 28, 44, PERI.hi);
  c.hline(1, 28, 49, PERI.deep);
  // post with sisal wraps
  c.rect(10, 10, 10, 34, '#e0c08c');
  for (let y = 11; y < 44; y += 2) c.hline(10, 19, y, '#c9a36c');
  c.vline(19, 10, 43, '#b48c58');
  // platform
  c.rect(3, 6, 24, 5, PERI.base);
  c.hline(3, 26, 6, PERI.hi);
  c.hline(3, 26, 10, PERI.deep);
  // dangling pom
  c.vline(25, 11, 18, INK);
  c.circle(25, 20, 2.5, ROSE.base);
  c.set(24, 19, ROSE.hi);
  c.outline(INK);
  return c;
}

export function buildRugRect() {
  const W = 128, H = 30;
  const c = new PixelCanvas(W, H);
  c.ellipse(W / 2, H / 2, W / 2 - 1, H / 2 - 1, '#d9b87c', (nx, ny) => Math.abs(nx) < 0.97);
  c.rect(6, 2, W - 12, H - 4, '#d9b87c');
  c.rect(10, 5, W - 20, H - 10, '#7a9a6c');
  c.rect(14, 8, W - 28, H - 16, '#d9b87c');
  for (let x = 20; x < W - 20; x += 10) {
    c.set(x, H / 2, '#7a9a6c'); c.set(x + 1, H / 2 - 1, '#7a9a6c'); c.set(x + 1, H / 2 + 1, '#7a9a6c'); c.set(x + 2, H / 2, '#7a9a6c');
  }
  for (let y = 3; y < H - 3; y += 2) { c.set(3, y, '#f1dcae'); c.set(W - 4, y, '#f1dcae'); }
  c.outline(INK);
  return c;
}

export function buildPictureCat() {
  const c = new PixelCanvas(32, 26);
  c.rect(0, 0, 32, 26, GOLD.shade);
  c.rect(1, 1, 30, 24, GOLD.base);
  c.rect(4, 4, 24, 18, '#f6e6d0');
  // a stylised sleeping creature portrait
  c.ellipse(16, 16, 8, 4, PEACH.base);
  c.poly([[10, 14], [11, 9], [14, 13]], PEACH.base);
  c.poly([[18, 13], [21, 9], [22, 14]], PEACH.base);
  c.hline(12, 14, 15, INK); c.hline(18, 20, 15, INK);
  c.set(16, 17, ROSE.base);
  c.hline(4, 27, 21, PEACH.shade);
  c.outline(INK);
  return c;
}
