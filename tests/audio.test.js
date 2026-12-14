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
import { ANIM_STATES } from '../src/systems/AnimationStateMachine.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import rooms from '../src/data/rooms.json' with { type: 'json' };
import surfaces from '../src/data/surfaces.json' with { type: 'json' };
import { soundscapeFor, stepSound, voiceRate } from '../src/systems/soundscape.js';
import { SFX } from '../tools/audio/sounds.mjs';
import { MUSIC } from '../tools/audio/music.mjs';
import { AMBIENCE } from '../tools/audio/ambience.mjs';
import { flac } from '../tools/audio/flac.mjs';
import { SR } from '../tools/audio/synth.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileOf = (url) => path.join(ROOT, 'public', url);

test('every sound in sounds.json has a generator and a file', () => {
  assert.deepEqual(Object.keys(sounds.sfx).sort(), Object.keys(SFX).sort(), 'sounds.json and tools/audio/sounds.mjs list the same effects');
  assert.deepEqual(Object.keys(sounds.music).sort(), Object.keys(MUSIC).sort());
  assert.deepEqual(Object.keys(sounds.ambience).sort(), Object.keys(AMBIENCE).sort());
  for (const s of [...Object.values(sounds.sfx), ...Object.values(sounds.music), ...Object.values(sounds.ambience)]) {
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

/** A tiny FLAC reader for the encoder's own output (mono, constant/fixed/LPC/verbatim, Rice). */
function unflac(buf) {
  let pos = 0; // in bits
  const bits = (n) => { let v = 0; while (n--) { v = v * 2 + ((buf[pos >> 3] >> (7 - (pos & 7))) & 1); pos++; } return v; };
  const signed = (n) => { const v = bits(n); return v >= 2 ** (n - 1) ? v - 2 ** n : v; };
  const unary = () => { let n = 0; while (!bits(1)) n++; return n; };
  assert.equal(buf.toString('ascii', 0, 4), 'fLaC');
  pos = 18 * 8;
  const rate = bits(20); bits(8);
  const total = bits(36);
  pos = 42 * 8;
  const out = [];
  while (out.length < total) {
    assert.equal(bits(16), 0xfff8, 'frame sync');
    const size = bits(4); bits(12);
    const first = bits(8);
    if (first >= 0xe0) bits(16); else if (first >= 0xc0) bits(8);
    const n = size === 12 ? 4096 : bits(16) + 1;
    bits(8); bits(1);
    const type = bits(6);
    const wasted = bits(1) ? unary() + 1 : 0;
    const bps = 16 - wasted;
    const x = [];
    if (type === 0) x.push(...Array(n).fill(signed(bps)).map((v) => v));
    else if (type === 1) for (let i = 0; i < n; i++) x.push(signed(bps));
    else {
      const order = type >= 32 ? type - 31 : type - 8;
      for (let i = 0; i < order; i++) x.push(signed(bps));
      let coefs = [[], [1], [2, -1], [3, -3, 1], [4, -6, 4, -1]][order], shift = 0;
      if (type >= 32) { const p = bits(4) + 1; shift = signed(5); coefs = Array.from({ length: order }, () => signed(p)); }
      assert.equal(bits(2), 0);
      const po = bits(4), len = n >> po;
      for (let p = 0; p < 1 << po; p++) {
        const k = bits(4);
        for (let i = p ? 0 : order; i < len; i++) {
          const z = unary() * 2 ** k + bits(k);
          const e = z % 2 ? -(z + 1) / 2 : z / 2;
          x.push(e + Math.floor(coefs.reduce((a, c, j) => a + c * x[x.length - 1 - j], 0) / 2 ** shift));
        }
      }
    }
    pos = Math.ceil(pos / 8) * 8 + 16;
    for (const v of x) out.push(v * 2 ** wasted);
  }
  return { rate, samples: out };
}

test('sounds survive the FLAC encoder exactly; effects are short, loops are seamless', () => {
  const back = (samples, depth) => {
    const res = unflac(flac(samples, SR, depth));
    assert.equal(res.rate, SR);
    assert.equal(res.samples.length, samples.length);
    const peak = 2 ** (depth - 1) - 1;
    for (let i = 0; i < samples.length; i++) if (res.samples[i] !== Math.round(samples[i] * peak) * 2 ** (16 - depth)) assert.fail(`sample ${i} changed`);
  };
  for (const [key, build] of Object.entries(SFX)) {
    const s = build();
    assert.ok(s.every(Number.isFinite), `${key} has NaN samples`);
    assert.ok(Math.max(...s.map(Math.abs)) > 0.3, `${key} is silent`);
    assert.ok(s.length / SR < 2, `${key} is too long for an effect`);
    back(s, 14);
  }
  back(new Float32Array(5000), 16);
  for (const [key, build] of [...Object.entries(MUSIC), ...Object.entries(AMBIENCE)]) {
    const m = build();
    assert.ok(m.every(Number.isFinite), `${key} has NaN samples`);
    assert.ok(Math.abs(m[0] - m[m.length - 1]) < 0.05, `${key} clicks at the loop point`);
  }
});

test('every room has music and a background sound at every hour; floors and voices are known', () => {
  for (const [id, room] of Object.entries(rooms.rooms ?? rooms)) {
    if (!room.surfaces) continue;
    for (const phase of ['morning', 'day', 'evening', 'night']) {
      const s = soundscapeFor(room, phase);
      assert.ok(sounds.music[s.music], `${id} ${phase} music`);
      assert.ok(sounds.ambience[s.ambience], `${id} ${phase} ambience`);
    }
  }
  assert.equal(soundscapeFor(undefined, 'day', { music: 'home' }).music, 'home');
  for (const [id, floor] of Object.entries(surfaces.floor)) assert.ok(sounds.sfx[stepSound({ floor })], `${id}: no footstep sound`);
  for (const c of Object.values(creatures)) {
    assert.ok(sounds.sfx[c.voice], `${c.id} has no voice`);
    if (c.step) assert.ok(sounds.sfx[c.step]);
  }
  assert.equal(stepSound({ onRug: true, floor: { step: 'wood' } }), 'step_soft');
  assert.ok(voiceRate('baby') > voiceRate('elder'));
});

test('room habits use real furniture, poses, sounds and particles', () => {
  const clips = new Set(Object.keys(animationSets.standard_32));
  const categories = new Set(Object.values(furniture).map((f) => f.category));
  for (const [id, room] of Object.entries(rooms.rooms ?? rooms)) {
    if (!room.surfaces) continue;
    assert.ok(room.quirks?.length >= 3, `${id} has habits of its own`);
    for (const q of room.quirks) {
      assert.ok(clips.has(q.anim), `${id}: ${q.anim}`);
      assert.ok(ANIM_STATES[q.anim]);
      if (q.at) assert.ok(furniture[q.at] || categories.has(q.at), `${id}: ${q.at}`);
      if (q.sound) assert.ok(sounds.sfx[q.sound], q.sound);
      if (q.fx) assert.ok(assets.frameNames.fx.includes(q.fx), q.fx);
      if (q.emote) assert.ok(assets.frameNames.emotes.includes(q.emote), q.emote);
      if (q.need) assert.ok(needs.needs[q.need], q.need);
    }
  }
  for (const [id, p] of Object.entries(personalities)) for (const a of Object.keys(p.idleHabits)) assert.ok(clips.has(a), `${id}: ${a}`);
  for (const [id, f] of Object.entries(furniture)) for (const a of f.ambientFx ?? []) assert.ok(assets.frameNames.fx.includes(a.fx), `${id}: ${a.fx}`);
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
