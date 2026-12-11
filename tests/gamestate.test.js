import { test } from 'node:test';
import assert from 'node:assert/strict';
import needs from '../src/data/needs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import rooms from '../src/data/rooms.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import preferences from '../src/data/preferences.json' with { type: 'json' };
import fs from 'node:fs';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { resolveCreatures, spriteName } from '../src/data/resolve.js';
import { spriteFor } from '../src/systems/EvolutionSystem.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}

const resolved = resolveCreatures(creatures, animationSets, evolution);
const make = (storage = new FakeStorage(), version = 4) =>
  new GameStateStore().init({
    saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }),
    content: { needs, creatures: resolved, personalities, eggs, evolution, preferences },
  });
const EGG_ROOM = { roomId: 'bedroom' };

test('new game creates one persistent pet and saves it', () => {
  const storage = new FakeStorage();
  const gs = make(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: 1000 });
  assert.equal(gs.pet.name, 'Pip');
  assert.ok(creatures.mochi_kit.personalityPool.includes(gs.pet.personality.primary));
  assert.equal(gs.data.memories[0].type, 'adopted');

  const again = make(storage);
  const res = again.load(1000);
  assert.equal(res.ok, true);
  assert.equal(again.pet.uid, gs.pet.uid);
});

test('loading after time away applies offline progression', () => {
  const storage = new FakeStorage();
  const gs = make(storage);
  const t0 = Date.UTC(2026, 0, 1);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: t0 });
  const hungerBefore = gs.pet.needs.hunger;
  const later = make(storage);
  const res = later.load(t0 + 6 * 3600 * 1000);
  assert.ok(res.offline.awaySeconds >= 6 * 3600 - 1);
  assert.ok(later.pet.needs.hunger < hungerBefore);
});

test('update() ticks with wall-clock time', () => {
  const gs = make();
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [0, 0], now: 0 });
  const before = gs.pet.needs.hunger;
  gs.update(60_000);
  assert.ok(gs.pet.needs.hunger < before);
  assert.equal(gs.data.meta.lastTick, 60_000);
});

test('every room references furniture that exists, and every creature anim fits its sheet', () => {
  for (const room of Object.values(rooms)) for (const f of room.furniture) assert.ok(furniture[f.id], `missing furniture ${f.id}`);
  for (const c of Object.values(resolved)) {
    for (const stage of c.growthStages) {
      for (const form of [null, ...c.evolution.forms]) {
        const sprite = spriteFor(c, { stage: stage.stage, evolution: { form } });
        const name = spriteName(stage.stage, form ?? c.evolution.forms[0]);
        assert.equal(sprite, c.sprites[name] ?? c.sprites[stage.stage], `${c.id}: no sprite for ${stage.stage}/${form}`);
        assert.ok(sprite, `${c.id}: missing sprite ${name}`);
        assert.equal(sprite.frameWidth, evolution.stages[stage.stage].frame);
      }
    }
    for (const s of Object.values(c.sprites)) assert.ok(fs.existsSync(`public/${s.url}`), `missing sheet ${s.url} (run npm run assets)`);
    for (const [name, a] of Object.entries(c.animations)) {
      const cols = Object.values(c.sprites)[0].columns;
      assert.ok(a.frames <= cols, `${name} has more frames than columns`);
      for (const i of a.sequence ?? []) assert.ok(i < a.frames, `${name} sequence out of range`);
    }
    for (const p of c.personalityPool) assert.ok(personalities[p], `missing personality ${p}`);
  }
});

test('every egg pool references real creatures, and every creature can hatch from some egg', () => {
  const hatchable = new Set();
  for (const [id, egg] of Object.entries(eggs.eggs)) {
    assert.ok(eggs.rarities[egg.rarity], `${id}: unknown rarity`);
    assert.ok(fs.existsSync(`public/${egg.sprite.url}`), `${id}: missing sprite`);
    for (const e of egg.pool) { assert.ok(creatures[e.creature], `${id}: unknown creature ${e.creature}`); hatchable.add(e.creature); }
  }
  for (const id of Object.keys(creatures)) assert.ok(hatchable.has(id), `${id} cannot hatch from any egg`);
  for (const c of Object.values(creatures)) assert.ok(eggs.rarities[c.rarity], `${c.id}: unknown rarity`);
});

test('egg lifecycle: choose, incubate (offline), warm, hatch into one pet', () => {
  const storage = new FakeStorage();
  const gs = make(storage);
  const t0 = 1_000_000;
  gs.newEgg({ eggType: 'meadow_egg', now: t0, random: () => 0, ...EGG_ROOM });
  assert.equal(gs.pet, null);
  assert.equal(gs.egg.creatureId, 'mochi_kit'); // random 0 -> first pool entry
  assert.equal(gs.eggStatus(t0).ready, false);
  assert.throws(() => gs.hatch({ name: 'Pip', spawn: [0, 0], now: t0 }), /not ready/);

  // warming shortens incubation, capped by maxWarmSeconds
  const def = eggs.eggs.meadow_egg;
  let gained = 0;
  for (let i = 0; i < 100; i++) gained += gs.warmEgg(t0);
  assert.equal(gained, def.maxWarmSeconds);
  assert.equal(gs.egg.pats, 100);

  // reload while away: the stored creature is kept and the egg is ready
  const later = t0 + def.hatchMinutes * 60_000;
  const again = make(storage);
  gs.save(t0);
  assert.equal(again.load(later).ok, true);
  assert.equal(again.egg.creatureId, 'mochi_kit');
  assert.equal(again.eggStatus(later).ready, true);

  assert.throws(() => again.hatch({ name: '   ', spawn: [0, 0], now: later }), /name/);
  const pet = again.hatch({ name: '  Pip!!  ', spawn: [250, 222], now: later + 5000 });
  assert.equal(pet.name, 'Pip');
  assert.equal(pet.creatureId, 'mochi_kit');
  assert.equal(pet.bornAt, later + 5000);
  assert.equal(pet.origin.egg, 'meadow_egg');
  assert.equal(again.egg, null);
  assert.deepEqual(again.data.memories.map((m) => m.type), ['egg_chosen', 'hatched']);

  const third = make(storage);
  third.load(later + 6000);
  assert.equal(third.pet.uid, pet.uid);
  assert.equal(third.egg, null);
});

test('update() during the egg phase does not touch needs or crash', () => {
  const gs = make();
  gs.newEgg({ eggType: 'cosmic_egg', now: 0, ...EGG_ROOM });
  gs.update(1000);
  assert.equal(gs.data.meta.lastTick, 1000);
});

test('version 1 saves migrate to version 2', () => {
  const storage = new FakeStorage();
  const v1 = make(storage, 1);
  v1.newGame({ creatureId: 'mochi_kit', name: 'Old', roomId: 'bedroom', spawn: [0, 0], now: 0 });
  delete v1.data.egg; delete v1.data.pet.origin; // exactly what a Phase 1 save looked like
  v1.save(0);
  const v2 = make(storage, 2);
  const res = v2.load(0);
  assert.equal(res.ok, true);
  assert.equal(v2.egg, null);
  assert.equal(v2.pet.name, 'Old');
  assert.equal(v2.pet.origin, null);
});

test('setCurrentRoom moves the view and the one pet together, and persists', () => {
  const storage = new FakeStorage();
  const gs = make(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: 1000 });
  const seen = [];
  gs.events.on('room:changed', (to, from) => seen.push(`${from}->${to}`));
  const uid = gs.pet.uid;
  gs.setCurrentRoom('kitchen');
  gs.setCurrentRoom('kitchen'); // no-op
  assert.deepEqual(seen, ['bedroom->kitchen']);
  assert.equal(gs.data.home.currentRoom, 'kitchen');
  assert.equal(gs.pet.position.room, 'kitchen');
  gs.roomState('kitchen').lampOn = false;
  gs.save(1000);
  const again = make(storage);
  again.load(1000);
  assert.equal(again.pet.uid, uid);
  assert.equal(again.pet.position.room, 'kitchen');
  assert.equal(again.roomState('kitchen').lampOn, false);
  assert.equal(again.roomState('bedroom').lampOn, true);
});
