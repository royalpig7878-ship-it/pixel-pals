#!/usr/bin/env node
// Generates every sound into public/assets/audio/ (mono FLAC, 22050 Hz): effects, music and the
// quiet room loops. Run with: npm run sounds
//
// Recorded sounds can replace these files one-for-one (any format the browser plays; update the
// url in src/data/sounds.json if the extension changes).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SFX } from './audio/sounds.mjs';
import { MUSIC } from './audio/music.mjs';
import { AMBIENCE } from './audio/ambience.mjs';
import { SR } from './audio/synth.mjs';
import { flac } from './audio/flac.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets', 'audio');

// bits kept per sample: music and background loops can do with less
const GROUPS = [['sfx', SFX, 14], ['music', MUSIC, 12], ['ambience', AMBIENCE, 10]];
for (const [dir, builders, depth] of GROUPS) {
  const folder = path.join(OUT, dir);
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  let bytes = 0;
  for (const [key, build] of Object.entries(builders)) {
    const samples = build();
    const data = flac(samples, SR, depth);
    fs.writeFileSync(path.join(folder, `${key}.flac`), data);
    bytes += data.length;
    if (dir !== 'sfx') console.log(`${dir}/${key}.flac  ${(samples.length / SR).toFixed(1)} s  ${(data.length / 1024).toFixed(0)} KB (${Math.round((data.length / (samples.length * 2)) * 100)}% of WAV)`);
  }
  console.log(`${dir}: ${Object.keys(builders).length} files, ${(bytes / 1024).toFixed(0)} KB`);
}
