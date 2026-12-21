// Quiet background loops: what a room sounds like when nobody does anything.
import { SR, buffer, tone, pluck, mixInto, lowpass, echo, finishLoop, rng } from './synth.mjs';

/** Wind: filtered noise that swells slowly and loops without a seam. */
function wind(seconds, cutoff, vol, seed = 1) {
  const fade = Math.round(SR * 0.8);
  const n = Math.round(seconds * SR);
  const r = rng(seed);
  const raw = new Float32Array(n + fade);
  for (let i = 0; i < raw.length; i++) raw[i] = r() * 2 - 1;
  lowpass(lowpass(raw, cutoff), cutoff);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // the head is cross-faded with what follows the tail
    const k = Math.min(1, i / fade);
    const v = raw[i] * Math.sqrt(k) + (i < fade ? raw[n + i] * Math.sqrt(1 - k) : 0);
    out[i] = v * vol * (0.7 + 0.3 * Math.sin((i / n) * Math.PI * 4));
  }
  return out;
}

function bird(out, at, base, notes, vol) {
  for (const [dt, up, dur] of notes) tone(out, { at: at + dt, dur, freq: base * up, freqEnd: base * up * 1.22, type: 'sine', vol, attack: 0.01, release: 0.04, wrap: true });
}

function crickets(out, seconds, vol) {
  for (let t = 0; t < seconds - 0.01; t += 0.8) {
    for (let k = 0; k < 4; k++) tone(out, { at: t + k * 0.075, dur: 0.035, freq: 4200, type: 'sine', vol, attack: 0.008, release: 0.025, wrap: true });
  }
  for (let t = 0.35; t < seconds - 0.01; t += 1.25) {
    for (let k = 0; k < 3; k++) tone(out, { at: t + k * 0.09, dur: 0.04, freq: 3500, type: 'sine', vol: vol * 0.5, attack: 0.008, release: 0.03, wrap: true });
  }
}

export const AMBIENCE = {
  // birds and a breeze
  garden: () => {
    const out = wind(12, 420, 1.6, 3);
    bird(out, 0.6, 2500, [[0, 1, 0.06], [0.12, 1.15, 0.05], [0.24, 1, 0.07]], 0.16);
    bird(out, 3.1, 3100, [[0, 1, 0.04], [0.08, 1, 0.04], [0.16, 1, 0.04], [0.24, 1.2, 0.1]], 0.11);
    bird(out, 5.4, 2300, [[0, 1.2, 0.09], [0.18, 1, 0.12]], 0.13);
    bird(out, 8, 2700, [[0, 1, 0.05], [0.11, 1.12, 0.05], [0.22, 1.25, 0.05], [0.36, 1, 0.08]], 0.15);
    bird(out, 10.3, 3200, [[0, 1, 0.04], [0.09, 1.1, 0.05]], 0.08);
    echo(out, 0.19, 0.12, true);
    return finishLoop(out, 0.6);
  },
  // crickets, and an owl far away
  night: () => {
    const out = wind(10, 300, 1.4, 7);
    crickets(out, 10, 0.12);
    for (const [at, dur] of [[6.2, 0.22], [6.62, 0.5]]) tone(out, { at, dur, freq: 392, freqEnd: 370, type: 'sine', vol: 0.16, attack: 0.06, release: 0.15, wrap: true });
    return finishLoop(out, 0.5);
  },
  // the fridge
  kitchen: () => {
    const out = buffer(4);
    for (const [f, v] of [[55, 0.5], [110, 0.35], [165, 0.12], [220, 0.06]]) {
      for (let i = 0; i < out.length; i++) out[i] += Math.sin((2 * Math.PI * f * i) / SR) * v * (0.9 + 0.1 * Math.sin((Math.PI * i) / SR));
    }
    mixInto(out, wind(4, 600, 0.5, 11));
    return finishLoop(out, 0.5);
  },
  // a clock
  clock: () => {
    const out = buffer(2);
    for (const [at, f] of [[0.02, 1900], [1.02, 1500]]) {
      pluck(out, { at, freq: f, dur: 0.06, type: 'square', vol: 0.35, wrap: true });
      pluck(out, { at: at + 0.004, freq: f / 4, dur: 0.08, type: 'triangle', vol: 0.4, wrap: true });
    }
    return finishLoop(lowpass(out, 2600), 0.5);
  },
  // a dripping tap in a tiled room
  bathroom: () => {
    const out = buffer(9);
    for (const [at, f] of [[0.7, 900], [3.9, 1050], [4.3, 820], [7.1, 960]]) tone(out, { at, freq: f, freqEnd: f * 1.9, dur: 0.05, type: 'sine', vol: 0.5, attack: 0.004, release: 0.05, wrap: true });
    echo(out, 0.17, 0.45, true);
    mixInto(out, wind(9, 350, 0.35, 5));
    return finishLoop(out, 0.5);
  },
  // the arcade cabinet, idling in its corner
  playroom: () => {
    const out = buffer(8);
    for (const [n, at] of [['C5', 0.4], ['E5', 0.6], ['G5', 0.8], ['C6', 1], ['G5', 4.4], ['A5', 4.6], ['E5', 4.8], ['D5', 6.2], ['G4', 6.4]]) {
      pluck(out, { at, freq: n, dur: 0.16, type: 'triangle', vol: 0.3, wrap: true });
    }
    echo(out, 0.2, 0.25, true);
    mixInto(out, wind(8, 250, 0.3, 9));
    return finishLoop(out, 0.45);
  },
  // weather (ADR-48): steady rain with drops pattering close by
  rain: () => rainLoop(1300, 1.4, 0.2, 41),
  // the same rain heard through a window: muffled
  rain_soft: () => rainLoop(650, 1.2, 0.05, 43),
  // snow: a hush, a soft cold wind
  snow: () => {
    const out = wind(12, 220, 1.2, 47);
    return finishLoop(out, 0.45);
  },
};

function rainLoop(cutoff, vol, drops, seed) {
  const seconds = 8;
  const out = wind(seconds, cutoff, vol, seed);
  const r = rng(seed + 1);
  for (let i = 0; i < seconds * 14; i++) {
    const at = r() * (seconds - 0.05), f = 1400 + r() * 2600;
    tone(out, { at, dur: 0.018, freq: f, freqEnd: f * 0.6, type: 'sine', vol: drops * (0.4 + r() * 0.6), attack: 0.002, release: 0.015, wrap: true });
  }
  return finishLoop(out, 0.6); // (a filter here would click where the loop joins)
}
