// Tiny offline chiptune synth for PLACEHOLDER sounds (no dependencies).
// Everything renders into Float32Array buffers at SR and is written as 16-bit mono WAV.

export const SR = 22050;

/** Seeded random (mulberry32) so regenerated sounds are identical. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const buffer = (seconds) => new Float32Array(Math.max(1, Math.round(seconds * SR)));

const NOTE_INDEX = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
/** 'A4' -> 440 */
export function hz(note) {
  if (typeof note === 'number') return note;
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`bad note ${note}`);
  const midi = NOTE_INDEX[m[1]] + (Number(m[2]) + 1) * 12;
  return 440 * 2 ** ((midi - 69) / 12);
}

function wave(type, phase, duty, noise) {
  const p = phase - Math.floor(phase);
  switch (type) {
    case 'sine': return Math.sin(p * Math.PI * 2);
    case 'square': return p < duty ? 0.8 : -0.8;
    case 'triangle': return 1 - 4 * Math.abs(p - 0.5);
    case 'saw': return 2 * p - 1;
    case 'noise': return noise();
    default: throw new Error(`bad wave ${type}`);
  }
}

/**
 * Add one tone into `out` starting at `at` seconds.
 * freq -> freqEnd glides (exponential), attack/release in seconds, vibrato {rate, depth (semitones)}.
 */
export function tone(out, {
  at = 0, dur = 0.1, freq = 440, freqEnd = null, type = 'square', vol = 0.5, attack = 0.004, release = 0.05,
  duty = 0.5, vibrato = null, curve = 1, seed = 7, wrap = false,
}) {
  const f0 = hz(freq);
  const f1 = freqEnd == null ? f0 : hz(freqEnd);
  const start = Math.round(at * SR);
  const n = Math.round(dur * SR);
  const rel = Math.round(release * SR);
  const att = Math.max(1, Math.round(attack * SR));
  const rand = rng(seed);
  const noise = () => rand() * 2 - 1;
  let phase = 0;
  let held = 0;
  let counter = 0;
  for (let i = 0; i < n + rel; i++) {
    const t = Math.min(1, i / n);
    let f = f0 * (f1 / f0) ** (t ** curve);
    if (vibrato) f *= 2 ** ((Math.sin((i / SR) * vibrato.rate * Math.PI * 2) * vibrato.depth) / 12);
    phase += f / SR;
    let env = i < att ? i / att : 1;
    if (i >= n) env *= 1 - (i - n) / rel;
    let s;
    if (type === 'noise') {
      // "pitched" noise: hold a random value for SR/f samples
      if (counter <= 0) { held = noise(); counter = SR / Math.max(f, 1); }
      counter -= 1;
      s = held;
    } else {
      s = wave(type, phase, duty, noise);
    }
    let j = start + i;
    if (wrap) j %= out.length;
    if (j >= 0 && j < out.length) out[j] += s * env * vol;
  }
  return out;
}

/** Exponential decay envelope over a whole buffer region (for plucks / hits). */
export function decay(out, from = 0, seconds = 0.2) {
  const s = Math.round(from * SR);
  for (let i = s; i < out.length; i++) out[i] *= Math.exp(-(i - s) / (seconds * SR));
  return out;
}

/** A plucked note: tone with a fast exponential fade (bells, chimes, coins). */
export function pluck(out, { at = 0, freq, dur = 0.3, type = 'triangle', vol = 0.5, duty = 0.5, freqEnd = null, wrap = false }) {
  const tmp = buffer(dur + 0.01);
  tone(tmp, { dur, freq, freqEnd, type, vol, duty, attack: 0.002, release: 0.005 });
  decay(tmp, 0, dur / 4);
  return mixInto(out, tmp, at, 1, wrap);
}

export function mixInto(out, src, at = 0, gain = 1, wrap = false) {
  const s = Math.round(at * SR);
  for (let i = 0; i < src.length; i++) {
    let j = s + i;
    if (wrap) j %= out.length;
    if (j >= 0 && j < out.length) out[j] += src[i] * gain;
  }
  return out;
}

/** One-pole low-pass (softens noise and squares). */
export function lowpass(out, cutoff = 2000) {
  const k = 1 - Math.exp((-2 * Math.PI * cutoff) / SR);
  let y = 0;
  for (let i = 0; i < out.length; i++) {
    y += k * (out[i] - y);
    out[i] = y;
  }
  return out;
}

/** Low-pass whose cutoff moves from c0 to c1 (swooshes). */
export function sweep(out, c0, c1) {
  let y = 0;
  for (let i = 0; i < out.length; i++) {
    const c = c0 * (c1 / c0) ** (i / out.length);
    const k = 1 - Math.exp((-2 * Math.PI * c) / SR);
    y += k * (out[i] - y);
    out[i] = y;
  }
  return out;
}

/** Feedback echo. With wrap the echo tail continues at the start (seamless music loops). */
export function echo(out, delay = 0.25, feedback = 0.3, wrap = false) {
  const d = Math.round(delay * SR);
  const copy = Float32Array.from(out);
  let gain = feedback;
  for (let rep = 1; rep <= 4; rep++, gain *= feedback) mixInto(out, copy, (d * rep) / SR, gain, wrap);
  return out;
}

/** Normalise to a peak and soft-clip, with tiny fades so files never click. */
export function finish(out, peak = 0.85) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const g = max > 0 ? peak / max : 1;
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * g * 1.1) / Math.tanh(1.1);
  const fade = Math.min(64, out.length >> 2);
  for (let i = 0; i < fade; i++) {
    out[i] *= i / fade;
    out[out.length - 1 - i] *= i / fade;
  }
  return out;
}

/** Music loops: normalise without the edge fades (the loop point must stay continuous). */
export function finishLoop(out, peak = 0.8) {
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const g = max > 0 ? peak / max : 1;
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * g * 1.1) / Math.tanh(1.1);
  return out;
}

export function concat(...parts) {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

/** 16-bit PCM mono WAV. */
export function wav(samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return buf;
}
