// PLACEHOLDER sound effects and music loops, built with tools/audio/synth.mjs.
// Keys here = file names in public/assets/audio/ = keys in src/data/sounds.json.
import {
  SR, buffer, tone, pluck, mixInto, lowpass, sweep, echo, finish, finishLoop, hz, rng,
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
};

// ------------------------------------------------------------------ music
const CHORDS = {
  C: ['C', 'E', 'G'], Am: ['A', 'C', 'E'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Dm: ['D', 'F', 'A'],
};

function melody(out, bars, { at0, beat, type, duty, vol, release = 0.05, legato = 0.9 }) {
  let t = at0;
  for (const bar of bars) {
    for (const [note, beats] of bar) {
      if (note) tone(out, { at: t, dur: beats * beat * legato, freq: note, type, duty, vol, release, attack: 0.01, wrap: true, vibrato: beats >= 2 ? { rate: 5, depth: 0.15 } : null });
      t += beats * beat;
    }
  }
}

/** Cozy home loop: 8 bars, 88 bpm, soft lead over a gentle arpeggio. */
function homeMusic() {
  const bpm = 88, beat = 60 / bpm, bar = beat * 4;
  const prog = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G'];
  const out = buffer(bar * prog.length);
  // bass: root (half) + fifth (half)
  prog.forEach((c, i) => {
    const [r, , f] = CHORDS[c];
    tone(out, { at: i * bar, dur: beat * 1.8, freq: `${r}2`, type: 'triangle', vol: 0.45, release: 0.15, wrap: true });
    tone(out, { at: i * bar + beat * 2, dur: beat * 1.8, freq: `${f}2`, type: 'triangle', vol: 0.35, release: 0.15, wrap: true });
  });
  // arpeggio in eighths
  const arp = buffer(out.length / SR);
  prog.forEach((c, i) => {
    const [a, b, d] = CHORDS[c];
    const notes = [`${a}4`, `${b}4`, `${d}4`, `${b}4`, `${a}5`, `${d}4`, `${b}4`, `${d}4`];
    notes.forEach((n, k) => pluck(arp, { at: i * bar + k * beat / 2, freq: n, dur: beat * 0.9, type: 'sine', vol: 0.16, wrap: true }));
  });
  mixInto(out, arp);
  // lead
  const lead = buffer(out.length / SR);
  melody(lead, [
    [['E5', 1], ['G5', 1], ['A5', 1], ['G5', 1]],
    [['E5', 2], ['C5', 1], ['D5', 1]],
    [['C5', 1], ['A4', 1], ['C5', 1], ['D5', 1]],
    [['D5', 3], [null, 1]],
    [['E5', 1], ['G5', 1], ['C6', 1], ['B5', 1]],
    [['A5', 2], ['G5', 1], ['E5', 1]],
    [['F5', 1], ['E5', 1], ['D5', 1], ['C5', 1]],
    [['D5', 2], ['B4', 1], [null, 1]],
  ], { at0: 0, beat, type: 'square', duty: 0.25, vol: 0.2, release: 0.12 });
  lowpass(lead, 2600);
  echo(lead, beat * 0.75, 0.28, true);
  mixInto(out, lead);
  return finishLoop(out, 0.7);
}

/** Upbeat mini-game loop: 8 bars, 132 bpm, bass, drums and a bright lead. */
function gamesMusic() {
  const bpm = 132, beat = 60 / bpm, bar = beat * 4;
  const prog = ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'G'];
  const out = buffer(bar * prog.length);
  const bass = buffer(out.length / SR);
  prog.forEach((c, i) => {
    const r = CHORDS[c][0];
    for (let k = 0; k < 8; k++) tone(bass, { at: i * bar + k * beat / 2, dur: beat * 0.4, freq: `${r}${k % 2 ? 3 : 2}`, type: 'square', vol: 0.3, release: 0.02, wrap: true });
  });
  mixInto(out, lowpass(bass, 900));
  // drums
  for (let i = 0; i < prog.length * 4; i++) {
    const at = i * beat;
    if (i % 2 === 0) tone(out, { at, dur: 0.07, freq: 150, freqEnd: 45, type: 'sine', vol: 0.7, release: 0.06, wrap: true });
    else {
      const s = buffer(0.15);
      tone(s, { dur: 0.05, freq: 4000, type: 'noise', vol: 0.35, release: 0.07, seed: i });
      mixInto(out, lowpass(s, 4500), at, 1, true);
    }
    const h = buffer(0.05);
    tone(h, { dur: 0.01, freq: 9000, type: 'noise', vol: 0.12, release: 0.02, seed: 100 + i });
    mixInto(out, h, at + beat / 2, 1, true);
  }
  const lead = buffer(out.length / SR);
  melody(lead, [
    [['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 0.5], ['G5', 1], ['E5', 1]],
    [['F5', 0.5], ['A5', 0.5], ['C6', 1], ['A5', 1], ['F5', 1]],
    [['G5', 0.5], ['B5', 0.5], ['D6', 1], ['B5', 0.5], ['G5', 0.5], ['D5', 1]],
    [['E5', 1], ['C5', 1], ['G4', 1], [null, 1]],
    [['A4', 0.5], ['C5', 0.5], ['E5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1]],
    [['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['A4', 1], ['C5', 1]],
    [['D5', 1], ['G5', 1], ['B5', 1], ['D6', 1]],
    [['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['D5', 2]],
  ], { at0: 0, beat, type: 'square', duty: 0.125, vol: 0.22, release: 0.04, legato: 0.8 });
  lowpass(lead, 4000);
  echo(lead, beat * 0.5, 0.2, true);
  mixInto(out, lead);
  return finishLoop(out, 0.75);
}

export const MUSIC = { home: homeMusic, games: gamesMusic };

