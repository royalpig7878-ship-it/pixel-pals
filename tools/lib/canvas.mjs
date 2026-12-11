// Tiny pixel canvas used by the placeholder-art generator.
// All coordinates are integers (pixel units). Shapes use pixel centres for coverage tests
// so that fractional centres (e.g. 15.5) give perfectly symmetric results.
import { encodePNG } from './png.mjs';

const colourCache = new Map();

/** Parse '#rgb', '#rrggbb', '#rrggbbaa' or an [r,g,b,a] array. */
export function rgba(colour) {
  if (colour == null) return null;
  if (Array.isArray(colour)) return colour.length === 4 ? colour : [...colour, 255];
  let cached = colourCache.get(colour);
  if (cached) return cached;
  let hex = colour.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
  cached = [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
    hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255,
  ];
  colourCache.set(colour, cached);
  return cached;
}

export function withAlpha(colour, alpha) {
  const [r, g, b] = rgba(colour);
  return [r, g, b, Math.round(alpha * 255)];
}

/** Deterministic PRNG (mulberry32) so regenerated art is stable. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class PixelCanvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return [0, 0, 0, 0];
    const i = (y * this.width + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  alpha(x, y) {
    if (!this.inBounds(x, y)) return 0;
    return this.data[(y * this.width + x) * 4 + 3];
  }

  /** Set a pixel. Translucent colours are alpha-composited unless replace=true. */
  set(x, y, colour, replace = false) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (!this.inBounds(x, y) || colour == null) return;
    const [r, g, b, a] = rgba(colour);
    const i = (y * this.width + x) * 4;
    if (replace || a === 255 || this.data[i + 3] === 0) {
      if (a === 0 && !replace) return;
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = a;
      return;
    }
    if (a === 0) return;
    const sa = a / 255;
    const da = this.data[i + 3] / 255;
    const oa = sa + da * (1 - sa);
    this.data[i] = (r * sa + this.data[i] * da * (1 - sa)) / oa;
    this.data[i + 1] = (g * sa + this.data[i + 1] * da * (1 - sa)) / oa;
    this.data[i + 2] = (b * sa + this.data[i + 2] * da * (1 - sa)) / oa;
    this.data[i + 3] = oa * 255;
  }

  clear(x, y) {
    if (!this.inBounds(x, y)) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = this.data[i + 1] = this.data[i + 2] = this.data[i + 3] = 0;
  }

  rect(x, y, w, h, colour) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, colour);
    return this;
  }

  strokeRect(x, y, w, h, colour) {
    this.hline(x, x + w - 1, y, colour);
    this.hline(x, x + w - 1, y + h - 1, colour);
    this.vline(x, y, y + h - 1, colour);
    this.vline(x + w - 1, y, y + h - 1, colour);
    return this;
  }

  hline(x0, x1, y, colour) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, colour);
    return this;
  }

  vline(x, y0, y1, colour) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.set(x, y, colour);
    return this;
  }

  line(x0, y0, x1, y1, colour) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, colour);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }

  /** Filled ellipse. cx/cy may be fractional; coverage tested at pixel centres. */
  ellipse(cx, cy, rx, ry, colour, predicate) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        const d = nx * nx + ny * ny;
        if (d <= 1 && (!predicate || predicate(nx, ny, d, x, y))) this.set(x, y, colour);
      }
    }
    return this;
  }

  circle(cx, cy, r, colour) {
    return this.ellipse(cx, cy, r, r, colour);
  }

  /** Scanline polygon fill (even-odd), points = [[x,y],...]. */
  poly(points, colour) {
    const ys = points.map((p) => p[1]);
    const minY = Math.floor(Math.min(...ys)), maxY = Math.ceil(Math.max(...ys));
    for (let y = minY; y <= maxY; y++) {
      const sy = y + 0.5;
      const xs = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.ceil(xs[k] - 0.5); x <= Math.floor(xs[k + 1] - 0.5); x++) this.set(x, y, colour);
      }
    }
    return this;
  }

  /** Checkerboard dither of a colour over a rectangle. */
  dither(x, y, w, h, colour, phase = 0) {
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) if ((xx + yy + phase) % 2 === 0) this.set(xx, yy, colour);
    return this;
  }

  /** Draw from a character map. palette maps chars to colours; '.' and ' ' are transparent. */
  map(rows, palette, ox = 0, oy = 0, { flipX = false } = {}) {
    const width = Math.max(...rows.map((r) => r.length));
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === '.' || ch === ' ') return;
        const colour = palette[ch];
        if (colour === undefined) throw new Error(`No palette entry for '${ch}'`);
        this.set(ox + (flipX ? width - 1 - x : x), oy + y, colour);
      });
    });
    return this;
  }

  blit(src, dx, dy, { flipX = false, replace = false } = {}) {
    for (let y = 0; y < src.height; y++) {
      for (let x = 0; x < src.width; x++) {
        const px = src.get(x, y);
        if (px[3] === 0) continue;
        this.set(dx + (flipX ? src.width - 1 - x : x), dy + y, px, replace);
      }
    }
    return this;
  }

  /** Add an outline around every opaque pixel (4-neighbour, or 8 with diagonal). */
  outline(colour, { diagonal = false, threshold = 1 } = {}) {
    const solid = new Uint8Array(this.width * this.height);
    for (let i = 0; i < solid.length; i++) solid[i] = this.data[i * 4 + 3] >= threshold ? 1 : 0;
    const at = (x, y) => (x >= 0 && y >= 0 && x < this.width && y < this.height ? solid[y * this.width + x] : 0);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (at(x, y)) continue;
        let edge = at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1);
        if (!edge && diagonal) edge = at(x - 1, y - 1) || at(x + 1, y - 1) || at(x - 1, y + 1) || at(x + 1, y + 1);
        if (edge) this.set(x, y, colour, true);
      }
    }
    return this;
  }

  /** Recolour pixels that match `test(r,g,b,a,x,y)`. */
  recolour(test, colour) {
    for (let y = 0; y < this.height; y++)
      for (let x = 0; x < this.width; x++) {
        const p = this.get(x, y);
        if (p[3] && test(p[0], p[1], p[2], p[3], x, y)) this.set(x, y, colour, true);
      }
    return this;
  }

  /** Scale up by an integer factor (nearest neighbour). */
  scaled(factor) {
    const out = new PixelCanvas(this.width * factor, this.height * factor);
    for (let y = 0; y < out.height; y++)
      for (let x = 0; x < out.width; x++) out.set(x, y, this.get(Math.floor(x / factor), Math.floor(y / factor)), true);
    return out;
  }

  toPNG() {
    return encodePNG(this.width, this.height, this.data);
  }
}

/** Lay out equally sized frames into a sheet. frames: PixelCanvas[][] (rows of frames). */
export function sheet(rows, frameW, frameH, columns) {
  const cols = columns ?? Math.max(...rows.map((r) => r.length));
  const out = new PixelCanvas(cols * frameW, rows.length * frameH);
  rows.forEach((row, ry) => row.forEach((frame, rx) => out.blit(frame, rx * frameW, ry * frameH)));
  return out;
}
