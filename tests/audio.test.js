// Sound data integrity, the placeholder synth, and sound settings in GameState.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sounds from '../src/data/sounds.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import needs from '../src/data/needs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import { GameStateStore, MIGRATIONS, DEFAULT_SETTINGS } from '../src/core/GameState.js';
import { resolveCreatures } from '../src/data/resolve.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { SFX, MUSIC } from '../tools/audio/sounds.mjs';
import { wav, SR } from '../tools/audio/synth.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileOf = (url) => path.join(ROOT, 'public', url);

test('every sound in sounds.json has a generator and a file', () => {
  assert.deepEqual(Object.keys(sounds.sfx).sort(), Object.keys(SFX).sort(), 'sounds.json and tools/audio/sounds.mjs list the same effects');
  assert.deepEqual(Object.keys(sounds.music).sort(), Object.keys(MUSIC).sort());
  for (const s of [...Object.values(sounds.sfx), ...Object.values(sounds.music)]) {
    assert.ok(fs.existsSync(fileOf(s.url)), `missing ${s.url} (run npm run sounds)`);
    assert.ok(s.volume > 0 && s.volume <= 1, s.url);
  }
});

test('sounds referenced by code and data exist', () => {
  const known = new Set(Object.keys(sounds.sfx));
  // sfx('key') / ctx.sfx('key') calls in the source
  const used = new Set();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (p.endsWith('.js')) for (const m of fs.readFileSync(p, 'utf8').matchAll(/sfx\(\s*'([a-z_]+)'/g)) used.add(m[1]);
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.ok(used.size > 20, 'found the sfx() calls');
  for (const k of used) assert.ok(known.has(k), `sfx('${k}') has no entry in sounds.json`);
  // AudioSystem's fixed event sounds
  const audio = fs.readFileSync(path.join(ROOT, 'src/systems/AudioSystem.js'), 'utf8');
  for (const m of audio.matchAll(/play\('([a-z_]+)'\)/g)) assert.ok(known.has(m[1]), m[1]);
  // emotes and furniture activities
  for (const [emote, key] of Object.entries(sounds.emotes)) {
    assert.ok(assets.frameNames.emotes.includes(emote), `unknown emote ${emote}`);
    assert.ok(known.has(key), key);
  }
  for (const [id, def] of Object.entries(furniture)) {
    for (const cfg of Object.values(def.actions ?? {})) {
      if (typeof cfg !== 'object') continue;
      for (const k of [cfg.sound, cfg.loopSound].filter(Boolean)) assert.ok(known.has(k), `${id}: unknown sound ${k}`);
    }
  }
});

test('the synth writes valid WAV files; music loops are seamless', () => {
  const click = SFX.click();
  const file = wav(click);
  assert.equal(file.toString('ascii', 0, 4), 'RIFF');
  assert.equal(file.readUInt32LE(24), SR);
  assert.equal(file.length, 44 + click.length * 2);
  for (const [key, build] of Object.entries(SFX)) {
    const s = build();
    assert.ok(s.every(Number.isFinite), `${key} has NaN samples`);
    assert.ok(Math.max(...s.map(Math.abs)) > 0.3, `${key} is silent`);
    assert.ok(s.length / SR < 2, `${key} is too long for an effect`);
  }
  for (const [key, build] of Object.entries(MUSIC)) {
    const m = build();
    assert.ok(Math.abs(m[0] - m[m.length - 1]) < 0.05, `${key} clicks at the loop point`);
  }
});

// ------------------------------------------------------------------ settings
class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const resolved = resolveCreatures(creatures, animationSets, evolution);
const make = (storage) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version: 5, storage, migrations: MIGRATIONS }),
  content: { needs, creatures: resolved, personalities, eggs, food: { foods: {}, categories: {}, pantry: {} }, items: { items: {} }, evolution },
});

test('settings: readable before loading, kept by a new game, saved', () => {
  const storage = new FakeStorage();
  const gs = make(storage);
  assert.deepEqual({ ...gs.settings }, { ...DEFAULT_SETTINGS }, 'defaults with no save');
  gs.setSetting('musicVolume', 0);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: 1 });
  assert.equal(gs.data.settings.musicVolume, 0, 'a new game keeps the volume chosen before it');
  gs.setSetting('sfxVolume', 0.35);
  // a fresh start (title screen) sees the stored settings without loading the save
  const next = make(storage);
  assert.equal(next.isLoaded, false);
  assert.equal(next.settings.sfxVolume, 0.35);
  assert.equal(next.settings.musicVolume, 0);
  next.setSetting('musicVolume', 1); // changed on the title screen
  assert.equal(next.load(2).ok, true);
  assert.equal(next.data.settings.musicVolume, 1, 'title-screen change survives loading');
  assert.equal(next.data.settings.sfxVolume, 0.35);
});
