#!/usr/bin/env node
// Generates every PLACEHOLDER sound into public/assets/audio/ (16-bit mono WAV, 22050 Hz).
// Run with: npm run sounds
//
// Final sounds can replace these files one-for-one (any format the browser plays; update the
// url in src/data/sounds.json if the extension changes).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SFX, MUSIC } from './audio/sounds.mjs';
import { wav, SR } from './audio/synth.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public', 'assets', 'audio');

let bytes = 0;
function save(rel, samples) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const data = wav(samples);
  fs.writeFileSync(file, data);
  bytes += data.length;
  return (samples.length / SR).toFixed(2);
}

for (const [key, build] of Object.entries(SFX)) save(`sfx/${key}.wav`, build());
for (const [key, build] of Object.entries(MUSIC)) console.log(`music/${key}.wav ${save(`music/${key}.wav`, build())}s`);
console.log(`${Object.keys(SFX).length} sound effects, ${Object.keys(MUSIC).length} music loops, ${(bytes / 1024).toFixed(0)} KB`);
