import { test } from 'node:test';
import assert from 'node:assert/strict';
import rawCreatures from '../src/data/creatures.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import needs from '../src/data/needs.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import food from '../src/data/food.json' with { type: 'json' };
import items from '../src/data/items.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import preferences from '../src/data/preferences.json' with { type: 'json' };
import shop from '../src/data/shop.json' with { type: 'json' };
import progression from '../src/data/progression.json' with { type: 'json' };
import minigames from '../src/data/minigames.json' with { type: 'json' };
import rooms from '../src/data/rooms.json' with { type: 'json' };
import surfaces from '../src/data/surfaces.json' with { type: 'json' };
import garden from '../src/data/garden.json' with { type: 'json' };
import recipes from '../src/data/recipes.json' with { type: 'json' };
import tricks from '../src/data/tricks.json' with { type: 'json' };
import family from '../src/data/family.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { EVENTS, SAVE_VERSION } from '../src/config/constants.js';
import { illness } from '../src/systems/CareSystem.js';
import { simulateOffline } from '../src/systems/NeedsSystem.js';

const Data = { personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden, recipes, tricks, family, creatures: resolveCreatures(rawCreatures, animationSets, evolution) };

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});
const HOUR = 3_600_000, DAY = 24 * HOUR;
const T0 = new Date(2026, 0, 5, 12).getTime();
/** A game with Pip the cat, and then (after hatching) others beside it. */
function home(storage) {
  const gs = make(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  return gs;
}
function hatchAnother(gs, name, { eggType = 'meadow_egg', random = () => 0.5, now = T0 } = {}) {
  gs.player.coins = 1000;
  assert.equal(gs.addEgg({ eggType, now, random }).ok, true);
  gs.debugFinishEgg(now);
  return gs.hatch({ name, spawn: [250, 228], now });
}


/** Pip falls ill at `at`. */
function fallIll(gs, at) {
  gs.pet.needs.health = 30;
  gs.data.meta.lastTick = at;
  gs.update(at + 1000);
  assert.ok(gs.isSick);
}

test('the warnings grow more urgent, and three days of illness without care is fatal', () => {
  const gs = home();
  fallIll(gs, T0);
  const level = (h) => illness(gs.pet, needs, T0 + h * HOUR);
  assert.equal(level(1).level, 'sick');
  assert.equal(level(30).level, 'serious');
  assert.equal(level(50).level, 'critical');
  assert.equal(Math.round(level(50).left), 22);
  assert.equal(level(72.1).level, 'dead');

  const died = [];
  gs.events.on(EVENTS.PET_DIED, (g) => died.push(g));
  gs.pet.needs.health = 30; // still ill after 2 days and 23 hours: nothing yet
  gs.data.meta.lastTick = T0 + 71 * HOUR;
  gs.update(T0 + 71 * HOUR + 1000);
  assert.equal(gs.pet.name, 'Pip');
  gs.data.meta.lastTick = T0 + 72 * HOUR;
  gs.update(T0 + 72 * HOUR + 2000);
  assert.equal(died.length, 1);
  assert.equal(gs.pet, null);
  assert.equal(gs.egg, null);
  assert.equal(gs.graves.length, 1);
  assert.equal(gs.graves[0].name, 'Pip');
  assert.equal(gs.graves[0].diedAt, T0 + 1000 + 72 * HOUR);
  assert.equal(gs.takeDeath().name, 'Pip');
  assert.equal(gs.takeDeath(), null); // told once
  assert.ok(gs.data.memories.some((m) => m.type === 'passed_away'));
  // the home stays: a new egg is free and nothing else is lost
  const coins = gs.coins;
  assert.equal(gs.eggPrice('cosmic_egg'), 0);
  assert.equal(gs.addEgg({ eggType: 'meadow_egg', now: T0 + 73 * HOUR }).ok, true);
  assert.equal(gs.eggOnly, true);
  assert.equal(gs.coins, coins);
  gs.debugFinishEgg(T0 + 73 * HOUR);
  assert.equal(gs.hatch({ name: 'Bean', spawn: [250, 228], now: T0 + 73 * HOUR }).name, 'Bean');
  assert.equal(gs.graves.length, 1);
});

test('medicine, or care good enough to get better, stops the clock', () => {
  const gs = home();
  fallIll(gs, T0);
  gs.addItem('medicine', 1);
  assert.equal(gs.giveMedicine('medicine', T0 + 60 * HOUR).cured, true);
  assert.equal(gs.illness(T0 + 80 * HOUR), null);
  // falling ill again starts again from the beginning
  gs.pet.needs.health = 30;
  gs.data.meta.lastTick = T0 + 90 * HOUR;
  gs.update(T0 + 90 * HOUR + 1000);
  assert.equal(gs.illness(T0 + 100 * HOUR).level, 'sick');
});

test('with another pet in the home, that pet is who the player is with afterwards', () => {
  const gs = home();
  const pip = gs.pet;
  const bean = hatchAnother(gs, 'Bean', { now: T0 });
  gs.switchPet(pip.uid, T0);
  fallIll(gs, T0);
  gs.data.meta.lastTick = T0 + 72 * HOUR;
  gs.update(T0 + 72 * HOUR + 2000);
  assert.equal(gs.pet, bean);
  assert.deepEqual(gs.family, []);
  assert.equal(gs.pets.length, 1);
});

test('time with the game closed counts, from when the pet fell ill while away', () => {
  const storage = new FakeStorage();
  const gs = home(storage);
  gs.pet.needs = { ...gs.pet.needs, hunger: 15, happiness: 15, hygiene: 15, energy: 60, health: 45 };
  gs.save(T0);
  const sim = simulateOffline(gs.pet.needs, 20 * HOUR / 1000, needs, { sick: false });
  assert.ok(sim.sickAt > 0 && sim.sickAt < 20 * 3600, 'falls ill on the way');

  const back = make(storage);
  const res = back.load(T0 + 2 * DAY);
  assert.equal(res.ok, true);
  assert.ok(back.isSick);
  assert.ok(back.illness(T0 + 2 * DAY).hours > 24, 'the illness started while away');

  const late = make(storage);
  const res2 = late.load(T0 + 6 * DAY);
  assert.equal(res2.offline.died.name, 'Pip');
  assert.equal(late.pet, null);
  assert.equal(late.takeDeath().name, 'Pip');
});

test('a pet that is ill when the update arrives gets the full three days from then', () => {
  const storage = new FakeStorage();
  const old = make(storage, 8);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  old.pet.condition.sick = { type: 'sniffles', since: T0 - 10 * DAY };
  old.pet.needs.health = 30;
  delete old.data.home.graves;
  old.save(T0);
  const gs = make(storage);
  const before = Date.now();
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.ok(gs.pet.condition.sick.since >= before);
  assert.deepEqual(gs.graves, []);
});
