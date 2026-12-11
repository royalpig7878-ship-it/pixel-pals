// Placeholder furniture sprites. Each is anchored bottom-centre in game (origin 0.5, 1).
import { PixelCanvas, sheet, rng } from '../lib/canvas.mjs';
import {
  INK, WOOD, CREAM, ROSE, GOLD, MINT, LEAF, SKY, PERI, PLUM, TERRA, RED, PEACH, WHITE,
} from './palette.mjs';

// ---------------------------------------------------------------- bed
export function buildBed() {
  const c = new PixelCanvas(76, 48);
  // headboard (left)
  c.rect(1, 9, 10, 37, WOOD.mid);
  c.ellipse(6, 9, 5, 6, WOOD.mid);
  c.rect(3, 12, 6, 28, WOOD.dark);
  c.ellipse(6, 11, 3, 3, WOOD.dark);
  c.vline(2, 6, 44, WOOD.hi);
  c.rect(4, 14, 4, 2, WOOD.light);
  // footboard (right)
  c.rect(65, 22, 10, 24, WOOD.mid);
  c.ellipse(70, 23, 5, 3.5, WOOD.mid);
  c.rect(67, 25, 6, 15, WOOD.dark);
  c.vline(66, 21, 44, WOOD.hi);
  // side rail
  c.rect(10, 33, 56, 9, WOOD.mid);
  c.hline(10, 65, 33, WOOD.hi);
  c.hline(10, 65, 41, WOOD.dark);
  for (let x = 16; x < 64; x += 12) c.vline(x, 35, 39, WOOD.light);
  // mattress
  c.rect(11, 24, 54, 10, '#f7f1ec');
  c.hline(11, 64, 33, '#dcd2d6');
  // pillow
  c.ellipse(19, 22, 8, 4.5, WHITE);
  c.ellipse(19, 22, 8, 4.5, '#e6dde8', (nx, ny) => ny > 0.45);
  c.set(14, 20, '#ffffff'); c.set(15, 19, '#ffffff');
  // blanket (quilt) hanging over the rail
  const B = PERI;
  c.rect(28, 20, 37, 18, B.base);
  c.ellipse(28, 29, 3, 9, B.base);
  for (let y = 23; y < 38; y += 5)
    for (let x = 30; x < 65; x += 6) {
      if (((x - 30) / 6 + (y - 23) / 5) % 2 === 0) c.rect(x, y, 6, 5, B.hi);
    }
  for (let y = 23; y < 38; y += 5) for (let x = 30; x < 65; x += 3) c.set(x, y, B.shade);
  // turned-down fold
  c.rect(28, 19, 37, 4, CREAM.base);
  c.hline(28, 64, 22, CREAM.shade);
  c.hline(28, 64, 37, B.deep);
  // scalloped hem
  for (let x = 30; x < 65; x += 4) c.set(x, 38, B.shade);
  // legs
  c.rect(2, 46, 3, 2, WOOD.deep);
  c.rect(70, 46, 3, 2, WOOD.deep);
  c.rect(12, 42, 3, 4, WOOD.deep);
  c.rect(61, 42, 3, 4, WOOD.deep);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- window (3 frames: day, sunset, night)
function drawWindow(phase) {
  const W = 72, H = 56;
  const c = new PixelCanvas(W, H);
  const gx0 = 18, gx1 = 53, gy0 = 9, gy1 = 43;
  const skies = {
    day: ['#7cc8f8', '#95d4fa', '#b2e1fc', '#cdeefe'],
    sunset: ['#8a5fb0', '#d0709a', '#f6977f', '#ffc98a'],
    night: ['#151a3a', '#1d2350', '#26306a', '#313e7e'],
  };
  const bands = skies[phase];
  const gh = gy1 - gy0 + 1;
  for (let y = gy0; y <= gy1; y++) {
    const t = (y - gy0) / gh;
    const idx = Math.min(bands.length - 1, Math.floor(t * bands.length));
    c.hline(gx0, gx1, y, bands[idx]);
    // dithered transition between bands
    const local = t * bands.length - idx;
    if (local > 0.7 && idx + 1 < bands.length) for (let x = gx0; x <= gx1; x++) if ((x + y) % 2 === 0) c.set(x, y, bands[idx + 1]);
  }
  if (phase === 'day') {
    for (const [x, y, r] of [[25, 17, 3], [29, 16, 4], [33, 18, 3], [44, 25, 2.5], [47, 24, 3.5], [50, 26, 2]])
      c.ellipse(x, y, r, r * 0.7, '#ffffff');
    c.circle(47, 14, 3, GOLD.hi);
  } else if (phase === 'sunset') {
    c.ellipse(40, 38, 6, 6, GOLD.hi);
    c.ellipse(40, 38, 4, 4, '#fffbe0');
    for (const [x, y] of [[24, 20], [30, 21], [46, 17]]) c.hline(x, x + 5, y, '#f8b0b0');
  } else {
    c.circle(44, 16, 4, '#fff6d0');
    c.circle(46, 15, 3.5, bands[0]);
    const r = rng(7);
    for (let i = 0; i < 16; i++) c.set(gx0 + Math.floor(r() * (gx1 - gx0)), gy0 + Math.floor(r() * 22), i % 3 ? '#ffffff' : GOLD.hi);
  }
  // distant hills + trees
  const hill = { day: [LEAF.base, LEAF.shade], sunset: ['#7a4f7a', '#5e3a66'], night: ['#1c2c3c', '#142030'] }[phase];
  for (let x = gx0; x <= gx1; x++) {
    const h1 = Math.round(39 + Math.sin(x * 0.25) * 2);
    const h2 = Math.round(41 + Math.sin(x * 0.4 + 2) * 1.5);
    c.vline(x, h1, gy1, hill[0]);
    c.vline(x, h2, gy1, hill[1]);
  }
  // glass shine
  if (phase !== 'night') {
    for (let i = 0; i < 6; i++) c.set(gx0 + 3 + i, gy0 + 8 - i, [255, 255, 255, 110]);
    for (let i = 0; i < 4; i++) c.set(gx0 + 3 + i, gy0 + 11 - i, [255, 255, 255, 70]);
  }
  // frame
  const F = { base: '#f6ead8', shade: '#dcc6a8', hi: '#ffffff' };
  c.rect(gx0 - 3, gy0 - 3, gx1 - gx0 + 7, 3, F.base);
  c.rect(gx0 - 3, gy1 + 1, gx1 - gx0 + 7, 3, F.base);
  c.rect(gx0 - 3, gy0, 3, gh, F.base);
  c.rect(gx1 + 1, gy0, 3, gh, F.base);
  c.rect(35, gy0, 2, gh, F.base); // mullion
  c.rect(gx0, 25, gx1 - gx0 + 1, 2, F.base); // transom
  c.hline(gx0 - 3, gx1 + 3, gy0 - 3, F.hi);
  c.hline(gx0, gx1, gy0, F.shade);
  c.hline(gx0, gx1, 27, F.shade);
  // sill
  c.rect(gx0 - 6, gy1 + 3, gx1 - gx0 + 13, 4, F.base);
  c.hline(gx0 - 6, gx1 + 6, gy1 + 3, F.hi);
  c.hline(gx0 - 6, gx1 + 6, gy1 + 6, F.shade);
  // tiny potted succulent on the sill
  c.rect(23, gy1 - 1, 5, 4, TERRA.base);
  c.hline(23, 27, gy1 - 1, TERRA.hi);
  c.ellipse(25.5, gy1 - 3, 2.5, 2, LEAF.base);
  c.set(25, gy1 - 4, LEAF.hi);
  // curtain rod
  c.rect(1, 2, 70, 2, WOOD.dark);
  c.circle(2, 3, 2, GOLD.shade);
  c.circle(70, 3, 2, GOLD.shade);
  // curtains
  const drawCurtain = (x0, x1, tieDir) => {
    for (let y = 4; y < 50; y++) {
      // pinch in at the tie-back
      const pinch = y > 26 && y < 34 ? (tieDir > 0 ? 2 : -2) : 0;
      const a = tieDir > 0 ? x0 : x0 - pinch;
      const b = tieDir > 0 ? x1 - pinch : x1;
      for (let x = a; x <= b; x++) {
        const fold = (x - x0) % 4;
        const col = fold === 0 ? ROSE.shade : fold === 2 ? ROSE.hi : ROSE.base;
        c.set(x, y, col);
      }
    }
    // tie-back band
    c.rect(tieDir > 0 ? x0 : x0 - 2, 29, x1 - x0 + 1, 2, GOLD.base);
    // scalloped hem
    for (let x = x0; x <= x1; x += 2) c.set(x, 50, ROSE.shade);
  };
  drawCurtain(4, 15, 1);
  drawCurtain(56, 67, -1);
  c.outline(INK);
  return c;
}

export function buildWindowSheet() {
  return sheet([[drawWindow('day'), drawWindow('sunset'), drawWindow('night')]], 72, 56);
}

// ---------------------------------------------------------------- bookshelf
export function buildBookshelf() {
  const c = new PixelCanvas(40, 62);
  c.rect(1, 3, 38, 57, WOOD.mid);
  c.rect(0, 1, 40, 3, WOOD.light);
  c.hline(0, 39, 1, WOOD.hi);
  c.rect(4, 6, 32, 52, WOOD.deep);
  const shelves = [21, 38, 55];
  shelves.forEach((y) => {
    c.rect(3, y, 34, 3, WOOD.light);
    c.hline(3, 36, y, WOOD.hi);
  });
  const r = rng(42);
  const bookCols = [RED.base, PERI.base, MINT.base, GOLD.base, PLUM.base, ROSE.base, SKY.shade, PEACH.base];
  // top shelf: books + little plant
  const fillBooks = (yBottom, x0, x1) => {
    let x = x0;
    while (x < x1) {
      const w = 2 + Math.floor(r() * 3);
      if (x + w > x1) break;
      const h = 9 + Math.floor(r() * 5);
      const col = bookCols[Math.floor(r() * bookCols.length)];
      c.rect(x, yBottom - h, w, h, col);
      c.hline(x, x + w - 1, yBottom - h + 2, [255, 255, 255, 90]);
      c.vline(x + w - 1, yBottom - h, yBottom - 1, [0, 0, 0, 50]);
      x += w + (r() < 0.15 ? 1 : 0);
    }
  };
  fillBooks(21, 5, 27);
  c.rect(29, 15, 6, 6, TERRA.base);
  c.hline(29, 34, 15, TERRA.hi);
  c.ellipse(32, 12, 4, 3, LEAF.base);
  c.set(31, 10, LEAF.hi); c.set(33, 11, LEAF.hi);
  // middle shelf: leaning books + a small trophy
  fillBooks(38, 13, 35);
  c.rect(6, 34, 5, 4, GOLD.base);
  c.rect(7, 30, 3, 4, GOLD.hi);
  c.rect(5, 29, 7, 2, GOLD.base);
  // bottom shelf: storage basket
  c.rect(6, 46, 28, 9, '#d9a86c');
  for (let x = 6; x < 34; x += 2) c.vline(x, 47, 54, '#bf8a52');
  c.hline(6, 33, 46, '#f0c890');
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- wardrobe
export function buildWardrobe() {
  const c = new PixelCanvas(48, 62);
  c.rect(2, 10, 44, 48, WOOD.light);
  c.rect(0, 7, 48, 4, WOOD.mid);
  c.hline(0, 47, 7, WOOD.hi);
  c.rect(3, 12, 20, 43, WOOD.mid);
  c.rect(25, 12, 20, 43, WOOD.mid);
  c.strokeRect(5, 14, 16, 39, WOOD.dark);
  c.strokeRect(27, 14, 16, 39, WOOD.dark);
  c.vline(6, 15, 51, WOOD.hi);
  c.vline(28, 15, 51, WOOD.hi);
  c.circle(21, 33, 1.5, GOLD.base);
  c.circle(27, 33, 1.5, GOLD.base);
  c.rect(2, 56, 44, 2, WOOD.dark);
  c.rect(3, 58, 4, 3, WOOD.deep);
  c.rect(41, 58, 4, 3, WOOD.deep);
  // hat box on top
  c.rect(28, 0, 14, 7, ROSE.base);
  c.rect(27, 0, 16, 2, ROSE.hi);
  c.vline(34, 0, 6, GOLD.base);
  c.vline(35, 0, 6, GOLD.base);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- nightstand + lamp (2 frames: on, off)
function drawNightstand(on) {
  const c = new PixelCanvas(28, 50);
  // table
  c.rect(1, 28, 26, 3, WOOD.light);
  c.hline(1, 26, 28, WOOD.hi);
  c.rect(2, 31, 24, 14, WOOD.mid);
  c.rect(4, 33, 20, 9, WOOD.dark);
  c.rect(5, 34, 18, 7, WOOD.mid);
  c.rect(12, 37, 4, 1, GOLD.base);
  c.rect(3, 45, 3, 5, WOOD.deep);
  c.rect(22, 45, 3, 5, WOOD.deep);
  // lamp base
  c.ellipse(14, 24, 5, 4, MINT.base);
  c.ellipse(14, 24, 5, 4, MINT.shade, (nx, ny) => nx > 0.3);
  c.set(11, 22, MINT.hi);
  c.rect(13, 15, 2, 6, GOLD.shade);
  // shade
  const shade = on ? [GOLD.hi, '#ffe9a0', GOLD.base] : ['#e9d2b0', '#dcc09a', '#c9a77e'];
  c.poly([[8, 4], [20, 4], [24, 16], [4, 16]], shade[1]);
  c.poly([[8, 4], [12, 4], [10, 16], [4, 16]], shade[0]);
  c.hline(4, 23, 15, shade[2]);
  c.hline(5, 22, 16, shade[2]);
  // book on table
  c.rect(19, 25, 7, 3, RED.base);
  c.hline(19, 25, 25, RED.hi);
  c.outline(INK);
  if (on) {
    // glowing bulb under the shade
    c.set(13, 17, '#ffffff');
    c.set(14, 17, '#ffffff');
  }
  return c;
}

export function buildNightstandSheet() {
  return sheet([[drawNightstand(true), drawNightstand(false)]], 28, 50);
}

// ---------------------------------------------------------------- plant
export function buildPlant() {
  const c = new PixelCanvas(26, 40);
  // leaves
  const leaves = [
    [13, 10, 4, 8, -0.2], [7, 16, 6, 3.5, 0], [19, 15, 6, 3.5, 0], [9, 8, 3, 6, 0], [18, 9, 3, 6, 0],
    [13, 19, 5, 4, 0], [5, 22, 4, 2.5, 0], [21, 22, 4, 2.5, 0],
  ];
  leaves.forEach(([x, y, rx, ry], i) => {
    c.ellipse(x, y, rx, ry, i % 2 ? LEAF.base : LEAF.shade);
  });
  leaves.forEach(([x, y, rx, ry]) => c.ellipse(x - 1, y - 1, rx * 0.45, ry * 0.45, LEAF.hi));
  // veins
  c.vline(13, 5, 18, LEAF.deep);
  // pot
  c.poly([[5, 25], [21, 25], [19, 39], [7, 39]], TERRA.base);
  c.rect(4, 24, 18, 4, TERRA.hi);
  c.hline(4, 21, 27, TERRA.shade);
  c.poly([[16, 28], [20, 28], [18.5, 39], [15, 39]], TERRA.shade);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- rug (flat floor decal)
export function buildRug() {
  const c = new PixelCanvas(112, 30);
  const cx = 56, cy = 15;
  c.ellipse(cx, cy, 55, 14.5, ROSE.shade);
  c.ellipse(cx, cy, 52, 13, GOLD.base);
  c.ellipse(cx, cy, 50, 12, ROSE.base);
  c.ellipse(cx, cy, 45, 10, CREAM.base);
  c.ellipse(cx, cy, 45, 10, CREAM.shade, (nx, ny, d) => d > 0.75);
  // diamond motif
  for (const dx of [-24, 0, 24]) {
    const s = dx === 0 ? 7 : 4;
    c.poly([[cx + dx, cy - s], [cx + dx + s * 1.6, cy], [cx + dx, cy + s], [cx + dx - s * 1.6, cy]], dx === 0 ? ROSE.base : PERI.base);
    c.poly([[cx + dx, cy - s / 2], [cx + dx + s * 0.8, cy], [cx + dx, cy + s / 2], [cx + dx - s * 0.8, cy]], GOLD.hi);
  }
  // stitched dots along the border
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
    c.set(Math.round(cx + Math.cos(a) * 48), Math.round(cy + Math.sin(a) * 11.5), CREAM.base);
  }
  c.outline(ROSE.deep);
  return c;
}

// ---------------------------------------------------------------- picture frame (wall)
export function buildPicture() {
  const c = new PixelCanvas(28, 22);
  c.rect(0, 0, 28, 22, GOLD.shade);
  c.strokeRect(1, 1, 26, 20, GOLD.base);
  c.hline(1, 26, 1, GOLD.hi);
  c.rect(3, 3, 22, 16, SKY.hi);
  c.rect(3, 3, 22, 6, SKY.base);
  c.circle(20, 7, 2, GOLD.hi);
  for (let x = 3; x < 25; x++) c.vline(x, Math.round(14 + Math.sin(x * 0.4) * 2), 18, LEAF.base);
  for (let x = 3; x < 25; x++) c.vline(x, Math.round(16 + Math.sin(x * 0.6 + 1)), 18, LEAF.shade);
  // tiny heart signature
  c.set(6, 15, ROSE.base); c.set(8, 15, ROSE.base); c.hline(6, 8, 16, ROSE.base); c.set(7, 17, ROSE.base);
  c.outline(INK);
  return c;
}

// ---------------------------------------------------------------- toy ball (4 rolling frames)
function drawBall(f) {
  const c = new PixelCanvas(12, 12);
  c.circle(6, 6, 5, RED.base);
  // rotating stripe
  const offsets = [-2, 0, 2, 4];
  const o = offsets[f];
  c.ellipse(6, 6, 5, 5, CREAM.base, (nx, ny, d, x) => Math.abs(x + 0.5 - (6 + o) + ny * 2) < 1.2);
  c.ellipse(6, 6, 5, 5, RED.shade, (nx, ny, d) => d > 0.55 && nx + ny > 0.5);
  c.set(4, 3, '#ffffff');
  c.set(3, 4, '#ffffff');
  c.outline(INK);
  return c;
}

export function buildBallSheet() {
  return sheet([[0, 1, 2, 3].map(drawBall)], 12, 12);
}
