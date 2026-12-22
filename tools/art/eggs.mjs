// Placeholder eggs + hatching props.
// Egg sheet: 32x32 frames, 8 columns.
//   row 0: wobble  [upright, lean left, upright, lean right]
//   row 1: [crack 1, crack 2, crack 3, bottom shell, top shell]
import { PixelCanvas, sheet, rng, withAlpha } from '../lib/canvas.mjs';
import { INK, GOLD, WOOD, ROSE, CREAM, PLUM } from './palette.mjs';

export const EGG_DESIGNS = {
  meadow: { base: '#fff4e0', shade: '#ecd3b0', deep: '#d4b48a', hi: '#ffffff', pattern: 'spots', p1: '#8fd16a', p2: '#6dbb4f' },
  forest: { base: '#c9b27a', shade: '#a8925c', deep: '#856f42', hi: '#e6d4a2', pattern: 'zigzag', p1: '#4f8f3e', p2: '#2c6634' },
  ember: { base: '#ff9a5a', shade: '#e0703a', deep: '#b04f2a', hi: '#ffd0a0', pattern: 'flames', p1: '#ffd23f', p2: '#fff1a8' },
  cosmic: { base: '#4a3a8a', shade: '#362a6c', deep: '#241c4c', hi: '#7a68c0', pattern: 'stars', p1: '#fff1a8', p2: '#9cf0ff' },
  mystery: { base: '#f1e6cf', shade: '#d6c4a2', deep: '#b39d78', hi: '#ffffff', pattern: 'mystery', p1: '#a77ad8', p2: '#5fc0d8' },
};

const CX = 16, CY = 18.5, RX = 8.5, RY = 11;

/** Egg-shaped coverage: narrower towards the top. Returns normalized distance. */
function eggDist(x, y) {
  const ny = (y + 0.5 - CY) / RY;
  const rx = RX * (ny < 0 ? 1 - 0.22 * -ny : 1);
  const nx = (x + 0.5 - CX) / rx;
  return { d: nx * nx + ny * ny, nx, ny };
}

function drawEggBody(design, { crack = 0 } = {}) {
  const c = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const { d, nx, ny } = eggDist(x, y);
      if (d > 0.97) continue; // avoid lone boundary pixels that become outline nubs
      let col = design.base;
      if (d > 0.62 && nx + ny * 0.6 > 0.25) col = design.shade;
      if (d > 0.85 && nx + ny > 0.6) col = design.deep;
      c.set(x, y, col);
    }
  }
  // pattern
  const r = rng(design.pattern.length * 97);
  const inside = (x, y, lim = 0.8) => eggDist(x, y).d <= lim;
  switch (design.pattern) {
    case 'spots':
      for (const [x, y, s] of [[12, 12, 2], [19, 15, 3], [13, 21, 2], [20, 24, 2], [16, 9, 1], [10, 17, 1]]) {
        c.rect(x, y, s, s, design.p1);
        if (s > 1) c.set(x + s - 1, y + s - 1, design.p2);
      }
      break;
    case 'zigzag':
      for (let x = 6; x < 27; x++) {
        const y = 18 + ((x % 4) < 2 ? (x % 2) : 1 - (x % 2)) * 2 - 1;
        for (const yy of [y, y + 1]) if (inside(x, yy, 0.9)) c.set(x, yy, design.p1);
        if (inside(x, y + 2, 0.9)) c.set(x, y + 2, design.p2);
      }
      for (const [x, y] of [[14, 10], [18, 11], [12, 25], [19, 26]]) c.set(x, y, design.p2);
      break;
    case 'flames':
      for (let x = 7; x < 26; x++) {
        const h = 3 + Math.round(Math.abs(Math.sin(x * 0.9)) * 4);
        for (let k = 0; k < h; k++) if (inside(x, 28 - k, 0.95)) c.set(x, 28 - k, k > h - 2 ? design.p2 : design.p1);
      }
      for (const [x, y] of [[13, 11], [19, 13], [16, 16]]) c.set(x, y, design.p1);
      break;
    case 'mystery': {
      // question marks, and a band of colour that changes from one side to the other
      const mark = (x, y, col) => {
        c.hline(x, x + 2, y, col); c.set(x + 3, y + 1, col); c.set(x + 2, y + 2, col); c.set(x + 1, y + 3, col); c.set(x + 1, y + 5, col);
      };
      mark(10, 9, design.p1); mark(17, 20, design.p2);
      for (let x = 6; x < 27; x++) {
        const y = Math.round(17 + Math.sin(x * 0.6) * 1.2);
        for (const yy of [y, y + 1]) if (inside(x, yy, 0.95)) c.set(x, yy, x < 16 ? design.p1 : design.p2);
      }
      for (const [x, y] of [[20, 11], [9, 24], [21, 27]]) if (inside(x, y)) c.set(x, y, design.p1);
      break;
    }
    case 'stars': {
      for (let i = 0; i < 14; i++) {
        const x = 9 + Math.floor(r() * 14), y = 10 + Math.floor(r() * 18);
        if (inside(x, y)) c.set(x, y, i % 3 ? design.p1 : design.p2);
      }
      // one bigger twinkle
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(18 + dx, 14 + dy, design.p1);
      // swirl band
      for (let x = 7; x < 26; x++) {
        const y = Math.round(21 + Math.sin(x * 0.5) * 1.5);
        if (inside(x, y, 0.95)) c.set(x, y, design.hi);
      }
      break;
    }
    default:
      break;
  }
  // highlight
  for (const [x, y] of [[12, 10], [11, 11], [11, 12], [12, 11]]) c.set(x, y, design.hi);
  c.set(13, 9, '#ffffff');

  // cracks
  const crackLines = [
    [[9, 17], [11, 15], [13, 18], [15, 15]],
    [[15, 15], [17, 18], [19, 15], [21, 17], [23, 15]],
    [[13, 18], [13, 21], [11, 23]],
  ];
  for (let i = 0; i < Math.min(crack, crackLines.length); i++) {
    const pts = crackLines[i];
    for (let k = 0; k < pts.length - 1; k++) c.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], INK);
  }
  if (crack >= 3) {
    // light leaking through the cracks
    for (const [x, y] of [[12, 16], [16, 16], [20, 16], [14, 19], [18, 17]]) c.set(x, y, GOLD.hi);
  }
  c.outline(INK);
  return c;
}

/** Horizontal shear for the wobble frames (keeps the base planted). */
function lean(src, amount) {
  const out = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    const shift = Math.round(amount * (29 - y) / 20);
    for (let x = 0; x < 32; x++) {
      const p = src.get(x, y);
      if (p[3]) out.set(x + shift, y, p, true);
    }
  }
  return out;
}

// Broken-shell edge: a soft zigzag (period 4, amplitude 1) across the egg.
const ZIG = Array.from({ length: 18 }, (_, i) => 16 + [1, 0, -1, 0][i % 4]);
function splitShell(src, part) {
  const out = new PixelCanvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const edge = ZIG[Math.max(0, Math.min(ZIG.length - 1, x - 7))];
      const keep = part === 'bottom' ? y >= edge : y < edge;
      const p = src.get(x, y);
      if (keep && p[3]) out.set(x, y, p, true);
    }
  }
  // ink rim along the broken edge (first/last opaque pixel of each column)
  for (let x = 0; x < 32; x++) {
    const ys = [];
    for (let y = 0; y < 32; y++) if (out.alpha(x, y)) ys.push(y);
    if (!ys.length) continue;
    const y = part === 'bottom' ? ys[0] : ys[ys.length - 1];
    out.set(x, y, INK, true);
    if (part === 'bottom' && ys.length > 2) out.set(x, y + 1, withAlpha(INK, 0.35));
  }
  return out;
}

export function buildEggSheet(designId) {
  const d = EGG_DESIGNS[designId];
  const whole = drawEggBody(d);
  const clean = drawEggBody(d, { crack: 0 });
  const row0 = [whole, lean(whole, -2), whole, lean(whole, 2)];
  const row1 = [drawEggBody(d, { crack: 1 }), drawEggBody(d, { crack: 2 }), drawEggBody(d, { crack: 3 }), splitShell(clean, 'bottom'), splitShell(clean, 'top')];
  return sheet([row0, row1], 32, 32, 8);
}

/** Woven nest with a blanket, the egg's spot in the home. */
export function buildNest() {
  const c = new PixelCanvas(44, 18);
  c.ellipse(22, 10, 21, 7.5, WOOD.light);
  c.ellipse(22, 10, 21, 7.5, WOOD.mid, (nx, ny) => ny > 0.3);
  for (let x = 3; x < 41; x += 3) c.vline(x, 9, 16, WOOD.dark);
  for (let x = 4; x < 41; x += 6) c.hline(x, x + 1, 11, WOOD.hi);
  // blanket inside
  c.ellipse(22, 7, 17, 4, ROSE.hi);
  c.ellipse(22, 7, 17, 4, ROSE.base, (nx, ny) => ny > 0.2);
  for (let x = 8; x < 37; x += 4) c.set(x, 6, CREAM.base);
  c.outline(INK);
  return c;
}

/** Velvet display cushion used on the egg selection screen. */
export function buildCushion() {
  const c = new PixelCanvas(40, 14);
  c.ellipse(20, 7, 19, 6, PLUM.base);
  c.ellipse(20, 7, 19, 6, PLUM.shade, (nx, ny) => ny > 0.25);
  c.ellipse(16, 4.5, 9, 2, PLUM.hi);
  for (const x of [3, 37]) c.rect(x - 1, 9, 2, 3, GOLD.base);
  c.outline(INK);
  return c;
}

/** Two-frame banded sunburst for the creature reveal (frames alternate instead of rotating). */
export function buildRevealRays() {
  const S = 160;
  const frames = [0, 1].map((f) => {
    const c = new PixelCanvas(S, S);
    const cx = S / 2, cy = S / 2;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > S / 2) continue;
        const a = Math.atan2(dy, dx) + (f * Math.PI) / 12;
        const ray = Math.floor(((a + Math.PI) / (Math.PI * 2)) * 12) % 2 === 0;
        if (!ray) continue;
        const band = dist < 30 ? 0.5 : dist < 50 ? 0.35 : dist < 66 ? 0.2 : 0.1;
        c.set(x, y, withAlpha(GOLD.hi, band));
      }
    }
    c.circle(cx, cy, 22, withAlpha('#ffffff', 0.35));
    return c;
  });
  return sheet([frames], S, S);
}
