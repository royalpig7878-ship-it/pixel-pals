/**
 * Reads the game's sound files (mono, 16-bit, as written by tools/audio/flac.mjs). Browsers have their
 * own FLAC decoders, but not every iPhone version accepts every file, and then the game is silent. With
 * this one the sounds do not depend on the browser. Phaser-free.
 */
const FIXED = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]];

class Reader {
  constructor(bytes) { this.bytes = bytes; this.pos = 0; } // pos in bits
  bits(n) {
    let v = 0;
    while (n > 0) {
      const left = 8 - (this.pos & 7), take = Math.min(left, n);
      v = (v << take) | ((this.bytes[this.pos >> 3] >> (left - take)) & ((1 << take) - 1));
      this.pos += take;
      n -= take;
    }
    return v;
  }
  signed(n) { return (this.bits(n) << (32 - n)) >> (32 - n); }
  /** Number of zeros before the next one. */
  unary() {
    let n = 0;
    for (;;) {
      if (this.pos >> 3 >= this.bytes.length) throw new Error('FLAC: unexpected end');
      const off = this.pos & 7;
      const rest = (this.bytes[this.pos >> 3] << off) & 0xff;
      if (rest) {
        const z = Math.clz32(rest) - 24;
        this.pos += z + 1;
        return n + z;
      }
      n += 8 - off;
      this.pos += 8 - off;
    }
  }
  align() { this.pos = (this.pos + 7) & ~7; }
}

/** Decode one block into x; returns its length. */
function block(r, x) {
  if (r.bits(16) !== 0xfff8) throw new Error('FLAC: lost sync');
  const size = r.bits(4);
  r.bits(12); // rate, channels, depth: always the ones from the file header
  const first = r.bits(8);
  if (first >= 0xe0) r.bits(16); else if (first >= 0xc0) r.bits(8); // block number
  const n = size === 12 ? 4096 : r.bits(16) + 1;
  r.bits(9); // checksum, padding
  const type = r.bits(6);
  const wasted = r.bits(1) ? r.unary() + 1 : 0;
  const depth = 16 - wasted;
  if (type === 0) x.fill(r.signed(depth), 0, n);
  else if (type === 1) for (let i = 0; i < n; i++) x[i] = r.signed(depth);
  else {
    const lpc = type >= 32;
    const order = lpc ? type - 31 : type - 8;
    for (let i = 0; i < order; i++) x[i] = r.signed(depth);
    let coefs = FIXED[order], shift = 0;
    if (lpc) {
      const precision = r.bits(4) + 1;
      shift = r.signed(5);
      coefs = Array.from({ length: order }, () => r.signed(precision));
    }
    if (r.bits(2) !== 0) throw new Error('FLAC: unknown coding');
    const parts = 1 << r.bits(4), len = n / parts;
    for (let p = 0, i = order; p < parts; p++) {
      const k = r.bits(4);
      for (const end = (p + 1) * len; i < end; i++) {
        const z = (r.unary() << k) | r.bits(k);
        let sum = 0;
        for (let j = 0; j < order; j++) sum += coefs[j] * x[i - 1 - j];
        x[i] = ((z >>> 1) ^ -(z & 1)) + (sum >> shift);
      }
    }
  }
  if (wasted) for (let i = 0; i < n; i++) x[i] <<= wasted;
  r.align();
  r.bits(16); // checksum
  return n;
}

function* decoder(data) {
  const bytes = new Uint8Array(data);
  if (String.fromCharCode(...bytes.subarray(0, 4)) !== 'fLaC') throw new Error('FLAC: not a FLAC file');
  const r = new Reader(bytes);
  r.pos = 18 * 8;
  const rate = r.bits(20);
  r.bits(12); // channels, depth, top of the length
  const samples = new Float32Array(r.bits(32) >>> 0);
  r.pos = 42 * 8;
  const x = new Int32Array(65536);
  for (let at = 0; at < samples.length;) {
    const n = block(r, x);
    for (let i = 0; i < n; i++) samples[at + i] = x[i] / 32768;
    at += n;
    yield;
  }
  return { rate, samples };
}

/** -> { rate, samples: Float32Array } */
export function decodeFlac(data) {
  const run = decoder(data);
  for (;;) {
    const step = run.next();
    if (step.done) return step.value;
  }
}

/** The same for long music, in slices of a few ms so the game does not stutter. */
export async function decodeFlacGently(data, slice = 5) {
  const run = decoder(data);
  for (;;) {
    const until = performance.now() + slice;
    do {
      const step = run.next();
      if (step.done) return step.value;
    } while (performance.now() < until);
    await new Promise((resolve) => setTimeout(resolve));
  }
}
