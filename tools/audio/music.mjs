// Music loops, written as chords and melodies and played by synth.mjs.
// Melody bars are lists of [note, beats]; null is a rest.
import { SR, buffer, tone, pluck, mixInto, lowpass, echo, finishLoop } from './synth.mjs';

const CHORDS = {
  C: ['C', 'E', 'G'], D: ['D', 'F#', 'A'], Dm: ['D', 'F', 'A'], Em: ['E', 'G', 'B'], F: ['F', 'A', 'C'], G: ['G', 'B', 'D'], Am: ['A', 'C', 'E'],
};

function melody(out, bars, { at0 = 0, beat, type, duty, vol, release = 0.05, legato = 0.9, attack = 0.01 }) {
  let t = at0;
  for (const bar of bars) {
    for (const [note, beats] of bar) {
      if (note) tone(out, { at: t, dur: beats * beat * legato, freq: note, type, duty, vol, release, attack, wrap: true, vibrato: beats >= 2 ? { rate: 5, depth: 0.15 } : null });
      t += beats * beat;
    }
  }
}

/** The same, plucked like a music box (each note with a quiet octave above). */
function musicBox(out, bars, { beat, vol, ring = 2.4 }) {
  let t = 0;
  for (const bar of bars) {
    for (const [note, beats] of bar) {
      if (note) {
        pluck(out, { at: t, freq: note, dur: beat * ring, type: 'sine', vol, wrap: true });
        pluck(out, { at: t, freq: note.replace(/\d/, (d) => Number(d) + 1), dur: beat, type: 'sine', vol: vol * 0.22, wrap: true });
      }
      t += beats * beat;
    }
  }
}

const layer = (out) => buffer(out.length / SR);

/** Title: a slow music-box waltz. */
function titleMusic() {
  const beat = 60 / 96, bar = beat * 3;
  const prog = ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'Am', 'Em', 'F', 'C', 'Dm', 'G', 'C', 'C'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    tone(out, { at: i * bar, dur: bar * 0.85, freq: `${r}2`, type: 'triangle', vol: 0.36, attack: 0.03, release: 0.2, wrap: true });
    for (const k of [1, 2]) for (const n of [t, f]) pluck(out, { at: i * bar + k * beat, freq: `${n}4`, dur: beat * 1.1, type: 'sine', vol: 0.13, wrap: true });
  });
  const lead = layer(out);
  musicBox(lead, [
    [['G5', 1], ['E5', 1], ['G5', 1]], [['A5', 2], ['E5', 1]], [['F5', 1], ['A5', 1], ['C6', 1]], [['B5', 2], ['G5', 1]],
    [['C6', 1], ['G5', 1], ['E5', 1]], [['G5', 2], ['B4', 1]], [['A4', 1], ['C5', 1], ['F5', 1]], [['D5', 3]],
    [['E5', 1], ['A5', 1], ['C6', 1]], [['B5', 2], ['G5', 1]], [['A5', 1], ['F5', 1], ['A5', 1]], [['G5', 2], ['E5', 1]],
    [['F5', 1], ['D5', 1], ['F5', 1]], [['B4', 1], ['D5', 1], ['G5', 1]], [['E5', 2], ['D5', 1]], [['C5', 3]],
  ], { beat, vol: 0.42 });
  echo(lead, beat * 1.5, 0.25, true);
  mixInto(out, lead);
  return finishLoop(out, 0.7);
}

/** At home by day: 16 bars, 88 bpm, soft lead over a gentle arpeggio. */
function homeMusic() {
  const beat = 60 / 88, bar = beat * 4;
  const prog = ['C', 'Am', 'F', 'G', 'C', 'Am', 'Dm', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'G'];
  const out = buffer(bar * prog.length);
  // bass: root (half) + fifth (half)
  prog.forEach((c, i) => {
    const [r, , f] = CHORDS[c];
    tone(out, { at: i * bar, dur: beat * 1.8, freq: `${r}2`, type: 'triangle', vol: 0.45, release: 0.15, wrap: true });
    tone(out, { at: i * bar + beat * 2, dur: beat * 1.8, freq: `${f}2`, type: 'triangle', vol: 0.35, release: 0.15, wrap: true });
  });
  // arpeggio in eighths
  const arp = layer(out);
  prog.forEach((c, i) => {
    const [a, b, d] = CHORDS[c];
    const notes = [`${a}4`, `${b}4`, `${d}4`, `${b}4`, `${a}5`, `${d}4`, `${b}4`, `${d}4`];
    notes.forEach((n, k) => pluck(arp, { at: i * bar + k * beat / 2, freq: n, dur: beat * 0.9, type: 'sine', vol: 0.16, wrap: true }));
  });
  mixInto(out, arp);
  const lead = layer(out);
  melody(lead, [
    [['E5', 1], ['G5', 1], ['A5', 1], ['G5', 1]],
    [['E5', 2], ['C5', 1], ['D5', 1]],
    [['C5', 1], ['A4', 1], ['C5', 1], ['D5', 1]],
    [['D5', 3], [null, 1]],
    [['E5', 1], ['G5', 1], ['C6', 1], ['B5', 1]],
    [['A5', 2], ['G5', 1], ['E5', 1]],
    [['F5', 1], ['E5', 1], ['D5', 1], ['C5', 1]],
    [['D5', 2], ['B4', 1], [null, 1]],
  ], { beat, type: 'square', duty: 0.25, vol: 0.2, release: 0.12 });
  lowpass(lead, 2600);
  // second half: a warmer answer
  melody(lead, [
    [['A5', 2], ['C6', 1], ['A5', 1]],
    [['G5', 2], ['D5', 1], ['G5', 1]],
    [['G5', 1], ['B5', 1], ['G5', 1], ['E5', 1]],
    [['C6', 2], ['A5', 2]],
    [['A5', 1], ['G5', 1], ['F5', 1], ['A5', 1]],
    [['G5', 2], ['D5', 1], ['G5', 1]],
    [['E5', 1], ['D5', 1], ['C5', 1], ['E5', 1]],
    [['D5', 3], [null, 1]],
  ], { at0: bar * 8, beat, type: 'triangle', vol: 0.3, release: 0.14 });
  echo(lead, beat * 0.75, 0.28, true);
  mixInto(out, lead);
  return finishLoop(out, 0.7);
}

/** At night: a lullaby, 60 bpm. */
function nightMusic() {
  const beat = 1, bar = 4;
  const prog = ['C', 'Em', 'F', 'C', 'Am', 'Em', 'Dm', 'G'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const notes = CHORDS[c];
    tone(out, { at: i * bar, dur: bar * 0.8, freq: `${notes[0]}2`, type: 'sine', vol: 0.4, attack: 0.5, release: 1, wrap: true });
    notes.forEach((n, k) => tone(out, { at: i * bar + k * 0.04, dur: bar * 0.75, freq: `${n}3`, type: 'sine', vol: 0.14, attack: 0.8, release: 1.1, wrap: true }));
    [0, 1, 2, 1].forEach((k, b) => pluck(out, { at: i * bar + b, freq: `${notes[k]}4`, dur: 1.6, type: 'sine', vol: 0.1, wrap: true }));
  });
  const lead = layer(out);
  musicBox(lead, [
    [['E5', 2], ['G5', 2]], [['B4', 3], ['D5', 1]], [['C5', 2], ['A4', 2]], [['G4', 4]],
    [['C5', 2], ['E5', 2]], [['D5', 1], ['B4', 3]], [['A4', 2], ['F5', 1], ['E5', 1]], [['D5', 4]],
  ], { beat, vol: 0.34, ring: 3 });
  echo(lead, 0.75, 0.35, true);
  mixInto(out, lead);
  return finishLoop(out, 0.6);
}

/** In the garden: a whistled walk in the sun, 108 bpm. */
function gardenMusic() {
  const beat = 60 / 108, bar = beat * 4;
  const prog = ['G', 'C', 'G', 'D', 'Em', 'C', 'D', 'G', 'Em', 'C', 'G', 'D', 'Em', 'C', 'D', 'G'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    [r, f, r, f].forEach((n, k) => pluck(out, { at: i * bar + k * beat, freq: `${n}${k % 2 ? 2 : 3}`, dur: beat * 1.1, type: 'triangle', vol: 0.42, wrap: true }));
    for (let k = 0; k < 4; k++) {
      for (const n of [t, f]) pluck(out, { at: i * bar + (k + 0.5) * beat, freq: `${n}4`, dur: beat * 0.5, type: 'triangle', vol: 0.13, wrap: true });
      const s = buffer(0.07);
      tone(s, { dur: 0.015, freq: 8000, type: 'noise', vol: 0.1, release: 0.03, seed: i * 4 + k });
      mixInto(out, s, i * bar + (k + 0.5) * beat, 1, true);
    }
  });
  const lead = layer(out);
  melody(lead, [
    [['G5', 0.5], ['A5', 0.5], ['B5', 1], ['D6', 1], ['B5', 1]],
    [['C6', 1], ['B5', 0.5], ['A5', 0.5], ['G5', 2]],
    [['B5', 0.5], ['A5', 0.5], ['G5', 1], ['D5', 1], ['G5', 1]],
    [['A5', 3], [null, 1]],
    [['G5', 0.5], ['F#5', 0.5], ['E5', 1], ['G5', 1], ['B5', 1]],
    [['E6', 1], ['D6', 0.5], ['C6', 0.5], ['A5', 2]],
    [['F#5', 1], ['A5', 1], ['C6', 0.5], ['B5', 0.5], ['A5', 1]],
    [['G5', 3], [null, 1]],
    [['B5', 1.5], ['A5', 0.5], ['G5', 1], ['E5', 1]],
    [['C6', 1.5], ['B5', 0.5], ['A5', 1], ['G5', 1]],
    [['D6', 1], ['B5', 1], ['G5', 1], ['B5', 1]],
    [['A5', 2], ['F#5', 1], ['D5', 1]],
    [['E5', 0.5], ['F#5', 0.5], ['G5', 1], ['B5', 1], ['E6', 1]],
    [['D6', 1], ['C6', 1], ['E5', 1], ['G5', 1]],
    [['A5', 1], ['C6', 1], ['A5', 1], ['F#5', 1]],
    [['G5', 2], [null, 2]],
  ], { beat, type: 'sine', vol: 0.34, release: 0.08, attack: 0.03 });
  echo(lead, beat * 0.5, 0.18, true);
  mixInto(out, lead);
  return finishLoop(out, 0.7);
}

/** Upbeat mini-game loop: 8 bars, 132 bpm, bass, drums and a bright lead. */
function gamesMusic() {
  const beat = 60 / 132, bar = beat * 4;
  const prog = ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'G'];
  const out = buffer(bar * prog.length);
  const bass = layer(out);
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
  const lead = layer(out);
  melody(lead, [
    [['C5', 0.5], ['E5', 0.5], ['G5', 0.5], ['C6', 0.5], ['G5', 1], ['E5', 1]],
    [['F5', 0.5], ['A5', 0.5], ['C6', 1], ['A5', 1], ['F5', 1]],
    [['G5', 0.5], ['B5', 0.5], ['D6', 1], ['B5', 0.5], ['G5', 0.5], ['D5', 1]],
    [['E5', 1], ['C5', 1], ['G4', 1], [null, 1]],
    [['A4', 0.5], ['C5', 0.5], ['E5', 0.5], ['A5', 0.5], ['G5', 1], ['E5', 1]],
    [['F5', 0.5], ['E5', 0.5], ['D5', 0.5], ['C5', 0.5], ['A4', 1], ['C5', 1]],
    [['D5', 1], ['G5', 1], ['B5', 1], ['D6', 1]],
    [['B5', 0.5], ['A5', 0.5], ['G5', 0.5], ['F5', 0.5], ['D5', 2]],
  ], { beat, type: 'square', duty: 0.125, vol: 0.22, release: 0.04, legato: 0.8 });
  lowpass(lead, 4000);
  echo(lead, beat * 0.5, 0.2, true);
  mixInto(out, lead);
  return finishLoop(out, 0.75);
}

// ------------------------------------------------------------------ record player songs (1.9.0, ADR-50)
/** Kick on the beat, a soft noise snare on 2 and 4, hats in between. */
function drums(out, beats, beat, { swing = 0, vol = 1 } = {}) {
  for (let i = 0; i < beats; i++) {
    const at = i * beat;
    if (i % 2 === 0) tone(out, { at, dur: 0.07, freq: 140, freqEnd: 45, type: 'sine', vol: 0.6 * vol, release: 0.06, wrap: true });
    else {
      const s = buffer(0.15);
      tone(s, { dur: 0.05, freq: 3500, type: 'noise', vol: 0.28 * vol, release: 0.08, seed: i });
      mixInto(out, lowpass(s, 4200), at, 1, true);
    }
    const h = buffer(0.05);
    tone(h, { dur: 0.01, freq: 9000, type: 'noise', vol: 0.1 * vol, release: 0.02, seed: 200 + i });
    mixInto(out, h, at + beat * (0.5 + swing), 1, true);
  }
}

/** Bouncy Beat: 116 bpm, a walking square bass and a cheeky lead. */
function bouncySong() {
  const beat = 60 / 116, bar = beat * 4;
  const prog = ['C', 'C', 'F', 'G', 'Am', 'F', 'G', 'C'];
  const out = buffer(bar * prog.length);
  const bass = layer(out);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    [r, r, t, f].forEach((n, k) => tone(bass, { at: i * bar + k * beat, dur: beat * 0.55, freq: `${n}2`, type: 'square', duty: 0.25, vol: 0.28, release: 0.03, wrap: true }));
  });
  mixInto(out, lowpass(bass, 800));
  drums(out, prog.length * 4, beat);
  const lead = layer(out);
  melody(lead, [
    [['E5', 0.5], ['G5', 0.5], [null, 0.5], ['G5', 0.5], ['A5', 1], ['G5', 1]], [['E5', 0.5], ['D5', 0.5], ['C5', 1], [null, 2]],
    [['F5', 0.5], ['A5', 0.5], [null, 0.5], ['A5', 0.5], ['C6', 1], ['A5', 1]], [['G5', 0.5], ['F5', 0.5], ['D5', 1], ['B4', 2]],
    [['C5', 0.5], ['E5', 0.5], ['A5', 1], ['G5', 0.5], ['E5', 0.5], ['C5', 1]], [['F5', 1], ['E5', 0.5], ['D5', 0.5], ['C5', 2]],
    [['D5', 0.5], ['G5', 0.5], ['B5', 1], ['A5', 0.5], ['G5', 0.5], ['F5', 1]], [['E5', 1], ['G5', 1], ['C6', 2]],
  ], { beat, type: 'square', duty: 0.125, vol: 0.2, legato: 0.75 });
  echo(lead, beat * 0.75, 0.18, true);
  mixInto(out, lead);
  return finishLoop(out, 0.75);
}

/** Sunny Swing: 104 bpm with a swung beat and plucked chords. */
function swingSong() {
  const beat = 60 / 104, bar = beat * 4;
  const prog = ['F', 'Dm', 'G', 'C', 'F', 'Dm', 'G', 'C'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    for (let k = 0; k < 4; k++) tone(out, { at: i * bar + k * beat, dur: beat * 0.6, freq: `${k % 2 ? t : r}2`, type: 'triangle', vol: 0.34, release: 0.05, wrap: true });
    for (const k of [1, 3]) for (const n of [t, f]) pluck(out, { at: i * bar + k * beat, freq: `${n}4`, dur: beat * 0.6, type: 'triangle', vol: 0.1, wrap: true });
  });
  drums(out, prog.length * 4, beat, { swing: 0.17, vol: 0.8 });
  const lead = layer(out);
  melody(lead, [
    [['A4', 0.67], ['C5', 0.33], ['F5', 1], ['E5', 0.67], ['F5', 0.33], ['A5', 1]], [['F5', 2], ['D5', 2]],
    [['B4', 0.67], ['D5', 0.33], ['G5', 1], ['F5', 0.67], ['G5', 0.33], ['B5', 1]], [['C6', 2], ['G5', 2]],
    [['A5', 0.67], ['G5', 0.33], ['F5', 1], ['C5', 0.67], ['F5', 0.33], ['A5', 1]], [['D6', 2], ['A5', 2]],
    [['G5', 0.67], ['F5', 0.33], ['E5', 1], ['D5', 0.67], ['E5', 0.33], ['G5', 1]], [['C5', 3], [null, 1]],
  ], { beat, type: 'triangle', vol: 0.32, legato: 0.85 });
  echo(lead, beat * 0.67, 0.2, true);
  mixInto(out, lead);
  return finishLoop(out, 0.75);
}

/** Rainy Day Chill: 72 bpm, soft keys and a slow melody. */
function chillSong() {
  const beat = 60 / 72, bar = beat * 4;
  const prog = ['Am', 'F', 'C', 'G', 'Am', 'F', 'Dm', 'Em'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    tone(out, { at: i * bar, dur: bar * 0.95, freq: `${r}2`, type: 'sine', vol: 0.4, attack: 0.1, release: 0.4, wrap: true });
    for (let k = 0; k < 4; k++) pluck(out, { at: i * bar + k * beat, freq: `${[r, t, f, t][k]}4`, dur: beat * 1.6, type: 'sine', vol: 0.12, wrap: true });
  });
  const lead = layer(out);
  melody(lead, [
    [['E5', 2], ['C5', 1], ['A4', 1]], [['C5', 3], [null, 1]], [['G5', 2], ['E5', 1], ['C5', 1]], [['D5', 3], [null, 1]],
    [['E5', 1], ['A5', 2], ['G5', 1]], [['F5', 2], ['C5', 2]], [['D5', 1], ['F5', 1], ['A5', 1], ['G5', 1]], [['E5', 4]],
  ], { beat, type: 'sine', vol: 0.3, attack: 0.04, release: 0.2, legato: 0.95 });
  echo(lead, beat, 0.3, true);
  mixInto(out, lowpass(lead, 3000));
  return finishLoop(out, 0.7);
}

/** Lullaby: a slow music box in three-four (the record player and the baby mobile). */
function lullabySong() {
  const beat = 60 / 76, bar = beat * 3;
  const prog = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C'];
  const out = buffer(bar * prog.length);
  prog.forEach((c, i) => {
    const [r, t, f] = CHORDS[c];
    tone(out, { at: i * bar, dur: bar * 0.9, freq: `${r}3`, type: 'sine', vol: 0.26, attack: 0.08, release: 0.3, wrap: true });
    for (const k of [1, 2]) pluck(out, { at: i * bar + k * beat, freq: `${k === 1 ? t : f}4`, dur: beat * 1.4, type: 'sine', vol: 0.08, wrap: true });
  });
  const lead = layer(out);
  musicBox(lead, [
    [['E5', 2], ['G5', 1]], [['D5', 2], ['B4', 1]], [['C5', 1], ['E5', 1], ['A5', 1]], [['F5', 3]],
    [['E5', 1], ['G5', 1], ['C6', 1]], [['B5', 2], ['D5', 1]], [['A4', 1], ['C5', 1], ['F5', 1]], [['E5', 3]],
  ], { beat, vol: 0.36, ring: 3 });
  echo(lead, beat * 1.5, 0.3, true);
  mixInto(out, lead);
  return finishLoop(out, 0.65);
}

export const MUSIC = {
  title: titleMusic, home: homeMusic, night: nightMusic, garden: gardenMusic, games: gamesMusic,
  song_bouncy: bouncySong, song_swing: swingSong, song_chill: chillSong, lullaby: lullabySong,
};
