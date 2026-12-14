// Room surfaces (tileable so wallpaper/flooring can be swapped in Phase 7),
// lighting overlays, and the main-menu backdrop.
import { PixelCanvas, rng, withAlpha } from '../lib/canvas.mjs';
import { INK, WALL, WAINSCOT, TRIM, FLOOR, GOLD, TILE, LEMON, SAGE, WALNUT, DARKFLOOR, TERRA_TILE, SKY } from './palette.mjs';

/** 32x32 wallpaper: soft stripes with a tiny flower motif. */
export function buildWallpaperRose() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, WALL.base);
  c.rect(0, 0, 3, 32, WALL.stripe);
  c.rect(16, 0, 3, 32, WALL.stripe);
  const flower = (x, y) => {
    c.set(x, y - 1, WALL.dot); c.set(x - 1, y, WALL.dot); c.set(x + 1, y, WALL.dot); c.set(x, y + 1, WALL.dot);
    c.set(x, y, WALL.dot2);
  };
  flower(9, 7);
  flower(25, 23);
  c.set(9, 22, WALL.dot);
  c.set(25, 6, WALL.dot);
  return c;
}

/** 32x36 wainscot panel (lower wall), includes the chair rail at the top. */
export function buildWainscot() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, WAINSCOT.base);
  // chair rail
  c.rect(0, 0, 32, 4, TRIM.base);
  c.hline(0, 31, 0, TRIM.hi);
  c.hline(0, 31, 3, TRIM.shade);
  c.hline(0, 31, 4, TRIM.line);
  // raised panel
  c.strokeRect(3, 8, 26, 24, WAINSCOT.shade);
  c.hline(4, 27, 9, WAINSCOT.hi);
  c.vline(4, 9, 30, WAINSCOT.hi);
  c.hline(3, 28, 31, WAINSCOT.line);
  c.vline(28, 8, 31, WAINSCOT.line);
  return c;
}

/** 32x10 baseboard. */
export function buildBaseboard() {
  const c = new PixelCanvas(32, 10);
  c.rect(0, 0, 32, 10, TRIM.base);
  c.hline(0, 31, 0, TRIM.line);
  c.hline(0, 31, 1, TRIM.hi);
  c.hline(0, 31, 2, TRIM.hi);
  c.hline(0, 31, 7, TRIM.shade);
  c.hline(0, 31, 8, TRIM.shade);
  c.hline(0, 31, 9, TRIM.line);
  return c;
}

/** 32x6 crown molding. */
export function buildMolding() {
  const c = new PixelCanvas(32, 6);
  c.rect(0, 0, 32, 6, TRIM.base);
  c.hline(0, 31, 0, TRIM.shade);
  c.hline(0, 31, 3, TRIM.hi);
  c.hline(0, 31, 4, TRIM.shade);
  c.hline(0, 31, 5, TRIM.line);
  for (let x = 2; x < 32; x += 4) c.set(x, 1, TRIM.hi);
  return c;
}

/** 96x40 wooden floor tile: staggered planks with grain, seamless horizontally and vertically. */
export function buildFloorOak(FLOOR_PAL = FLOOR, seed = 1234) {
  const FLOOR = FLOOR_PAL;
  const W = 96, H = 40, PH = 8;
  const c = new PixelCanvas(W, H);
  const r = rng(seed);
  const plankCols = [FLOOR.a, FLOOR.b, FLOOR.c];
  for (let row = 0; row < H / PH; row++) {
    const y0 = row * PH;
    const offset = (row * 37) % 48;
    const seams = [offset, offset + 48].map((s) => s % W);
    // plank segments between seams
    for (let x = 0; x < W; x++) {
      const segIndex = seams.filter((s) => x >= s).length;
      const col = plankCols[(row + (segIndex % 2)) % plankCols.length];
      c.vline(x, y0, y0 + PH - 1, col);
    }
    c.hline(0, W - 1, y0, FLOOR.hi);
    c.hline(0, W - 1, y0 + PH - 1, FLOOR.seam);
    for (const s of seams) {
      c.vline(s, y0, y0 + PH - 1, FLOOR.seam);
      c.set((s + 1) % W, y0 + 1, FLOOR.hi);
    }
    // grain streaks
    for (let i = 0; i < 7; i++) {
      const gx = Math.floor(r() * W);
      const gy = y0 + 2 + Math.floor(r() * (PH - 4));
      const len = 3 + Math.floor(r() * 7);
      for (let k = 0; k < len; k++) c.set((gx + k) % W, gy, FLOOR.grain);
    }
    // knots
    if (r() < 0.6) {
      const kx = Math.floor(r() * (W - 4)) + 2;
      c.set(kx, y0 + 4, FLOOR.seam);
      c.set(kx + 1, y0 + 4, FLOOR.grain);
    }
  }
  return c;
}

/** Full-room shading overlay: banded (posterised) shadows keep the pixel-art look. */
export function buildRoomShading({ wallBottom = 158 } = {}) {
  const W = 480, H = 270;
  const c = new PixelCanvas(W, H);
  const band = (y0, y1, alpha) => c.rect(0, y0, W, y1 - y0, withAlpha(INK, alpha));
  // ceiling falloff
  band(0, 6, 0.22); band(6, 14, 0.14); band(14, 24, 0.08); band(24, 36, 0.04);
  // contact shadow along the base of the wall
  band(wallBottom, wallBottom + 3, 0.22);
  band(wallBottom + 3, wallBottom + 8, 0.12);
  band(wallBottom + 8, wallBottom + 16, 0.06);
  // side vignette
  const side = (x0, w, alpha) => {
    c.rect(x0, 0, w, H, withAlpha(INK, alpha));
  };
  side(0, 6, 0.16); side(6, 8, 0.08); side(14, 10, 0.04);
  side(W - 6, 6, 0.16); side(W - 14, 8, 0.08); side(W - 24, 10, 0.04);
  // front-of-floor darkening
  band(H - 8, H, 0.12); band(H - 18, H - 8, 0.06);
  return c;
}

/** Sunbeam that falls from the window onto the floor (day only). */
export function buildLightBeam() {
  const c = new PixelCanvas(140, 120);
  c.poly([[20, 0], [56, 0], [140, 120], [70, 120]], [255, 244, 214, 34]);
  c.poly([[28, 0], [48, 0], [118, 120], [86, 120]], [255, 244, 214, 26]);
  return c;
}

/** Warm banded radial glow for lamps (rendered additively). */
export function buildGlow(size = 128) {
  const c = new PixelCanvas(size, size);
  const r = size / 2;
  const steps = [[1.0, 0.07], [0.78, 0.11], [0.56, 0.16], [0.36, 0.22]];
  for (const [f, a] of steps) c.circle(r, r, r * f, withAlpha(GOLD.hi, a));
  return c;
}

/** Soft drop shadow under creatures. */
export function buildShadow() {
  const c = new PixelCanvas(22, 7);
  c.ellipse(11, 3.5, 10.5, 3.2, withAlpha(INK, 0.28));
  c.ellipse(11, 3.5, 7, 2.2, withAlpha(INK, 0.12));
  return c;
}

/** Main-menu backdrop: dusk sky, stars, layered hills, a cosy cottage. */
export function buildMenuBackground(W = 480, H = 270) {
  const D = H - 270; // a taller sky for phones held upright
  const c = new PixelCanvas(W, H);
  const bands = ['#1f1838', '#2b1d4e', '#3e2763', '#5a3478', '#7d4487', '#a3568f', '#c96b92', '#e5838e', '#f6a085', '#ffc48c'];
  const horizon = 200 + D;
  for (let y = 0; y < H; y++) {
    const t = Math.min(1, y / horizon);
    const f = t * (bands.length - 1);
    const i = Math.floor(f);
    const frac = f - i;
    for (let x = 0; x < W; x++) {
      const useNext = frac > 0.5 && i + 1 < bands.length && (frac > 0.75 || (x + y) % 2 === 0);
      c.set(x, y, useNext ? bands[i + 1] : bands[i]);
    }
  }
  const r = rng(99);
  for (let i = 0; i < 90 + D * 0.2; i++) {
    const x = Math.floor(r() * W), y = Math.floor(Math.pow(r(), 1.6) * (120 + D));
    const bright = r();
    c.set(x, y, bright > 0.85 ? '#ffffff' : bright > 0.5 ? '#e8d8ff' : '#a48ccc');
    if (bright > 0.95) { c.set(x - 1, y, '#a48ccc'); c.set(x + 1, y, '#a48ccc'); c.set(x, y - 1, '#a48ccc'); c.set(x, y + 1, '#a48ccc'); }
  }
  // moon
  const mx = Math.round(W * 0.817), my = 52 + Math.round(D * 0.45);
  c.circle(mx, my, 14, '#fff3d6');
  c.circle(mx, my, 14, '#f3dfb8', (nx, ny) => nx + ny > 0.9);
  c.circle(mx - 6, my - 4, 2.5, '#f3dfb8');
  c.circle(mx + 5, my + 6, 2, '#f3dfb8');
  // hills: far, mid, near
  const hillLayer = (base, amp, freq, phase, colour) => {
    for (let x = 0; x < W; x++) {
      const y = Math.round(D + base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.7 + phase) * amp * 0.35);
      c.vline(x, y, H - 1, colour);
    }
  };
  hillLayer(196, 9, 0.012, 0.5, '#6a3f7d');
  hillLayer(214, 8, 0.018, 2.2, '#4f2f68');
  // cottage on the mid hill
  const hx = Math.round(W * 0.709), hy = 196 + D;
  c.rect(hx, hy, 34, 22, '#3b2350');
  c.poly([[hx - 5, hy + 1], [hx + 17, hy - 16], [hx + 39, hy + 1]], '#2e1a40');
  c.rect(hx + 25, hy - 16, 5, 10, '#2e1a40');
  c.rect(hx + 6, hy + 6, 8, 7, GOLD.base);
  c.rect(hx + 7, hy + 7, 6, 5, GOLD.hi);
  c.vline(hx + 10, hy + 6, hy + 12, '#3b2350');
  c.rect(hx + 21, hy + 8, 7, 14, '#24152f');
  // chimney smoke
  for (let i = 0; i < 5; i++) c.circle(hx + 28 + i * 2, hy - 20 - i * 5, 2 + i * 0.5, withAlpha('#e8d8ff', 0.25 - i * 0.04));
  hillLayer(234, 6, 0.025, 4.1, '#352048');
  // foreground grass + tufts
  hillLayer(250, 3, 0.03, 1.0, '#26172f');
  for (let x = 4; x < W; x += 7 + Math.floor(r() * 9)) {
    const y = Math.round(D + 250 + Math.sin(x * 0.03 + 1) * 3);
    c.vline(x, y - 3, y, '#26172f');
    c.vline(x + 2, y - 2, y, '#26172f');
  }
  return c;
}

export function buildCloud() {
  const c = new PixelCanvas(56, 18);
  for (const [x, y, rx, ry] of [[14, 11, 10, 6], [27, 8, 12, 7.5], [41, 11, 10, 5.5], [24, 13, 18, 4.5]])
    c.ellipse(x, y, rx, ry, '#f7c6d6');
  for (const [x, y, rx, ry] of [[24, 6, 8, 4], [12, 9, 6, 3]]) c.ellipse(x, y, rx, ry, '#ffe0ea');
  c.ellipse(28, 14, 20, 3, '#e4a6c2', (nx, ny) => ny > 0);
  return c;
}

/** Tiny 3x3 firefly / dust mote sprite. */
export function buildMote() {
  const c = new PixelCanvas(3, 3);
  c.set(1, 1, '#ffffff');
  c.set(0, 1, withAlpha(GOLD.hi, 0.6)); c.set(2, 1, withAlpha(GOLD.hi, 0.6));
  c.set(1, 0, withAlpha(GOLD.hi, 0.6)); c.set(1, 2, withAlpha(GOLD.hi, 0.6));
  return c;
}


// ------------------------------------------------------------------ Phase 3 surfaces
// All rooms share the bedroom's vertical structure (wall 0-112, wainscot 112-148,
// baseboard 148-158, floor 158-270) so one shading overlay fits every room.

/** Bathroom wall: mint with a small white diamond dot pattern. */
export function buildWallpaperMint() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, TILE.mint);
  for (const [x, y] of [[8, 8], [24, 24]]) {
    c.set(x, y - 1, TILE.white); c.set(x - 1, y, TILE.white); c.set(x + 1, y, TILE.white); c.set(x, y + 1, TILE.white);
  }
  for (const [x, y] of [[24, 8], [8, 24]]) c.set(x, y, TILE.mintShade);
  return c;
}

/** Bathroom lower wall: white subway tiles under a mint rail. */
export function buildWainscotTiles() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, TILE.white);
  c.rect(0, 0, 32, 4, TILE.mint);
  c.hline(0, 31, 0, '#d4f5e2');
  c.hline(0, 31, 3, TILE.mintShade);
  c.hline(0, 31, 4, TILE.grout);
  for (let row = 0; row < 4; row++) {
    const y = 5 + row * 8;
    c.hline(0, 31, y + 7, TILE.grout);
    c.hline(0, 31, y, '#ffffff');
    const off = row % 2 ? 8 : 0;
    for (let x = off; x < 32; x += 16) c.vline(x, y, y + 6, TILE.grout);
    for (let x = off + 15; x < 32 + off; x += 16) c.vline(x % 32, y + 1, y + 6, TILE.shade);
  }
  return c;
}

/** Bathroom floor: cream / mint checkerboard. */
export function buildFloorChecker() {
  const c = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const cell = ((x >> 4) + (y >> 4)) % 2;
    c.set(x, y, cell ? TILE.mint : TILE.white);
  }
  for (const o of [0, 16]) {
    c.hline(0, 31, o, TILE.grout);
    c.vline(o, 0, 31, TILE.grout);
  }
  c.set(3, 3, '#ffffff'); c.set(4, 3, '#ffffff'); c.set(19, 19, '#d4f5e2'); c.set(20, 19, '#d4f5e2');
  return c;
}

/** Kitchen wall: soft lemon gingham. */
export function buildWallpaperLemon() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, LEMON.base);
  for (let i = 0; i < 32; i++) {
    for (const o of [4, 5, 20, 21]) { c.set(o, i, LEMON.check); c.set(i, o, LEMON.check); }
  }
  for (const o of [4, 5, 20, 21]) for (const p of [4, 5, 20, 21]) c.set(o, p, LEMON.line);
  c.set(12, 12, LEMON.dot); c.set(28, 28, LEMON.dot);
  return c;
}

/** Kitchen floor: terracotta tiles with cream grout. */
export function buildFloorTerracotta() {
  const c = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const cell = ((x >> 4) + (y >> 4)) % 2;
    c.set(x, y, cell ? TERRA_TILE.a : TERRA_TILE.b);
  }
  for (const o of [0, 16]) {
    c.hline(0, 31, o, TERRA_TILE.grout);
    c.vline(o, 0, 31, TERRA_TILE.grout);
    c.hline(1, 15, o + 1, TERRA_TILE.hi);
    c.hline(17, 31, o + 1, TERRA_TILE.hi);
  }
  return c;
}

/** Living room wall: sage stripes with a tiny leaf motif. */
export function buildWallpaperSage() {
  const c = new PixelCanvas(32, 32);
  c.rect(0, 0, 32, 32, SAGE.base);
  c.rect(0, 0, 2, 32, SAGE.stripe);
  c.rect(16, 0, 2, 32, SAGE.stripe);
  const leaf = (x, y) => { c.set(x, y, SAGE.leaf); c.set(x + 1, y - 1, SAGE.leaf); c.set(x + 1, y, SAGE.dot); c.set(x, y + 1, SAGE.leaf); };
  leaf(8, 8);
  leaf(24, 24);
  return c;
}

/** Living room lower wall: walnut panelling. */
export function buildWainscotWalnut() {
  const c = new PixelCanvas(32, 36);
  c.rect(0, 0, 32, 36, WALNUT.base);
  c.rect(0, 0, 32, 4, TRIM.base);
  c.hline(0, 31, 0, TRIM.hi);
  c.hline(0, 31, 3, TRIM.shade);
  c.hline(0, 31, 4, TRIM.line);
  c.strokeRect(3, 8, 26, 24, WALNUT.shade);
  c.hline(4, 27, 9, WALNUT.hi);
  c.vline(4, 9, 30, WALNUT.hi);
  c.hline(3, 28, 31, WALNUT.line);
  c.vline(28, 8, 31, WALNUT.line);
  return c;
}

export const buildFloorWalnut = () => buildFloorOak(DARKFLOOR, 98);

/** Cool screen glow (TV). */
export function buildGlowCool(size = 96) {
  const c = new PixelCanvas(size, size);
  const r = size / 2;
  const bands = [[1, 0.08], [0.75, 0.12], [0.5, 0.18], [0.28, 0.24]];
  for (const [f, a] of bands) c.circle(r, r, r * f, withAlpha(SKY.base, a));
  return c;
}
