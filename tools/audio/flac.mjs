// Small FLAC encoder (mono, 16-bit) so the generated sounds are lossless but about half the size
// of WAV, with no dependencies. Loops stay seamless, which MP3 cannot promise.
// Each block picks the smaller of the fixed predictors and a linear predictor (LPC).

const BLOCK = 4096;
const MAX_LPC = 10;
const PRECISION = 12; // bits per LPC coefficient

class Bits {
  constructor() { this.bytes = []; this.acc = 0; this.n = 0; }
  put(value, bits) {
    for (let i = bits - 1; i >= 0; i--) this.bit(Math.floor(value / 2 ** i) & 1);
  }
  bit(b) {
    this.acc = (this.acc << 1) | b;
    if (++this.n === 8) { this.bytes.push(this.acc); this.acc = 0; this.n = 0; }
  }
  signed(value, bits) { this.put(value < 0 ? value + 2 ** bits : value, bits); }
  zeros(count) { for (let i = 0; i < count; i++) this.bit(0); }
  align() { while (this.n) this.bit(0); }
}

const crc = (bytes, poly, width) => {
  const top = 1 << (width - 1), mask = width === 8 ? 0xff : 0xffff;
  let c = 0;
  for (const b of bytes) {
    c ^= b << (width - 8);
    for (let i = 0; i < 8; i++) c = (c & top ? (c << 1) ^ poly : c << 1) & mask;
  }
  return c;
};

const zigzag = (v) => (v >= 0 ? v * 2 : -v * 2 - 1);

/** Best Rice parameter and size for residuals [from, to). */
function rice(res, from, to) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += zigzag(res[i]);
  const n = to - from;
  let best = { k: 0, bits: Infinity };
  const guess = n ? Math.max(0, Math.floor(Math.log2(sum / n + 1))) : 0;
  for (let k = Math.max(0, guess - 1); k <= Math.min(14, guess + 1); k++) {
    let bits = 4 + n * (1 + k);
    for (let i = from; i < to; i++) bits += Math.floor(zigzag(res[i]) / 2 ** k);
    if (bits < best.bits) best = { k, bits };
  }
  return best;
}

/** Split the residual in 2^order partitions, whichever order is smallest. */
function partitions(res, order, size) {
  let best = null;
  for (let po = 0; po <= 5 && size % (1 << po) === 0 && size >> po > order; po++) {
    const len = size >> po;
    const parts = [];
    let bits = 6;
    for (let p = 0; p < 1 << po; p++) {
      const r = rice(res, p === 0 ? order : p * len, (p + 1) * len);
      parts.push(r.k);
      bits += r.bits;
    }
    if (!best || bits < best.bits) best = { po, parts, bits, len };
  }
  return best;
}

const FIXED = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]];

function predict(x, coefs, shift) {
  const res = new Int32Array(x.length);
  const div = 2 ** shift;
  for (let i = coefs.length; i < x.length; i++) {
    let sum = 0;
    for (let j = 0; j < coefs.length; j++) sum += coefs[j] * x[i - 1 - j];
    res[i] = x[i] - Math.floor(sum / div);
  }
  return res;
}

/** Levinson-Durbin on a windowed block, quantised to integers. */
function lpc(x, order) {
  const n = x.length;
  const w = new Float64Array(n);
  for (let i = 0; i < n; i++) { const t = (2 * i) / (n - 1) - 1; w[i] = x[i] * (1 - t * t); }
  const r = new Float64Array(order + 1);
  for (let lag = 0; lag <= order; lag++) for (let i = lag; i < n; i++) r[lag] += w[i] * w[i - lag];
  if (r[0] === 0) return null;
  let a = [];
  let err = r[0] * (1 + 1e-9);
  for (let i = 0; i < order; i++) {
    let k = r[i + 1];
    for (let j = 0; j < i; j++) k -= a[j] * r[i - j];
    k /= err;
    const prev = a;
    a = [...prev.map((v, j) => v - k * prev[i - 1 - j]), k];
    err *= 1 - k * k;
    if (err <= 0) return null;
  }
  const max = Math.max(...a.map(Math.abs));
  const shift = Math.min(15, PRECISION - 1 - Math.max(0, Math.floor(Math.log2(max)) + 1));
  if (!(shift >= 0)) return null;
  const lim = 2 ** (PRECISION - 1);
  return { coefs: a.map((v) => Math.max(-lim, Math.min(lim - 1, Math.round(v * 2 ** shift)))), shift };
}

function subframe(out, x, wasted) {
  const bps = 16 - wasted;
  out.bit(0); // zero padding bit
  const type = (t) => {
    out.put(t, 6);
    out.bit(wasted ? 1 : 0);
    if (wasted) { out.zeros(wasted - 1); out.bit(1); }
  };
  if (x.every((v) => v === x[0])) { type(0); out.signed(x[0], bps); return; }
  let best = { bits: x.length * bps, kind: 'verbatim' };
  const consider = (kind, coefs, shift, extra) => {
    const order = coefs.length;
    if (x.length <= order) return;
    const res = predict(x, coefs, shift);
    const p = partitions(res, order, x.length);
    const bits = p.bits + order * bps + extra;
    if (bits < best.bits) best = { bits, kind, coefs, shift, res, p };
  };
  FIXED.forEach((c) => consider('fixed', c, 0, 0));
  for (const order of [4, 7, MAX_LPC]) {
    const l = x.length > 64 ? lpc(x, order) : null;
    if (l) consider('lpc', l.coefs, l.shift, 9 + order * PRECISION);
  }
  if (best.kind === 'verbatim') {
    type(1);
    for (const v of x) out.signed(v, bps);
    return;
  }
  const order = best.coefs.length;
  type(best.kind === 'fixed' ? 8 + order : 32 + order - 1);
  for (let i = 0; i < order; i++) out.signed(x[i], bps);
  if (best.kind === 'lpc') {
    out.put(PRECISION - 1, 4);
    out.signed(best.shift, 5);
    for (const c of best.coefs) out.signed(c, PRECISION);
  }
  out.put(0, 2); // Rice coding, 4-bit parameters
  out.put(best.p.po, 4);
  best.p.parts.forEach((k, p) => {
    out.put(k, 4);
    for (let i = p === 0 ? order : p * best.p.len; i < (p + 1) * best.p.len; i++) {
      const v = zigzag(best.res[i]);
      out.zeros(Math.floor(v / 2 ** k));
      out.bit(1);
      out.put(v % 2 ** k, k);
    }
  });
}

/** Frame numbers use UTF-8 style coding. */
function utf8(n) {
  if (n < 0x80) return [n];
  if (n < 0x800) return [0xc0 | (n >> 6), 0x80 | (n & 63)];
  return [0xe0 | (n >> 12), 0x80 | ((n >> 6) & 63), 0x80 | (n & 63)];
}

/**
 * samples: -1..1. depth < 16 rounds quiet detail away, which FLAC then stores for free
 * (fine for chiptunes, and much smaller).
 */
export function flac(samples, rate, depth = 16) {
  const wasted = 16 - depth;
  const peak = 2 ** (depth - 1) - 1;
  const x = Int32Array.from(samples, (v) => Math.round(Math.max(-1, Math.min(1, v)) * peak));
  const out = [];
  const head = new Bits();
  for (const c of 'fLaC') head.put(c.charCodeAt(0), 8);
  head.put(0x80, 8); head.put(34, 24); // the only metadata block: stream info
  head.put(BLOCK, 16); head.put(BLOCK, 16); head.put(0, 24); head.put(0, 24);
  head.put(rate, 20); head.put(0, 3); head.put(15, 5); head.put(x.length, 36); head.zeros(128);
  out.push(Buffer.from(head.bytes));
  for (let f = 0; f * BLOCK < x.length; f++) {
    const block = x.subarray(f * BLOCK, (f + 1) * BLOCK);
    const b = new Bits();
    b.put(0xfff8, 16);
    b.put(block.length === BLOCK ? 12 : 7, 4); b.put(0, 4);
    b.put(0, 4); b.put(4, 3); b.put(0, 1); // mono, 16 bits
    for (const v of utf8(f)) b.put(v, 8);
    if (block.length !== BLOCK) b.put(block.length - 1, 16);
    b.put(crc(b.bytes, 0x07, 8), 8);
    subframe(b, block, wasted);
    b.align();
    b.put(crc(b.bytes, 0x8005, 16), 16);
    out.push(Buffer.from(b.bytes));
  }
  return Buffer.concat(out);
}
