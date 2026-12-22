// Sound effects, built with tools/audio/synth.mjs (music: music.mjs, room loops: ambience.mjs).
// Keys here = file names in public/assets/audio/ = keys in src/data/sounds.json.
import {
  SR, buffer, tone, pluck, mixInto, lowpass, sweep, echo, finish, hz, rng,
} from './synth.mjs';

const T = (seconds, fn) => {
  const b = buffer(seconds);
  fn(b);
  return finish(b);
};

// ------------------------------------------------------------------ sound effects
export const SFX = {
  // --- interface
  click: () => T(0.06, (b) => { tone(b, { dur: 0.018, freq: 1100, freqEnd: 900, type: 'square', duty: 0.25, release: 0.02 }); lowpass(b, 4000); }),
  open: () => T(0.16, (b) => { pluck(b, { freq: 'E5', dur: 0.12 }); pluck(b, { at: 0.05, freq: 'B5', dur: 0.12 }); }),
  close: () => T(0.16, (b) => { pluck(b, { freq: 'B5', dur: 0.12 }); pluck(b, { at: 0.05, freq: 'E5', dur: 0.12 }); }),
  deny: () => T(0.26, (b) => {
    tone(b, { dur: 0.07, freq: 196, type: 'square', vol: 0.4, release: 0.02 });
    tone(b, { at: 0.11, dur: 0.1, freq: 165, type: 'square', vol: 0.4, release: 0.03 });
    lowpass(b, 1800);
  }),

  // --- coins & progression
  coin: () => T(0.32, (b) => {
    tone(b, { dur: 0.05, freq: 'B5', type: 'square', duty: 0.25, vol: 0.5, release: 0.01 });
    tone(b, { at: 0.05, dur: 0.18, freq: 'E6', type: 'square', duty: 0.25, vol: 0.5, release: 0.08 });
    lowpass(b, 6000);
  }),
  buy: () => T(0.45, (b) => {
    const n = buffer(0.12);
    tone(n, { dur: 0.06, freq: 3000, type: 'noise', vol: 0.5, release: 0.05 });
    mixInto(b, lowpass(n, 5000));
    pluck(b, { at: 0.08, freq: 'G5', dur: 0.2, type: 'square', duty: 0.25, vol: 0.4 });
    pluck(b, { at: 0.16, freq: 'C6', dur: 0.28, type: 'square', duty: 0.25, vol: 0.4 });
  }),
  task: () => T(0.55, (b) => {
    pluck(b, { freq: 'G5', dur: 0.4, type: 'sine', vol: 0.6 });
    pluck(b, { at: 0.1, freq: 'C6', dur: 0.45, type: 'sine', vol: 0.6 });
    pluck(b, { at: 0.1, freq: 'C7', dur: 0.3, type: 'sine', vol: 0.12 });
  }),
  achievement: () => T(1.1, (b) => {
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => pluck(b, { at: i * 0.08, freq: n, dur: 0.3, type: 'square', duty: 0.25, vol: 0.35 }));
    tone(b, { at: 0.32, dur: 0.45, freq: 'E6', type: 'square', duty: 0.25, vol: 0.3, release: 0.25, vibrato: { rate: 6, depth: 0.25 } });
    tone(b, { at: 0.32, dur: 0.45, freq: 'C6', type: 'triangle', vol: 0.35, release: 0.25 });
    lowpass(b, 5000);
  }),
  newday: () => T(0.9, (b) => {
    ['C5', 'G5', 'E6', 'G6'].forEach((n, i) => pluck(b, { at: i * 0.12, freq: n, dur: 0.5, type: 'sine', vol: 0.5 }));
  }),

  // --- the pet
  happy: () => T(0.3, (b) => {
    tone(b, { dur: 0.08, freq: 700, freqEnd: 1150, type: 'sine', vol: 0.5, release: 0.03 });
    tone(b, { at: 0.12, dur: 0.1, freq: 800, freqEnd: 1400, type: 'sine', vol: 0.5, release: 0.04 });
  }),
  purr: () => T(0.7, (b) => {
    tone(b, { dur: 0.6, freq: 80, type: 'noise', vol: 0.6, attack: 0.08, release: 0.1 });
    lowpass(b, 500);
    for (let i = 0; i < b.length; i++) b[i] *= 0.55 + 0.45 * Math.sin((i / SR) * 2 * Math.PI * 23);
  }),
  sad: () => T(0.5, (b) => {
    tone(b, { dur: 0.38, freq: 520, freqEnd: 300, type: 'sine', vol: 0.5, release: 0.1, vibrato: { rate: 7, depth: 0.4 } });
  }),
  eat: () => T(0.34, (b) => {
    for (const at of [0, 0.17]) {
      const n = buffer(0.12);
      tone(n, { dur: 0.06, freq: 1400, type: 'noise', vol: 0.6, release: 0.04, seed: at ? 3 : 9 });
      mixInto(b, lowpass(n, 2200), at);
      tone(b, { at, dur: 0.05, freq: 230, freqEnd: 150, type: 'square', vol: 0.25, release: 0.03 });
    }
    lowpass(b, 3000);
  }),
  yuck: () => T(0.45, (b) => {
    tone(b, { dur: 0.35, freq: 220, freqEnd: 140, type: 'saw', vol: 0.5, release: 0.08, vibrato: { rate: 14, depth: 0.8 } });
    lowpass(b, 1400);
  }),
  yawn: () => T(0.8, (b) => {
    tone(b, { dur: 0.65, freq: 380, freqEnd: 240, type: 'sine', vol: 0.5, attack: 0.1, release: 0.12, curve: 0.6, vibrato: { rate: 5, depth: 0.3 } });
  }),
  startle: () => T(0.16, (b) => { tone(b, { dur: 0.08, freq: 700, freqEnd: 1700, type: 'square', duty: 0.25, vol: 0.45, release: 0.04 }); lowpass(b, 4000); }),
  sneeze: () => T(0.4, (b) => {
    tone(b, { dur: 0.14, freq: 500, freqEnd: 900, type: 'sine', vol: 0.4, attack: 0.05 });
    const n = buffer(0.25);
    tone(n, { dur: 0.08, freq: 6000, type: 'noise', vol: 0.8, release: 0.12 });
    mixInto(b, lowpass(n, 3500), 0.15);
  }),

  // --- garden, kitchen, tricks
  dig: () => T(0.3, (b) => {
    for (const at of [0, 0.13]) {
      const n = buffer(0.14);
      tone(n, { dur: 0.07, freq: 900, type: 'noise', vol: 0.8, attack: 0.01, release: 0.05, seed: at ? 5 : 2 });
      mixInto(b, lowpass(n, at ? 900 : 1400), at);
      tone(b, { at, dur: 0.05, freq: 130, freqEnd: 80, type: 'sine', vol: 0.5, release: 0.03 });
    }
  }),
  water: () => T(1, (b) => {
    tone(b, { dur: 0.85, freq: 5000, type: 'noise', vol: 0.5, attack: 0.08, release: 0.12, seed: 4 });
    lowpass(b, 3200);
    for (let i = 0; i < 7; i++) pluck(b, { at: 0.08 + i * 0.11, freq: 900 + ((i * 377) % 700), freqEnd: 1500 + ((i * 211) % 500), dur: 0.06, type: 'sine', vol: 0.18 });
  }),
  sizzle: () => T(1.1, (b) => {
    tone(b, { dur: 0.95, freq: 7000, type: 'noise', vol: 0.4, attack: 0.05, release: 0.15, seed: 8 });
    lowpass(b, 5200);
    for (let i = 0; i < 9; i++) pluck(b, { at: 0.05 + ((i * 0.117) % 0.9), freq: 2200 + ((i * 531) % 1500), dur: 0.03, type: 'square', vol: 0.2 });
  }),
  find: () => T(0.8, (b) => {
    ['D5', 'A5', 'D6', 'A6'].forEach((n, i) => pluck(b, { at: i * 0.07, freq: n, dur: 0.4, type: 'triangle', vol: 0.5 }));
    pluck(b, { at: 0.28, freq: 'D7', dur: 0.45, type: 'sine', vol: 0.25 });
  }),
  rustle: () => T(0.5, (b) => {
    for (const [at, dur] of [[0, 0.1], [0.14, 0.12], [0.3, 0.1]]) {
      const n = buffer(dur + 0.08);
      tone(n, { dur, freq: 4000, type: 'noise', vol: 0.6, attack: 0.03, release: 0.06, seed: 3 + at * 10 });
      mixInto(b, lowpass(n, 3800), at);
    }
  }),
  // --- room activities (1.9.0)
  crackle: () => T(0.9, (b) => {
    const r = rng(17);
    tone(b, { dur: 0.8, freq: 1200, type: 'noise', vol: 0.12, attack: 0.1, release: 0.1, seed: 21 });
    lowpass(b, 900);
    for (let i = 0; i < 11; i++) tone(b, { at: r() * 0.8, dur: 0.008, freq: 3000 + r() * 3000, type: 'noise', vol: 0.5 + r() * 0.3, release: 0.01, seed: 40 + i });
  }),
  whoosh: () => T(1, (b) => {
    tone(b, { dur: 0.9, freq: 3000, type: 'noise', vol: 0.4, attack: 0.15, release: 0.15, seed: 12, vibrato: { rate: 9, depth: 0.2 } });
    lowpass(b, 1800);
  }),
  tweet: () => T(0.5, (b) => {
    for (const [at, f] of [[0, 3400], [0.12, 2900], [0.2, 3600]]) tone(b, { at, dur: 0.07, freq: f, freqEnd: f * 0.8, type: 'sine', vol: 0.38, attack: 0.006, release: 0.03 });
  }),
  scribble: () => T(0.5, (b) => {
    for (const at of [0, 0.15, 0.3]) { const n = buffer(0.12); tone(n, { dur: 0.08, freq: 6000, type: 'noise', vol: 0.4, attack: 0.02, release: 0.04, seed: 9 + at * 20 }); mixInto(b, lowpass(n, 6000), at); }
  }),
  chirp: () => T(0.55, (b) => {
    for (const [at, f] of [[0, 2600], [0.1, 3000], [0.2, 2700], [0.36, 3200]]) tone(b, { at, dur: 0.05, freq: f, freqEnd: f * 1.25, type: 'sine', vol: 0.4, attack: 0.008, release: 0.03 });
  }),
  cricket: () => T(0.7, (b) => {
    for (const at of [0, 0.09, 0.18, 0.4, 0.49, 0.58]) tone(b, { at, dur: 0.04, freq: 4300, type: 'sine', vol: 0.4, attack: 0.006, release: 0.02, vibrato: { rate: 60, depth: 0.5 } });
  }),
  drumroll: () => T(0.9, (b) => {
    for (let i = 0; i < 14; i++) {
      const n = buffer(0.07);
      tone(n, { dur: 0.02, freq: 1800, type: 'noise', vol: 0.3 + i * 0.03, release: 0.03, seed: i + 1 });
      mixInto(b, lowpass(n, 2600), i * 0.05);
    }
    tone(b, { at: 0.7, dur: 0.1, freq: 160, freqEnd: 90, type: 'sine', vol: 0.8, release: 0.06 });
  }),

  // --- care & home
  splash: () => T(0.6, (b) => {
    tone(b, { dur: 0.1, freq: 5000, type: 'noise', vol: 0.8, release: 0.4 });
    sweep(b, 4000, 600);
    const r = rng(5);
    for (let i = 0; i < 5; i++) pluck(b, { at: 0.12 + i * 0.07, freq: 600 + r() * 700, freqEnd: 1400 + r() * 600, dur: 0.05, type: 'sine', vol: 0.18 });
  }),
  bubbles: () => T(0.6, (b) => {
    const r = rng(11);
    for (let i = 0; i < 7; i++) pluck(b, { at: i * 0.075 + r() * 0.03, freq: 500 + r() * 600, freqEnd: 1300 + r() * 700, dur: 0.06, type: 'sine', vol: 0.4 });
  }),
  brush: () => T(0.75, (b) => {
    for (let i = 0; i < 3; i++) {
      const n = buffer(0.2);
      tone(n, { dur: 0.16, freq: 7000, type: 'noise', vol: 0.5, attack: 0.04, release: 0.04, seed: 20 + i });
      mixInto(b, sweep(n, 1500, 5000), i * 0.24);
    }
  }),
  door: () => T(0.35, (b) => {
    tone(b, { dur: 0.06, freq: 140, freqEnd: 70, type: 'sine', vol: 0.8, release: 0.12 });
    const n = buffer(0.08);
    tone(n, { dur: 0.02, freq: 2500, type: 'noise', vol: 0.4, release: 0.03 });
    mixInto(b, lowpass(n, 2500), 0.005);
    tone(b, { at: 0.02, dur: 0.2, freq: 330, freqEnd: 420, type: 'triangle', vol: 0.08, release: 0.05 });
  }),
  switch: () => T(0.08, (b) => {
    tone(b, { dur: 0.01, freq: 6000, type: 'noise', vol: 0.6, release: 0.01 });
    tone(b, { dur: 0.015, freq: 1800, type: 'square', vol: 0.3, release: 0.01 });
    lowpass(b, 5000);
  }),
  fridge: () => T(0.5, (b) => {
    tone(b, { dur: 0.05, freq: 3000, type: 'noise', vol: 0.4, release: 0.05 });
    tone(b, { at: 0.04, dur: 0.4, freq: 110, type: 'triangle', vol: 0.3, attack: 0.05, release: 0.1 });
    lowpass(b, 1500);
  }),
  tidy: () => T(0.35, (b) => {
    tone(b, { dur: 0.25, freq: 8000, type: 'noise', vol: 0.6, attack: 0.05, release: 0.05 });
    sweep(b, 500, 6000);
    pluck(b, { at: 0.22, freq: 'A5', dur: 0.12, type: 'sine', vol: 0.3 });
  }),
  crash: () => T(0.9, (b) => {
    tone(b, { dur: 0.08, freq: 110, freqEnd: 50, type: 'sine', vol: 0.9, release: 0.15 });
    const n = buffer(0.6);
    tone(n, { dur: 0.05, freq: 5000, type: 'noise', vol: 0.7, release: 0.5, seed: 4 });
    mixInto(b, sweep(n, 3500, 400));
    const r = rng(8);
    for (let i = 0; i < 4; i++) pluck(b, { at: 0.08 + i * 0.09 + r() * 0.04, freq: 1500 + r() * 1500, dur: 0.08, type: 'triangle', vol: 0.15 });
  }),
  squeak: () => T(0.2, (b) => { tone(b, { dur: 0.13, freq: 1300, freqEnd: 1900, type: 'sine', vol: 0.5, release: 0.03, vibrato: { rate: 30, depth: 1.5 } }); }),
  boing: () => T(0.32, (b) => { tone(b, { dur: 0.24, freq: 180, freqEnd: 520, type: 'triangle', vol: 0.6, release: 0.06, curve: 0.5, vibrato: { rate: 18, depth: 0.7 } }); }),
  pop: () => T(0.1, (b) => { tone(b, { dur: 0.04, freq: 600, freqEnd: 1300, type: 'sine', vol: 0.6, release: 0.03 }); }),

  // --- growing up & eggs
  sparkle: () => T(1, (b) => {
    const notes = ['C7', 'G6', 'E6', 'C6', 'G6', 'E6', 'C6', 'G5'];
    notes.forEach((n, i) => pluck(b, { at: i * 0.07, freq: n, dur: 0.35, type: 'sine', vol: 0.35 }));
  }),
  fanfare: () => T(1.6, (b) => {
    const seq = [['G4', 0, 0.12], ['C5', 0.12, 0.12], ['E5', 0.24, 0.12], ['G5', 0.36, 0.3], ['E5', 0.66, 0.12], ['G5', 0.78, 0.7]];
    for (const [n, at, d] of seq) {
      tone(b, { at, dur: d, freq: n, type: 'square', duty: 0.25, vol: 0.35, release: 0.06 });
      tone(b, { at, dur: d, freq: hz(n) / 2, type: 'triangle', vol: 0.3, release: 0.06 });
    }
    lowpass(b, 5000);
    echo(b, 0.18, 0.2);
  }),
  crack: () => T(0.25, (b) => {
    tone(b, { dur: 0.015, freq: 7000, type: 'noise', vol: 0.9, release: 0.05, seed: 13 });
    tone(b, { at: 0.04, dur: 0.01, freq: 5000, type: 'noise', vol: 0.5, release: 0.04, seed: 14 });
    lowpass(b, 6000);
  }),
  warm: () => T(0.25, (b) => { tone(b, { dur: 0.12, freq: 200, freqEnd: 260, type: 'sine', vol: 0.6, attack: 0.02, release: 0.08 }); }),

  // --- mini-games
  beep: () => T(0.14, (b) => { tone(b, { dur: 0.09, freq: 'E5', type: 'square', duty: 0.5, vol: 0.4, release: 0.02 }); lowpass(b, 3500); }),
  go: () => T(0.4, (b) => { tone(b, { dur: 0.28, freq: 'E6', type: 'square', duty: 0.5, vol: 0.4, release: 0.08 }); lowpass(b, 4500); }),
  catch: () => T(0.12, (b) => { tone(b, { dur: 0.05, freq: 700, freqEnd: 1250, type: 'square', duty: 0.25, vol: 0.4, release: 0.03 }); lowpass(b, 5000); }),
  golden: () => T(0.4, (b) => {
    ['E6', 'G6', 'C7'].forEach((n, i) => pluck(b, { at: i * 0.05, freq: n, dur: 0.25, type: 'square', duty: 0.25, vol: 0.3 }));
    lowpass(b, 6000);
  }),
  bonk: () => T(0.3, (b) => {
    tone(b, { dur: 0.1, freq: 170, freqEnd: 70, type: 'square', vol: 0.5, release: 0.1 });
    tone(b, { dur: 0.03, freq: 1500, type: 'noise', vol: 0.5, release: 0.05 });
    lowpass(b, 1800);
  }),
  flip: () => T(0.1, (b) => {
    tone(b, { dur: 0.05, freq: 6000, type: 'noise', vol: 0.5, attack: 0.01, release: 0.02 });
    sweep(b, 1500, 6000);
  }),
  match: () => T(0.45, (b) => {
    pluck(b, { freq: 'C6', dur: 0.3, type: 'square', duty: 0.25, vol: 0.35 });
    pluck(b, { at: 0.08, freq: 'G6', dur: 0.35, type: 'square', duty: 0.25, vol: 0.35 });
    lowpass(b, 6000);
  }),
  miss: () => T(0.3, (b) => {
    tone(b, { dur: 0.08, freq: 'E4', type: 'triangle', vol: 0.5, release: 0.03 });
    tone(b, { at: 0.1, dur: 0.12, freq: 'C4', type: 'triangle', vol: 0.5, release: 0.06 });
  }),
  jump: () => T(0.2, (b) => { tone(b, { dur: 0.13, freq: 260, freqEnd: 720, type: 'square', duty: 0.25, vol: 0.4, release: 0.03, curve: 0.6 }); lowpass(b, 3500); }),
  hurt: () => T(0.35, (b) => {
    tone(b, { dur: 0.22, freq: 420, freqEnd: 130, type: 'square', vol: 0.45, release: 0.06 });
    tone(b, { dur: 0.06, freq: 2000, type: 'noise', vol: 0.4, release: 0.05 });
    lowpass(b, 2500);
  }),
  star: () => T(0.4, (b) => { pluck(b, { freq: 'A6', dur: 0.3, type: 'square', duty: 0.25, vol: 0.35 }); pluck(b, { freq: 'E6', dur: 0.3, type: 'sine', vol: 0.3 }); lowpass(b, 6000); }),
  win: () => T(1.2, (b) => {
    const seq = [['C5', 0], ['E5', 0.1], ['G5', 0.2], ['C6', 0.3], ['G5', 0.45], ['C6', 0.55]];
    seq.forEach(([n, at], i) => tone(b, { at, dur: i === seq.length - 1 ? 0.45 : 0.09, freq: n, type: 'square', duty: 0.25, vol: 0.35, release: 0.05 }));
    tone(b, { at: 0.55, dur: 0.45, freq: 'C4', type: 'triangle', vol: 0.4, release: 0.1 });
    lowpass(b, 5000);
  }),
  aww: () => T(0.8, (b) => {
    ['G4', 'F#4', 'F4'].forEach((n, i) => tone(b, { at: i * 0.18, dur: i === 2 ? 0.35 : 0.14, freq: n, type: 'triangle', vol: 0.5, release: 0.08, vibrato: i === 2 ? { rate: 6, depth: 0.3 } : null }));
  }),

  // --- footsteps, one per kind of floor (surfaces.json "step")
  step_wood: () => T(0.1, (b) => {
    tone(b, { dur: 0.025, freq: 210, freqEnd: 130, type: 'triangle', vol: 0.7, release: 0.03 });
    tone(b, { dur: 0.008, freq: 2400, type: 'noise', vol: 0.25, release: 0.012 });
    lowpass(b, 1500);
  }),
  step_tile: () => T(0.08, (b) => {
    tone(b, { dur: 0.012, freq: 760, freqEnd: 500, type: 'triangle', vol: 0.6, release: 0.025 });
    tone(b, { dur: 0.006, freq: 5000, type: 'noise', vol: 0.3, release: 0.01 });
    lowpass(b, 3500);
  }),
  step_soft: () => T(0.12, (b) => {
    tone(b, { dur: 0.04, freq: 1500, type: 'noise', vol: 0.5, attack: 0.012, release: 0.05, seed: 21 });
    tone(b, { dur: 0.03, freq: 120, freqEnd: 80, type: 'sine', vol: 0.4, release: 0.04 });
    lowpass(b, 700);
  }),
  step_grass: () => T(0.14, (b) => {
    tone(b, { dur: 0.06, freq: 5000, type: 'noise', vol: 0.5, attack: 0.02, release: 0.05, seed: 22 });
    lowpass(b, 2600);
  }),
  step_squish: () => T(0.16, (b) => {
    tone(b, { dur: 0.08, freq: 170, freqEnd: 420, type: 'sine', vol: 0.6, attack: 0.01, release: 0.05, curve: 1.6 });
    const n = buffer(0.1);
    tone(n, { dur: 0.03, freq: 1800, type: 'noise', vol: 0.25, attack: 0.01, release: 0.04, seed: 23 });
    mixInto(b, lowpass(n, 1200));
  }),

  // --- every species has its own voice (creatures.json "voice"); moods and ages change the pitch
  voice_cat: () => T(0.42, (b) => {
    tone(b, { dur: 0.13, freq: 560, freqEnd: 880, type: 'saw', vol: 0.4, attack: 0.03, release: 0.01, curve: 0.7 });
    tone(b, { at: 0.13, dur: 0.18, freq: 880, freqEnd: 560, type: 'saw', vol: 0.4, attack: 0.005, release: 0.07, vibrato: { rate: 9, depth: 0.25 } });
    lowpass(b, 1700);
  }),
  voice_dog: () => T(0.36, (b) => {
    for (const at of [0, 0.17]) {
      tone(b, { at, dur: 0.07, freq: 420, freqEnd: 230, type: 'saw', vol: 0.5, attack: 0.008, release: 0.04 });
      tone(b, { at, dur: 0.04, freq: 1500, type: 'noise', vol: 0.3, release: 0.04, seed: 31 });
    }
    lowpass(b, 1500);
  }),
  voice_rabbit: () => T(0.3, (b) => {
    for (const [at, f] of [[0, 1050], [0.13, 1250]]) tone(b, { at, dur: 0.06, freq: f, freqEnd: f * 1.3, type: 'triangle', vol: 0.4, attack: 0.015, release: 0.04 });
    lowpass(b, 3000);
  }),
  voice_fox: () => T(0.36, (b) => {
    tone(b, { dur: 0.06, freq: 820, freqEnd: 1450, type: 'triangle', vol: 0.5, attack: 0.008, release: 0.01 });
    tone(b, { at: 0.06, dur: 0.16, freq: 1450, freqEnd: 760, type: 'triangle', vol: 0.5, release: 0.06, vibrato: { rate: 16, depth: 0.5 } });
  }),
  voice_dragon: () => T(0.46, (b) => {
    tone(b, { dur: 0.3, freq: 230, freqEnd: 430, type: 'saw', vol: 0.5, attack: 0.03, release: 0.08, vibrato: { rate: 28, depth: 1.2 } });
    tone(b, { dur: 0.26, freq: 900, type: 'noise', vol: 0.15, attack: 0.05, release: 0.1, seed: 33 });
    lowpass(b, 1500);
  }),
  voice_slime: () => T(0.4, (b) => {
    tone(b, { dur: 0.12, freq: 240, freqEnd: 620, type: 'sine', vol: 0.6, attack: 0.01, release: 0.03 });
    tone(b, { at: 0.16, dur: 0.12, freq: 300, freqEnd: 760, type: 'sine', vol: 0.5, attack: 0.01, release: 0.05, vibrato: { rate: 22, depth: 0.8 } });
  }),
  voice_alien: () => T(0.46, (b) => {
    tone(b, { dur: 0.16, freq: 620, freqEnd: 1240, type: 'square', duty: 0.25, vol: 0.35, attack: 0.01, release: 0.01, vibrato: { rate: 34, depth: 1 } });
    tone(b, { at: 0.17, dur: 0.18, freq: 1100, freqEnd: 500, type: 'square', duty: 0.25, vol: 0.35, release: 0.06, vibrato: { rate: 34, depth: 1 } });
    lowpass(b, 2600);
  }),
  voice_monster: () => T(0.48, (b) => {
    tone(b, { dur: 0.36, freq: 170, freqEnd: 250, type: 'saw', vol: 0.6, attack: 0.04, release: 0.08, curve: 0.5 });
    lowpass(b, 900);
    for (let i = 0; i < b.length; i++) b[i] *= 0.6 + 0.4 * Math.sin((i / SR) * 2 * Math.PI * 17);
  }),

  // --- journal, photos, celebrations
  page: () => T(0.24, (b) => {
    tone(b, { dur: 0.14, freq: 7000, type: 'noise', vol: 0.5, attack: 0.05, release: 0.07, seed: 41 });
    lowpass(b, 3800);
  }),
  shutter: () => T(0.2, (b) => {
    for (const at of [0, 0.09]) {
      const n = buffer(0.07);
      tone(n, { dur: 0.012, freq: 6000, type: 'noise', vol: 0.8, release: 0.025, seed: at ? 43 : 42 });
      mixInto(b, lowpass(n, 5000), at);
      tone(b, { at, dur: 0.012, freq: at ? 900 : 1400, type: 'square', vol: 0.25, release: 0.015 });
    }
  }),
  birthday: () => T(1.9, (b) => {
    const seq = [['C5', 0, 0.12], ['E5', 0.16, 0.12], ['G5', 0.32, 0.12], ['C6', 0.48, 0.26], ['A5', 0.8, 0.12], ['B5', 0.96, 0.12], ['C6', 1.12, 0.5]];
    for (const [n, at, dur] of seq) {
      tone(b, { at, dur, freq: n, type: 'square', duty: 0.25, vol: 0.28, release: 0.06 });
      pluck(b, { at, freq: hz(n) * 2, dur: 0.4, type: 'sine', vol: 0.25 });
    }
    for (const n of ['C4', 'E4', 'G4']) tone(b, { at: 1.12, dur: 0.5, freq: n, type: 'triangle', vol: 0.16, release: 0.15 });
    lowpass(b, 5000);
  }),
};
