// Phase 4: food, inventory, care rules, sickness, need requests and the v3 save migration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import needs from '../src/data/needs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import preferences from '../src/data/preferences.json' with { type: 'json' };
import food from '../src/data/food.json' with { type: 'json' };
import items from '../src/data/items.json' with { type: 'json' };
import rooms from '../src/data/rooms.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { resolveCreatures } from '../src/data/resolve.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { tickNeeds } from '../src/systems/NeedsSystem.js';
import {
  itemDef, countOf, addItem, consumeItem, availableFoods, starterInventory, weightedItem,
} from '../src/systems/InventorySystem.js';
import {
  feedResult, activityGain, scaleHappiness, dirtLevel, updateCondition, sicknessType, medicineResult,
  needRequest, markRequested, needRateMultipliers, createCareRecord,
} from '../src/systems/CareSystem.js';

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const content = { food, items };
const resolved = resolveCreatures(creatures, animationSets, evolution);
const make = (storage = new FakeStorage(), version = 5) =>
  new GameStateStore().init({
    saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }),
    content: { needs, creatures: resolved, personalities, eggs, food, items, evolution, preferences },
  });
const newPet = (creatureId = 'mochi_kit', now = Date.UTC(2026, 5, 1, 12)) => {
  const gs = make();
  gs.newGame({ creatureId, name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now });
  return gs;
};
const NOON = Date.UTC(2026, 5, 1, 12);

// ------------------------------------------------------------------ data
test('every creature favourite food exists, icons are unique and inside the sheet', () => {
  for (const c of Object.values(creatures)) {
    for (const f of c.favoriteFoods ?? []) assert.ok(food.foods[f], `${c.id}: favourite '${f}' missing from food.json`);
  }
  const png = fs.readFileSync(new URL('../public/assets/ui/food.png', import.meta.url));
  const frames = png.readUInt32BE(16) / 16;
  const icons = [...Object.values(food.foods), ...Object.values(items.items)].map((d) => d.icon);
  assert.equal(new Set(icons).size, icons.length, 'duplicate icon index');
  for (const i of icons) assert.ok(i >= 0 && i < frames, `icon ${i} outside food.png (${frames} frames)`);
  for (const [id, f] of Object.entries(food.foods)) {
    assert.ok(food.categories[f.category], `${id}: unknown category`);
    assert.ok(f.effects.hunger > 0, `${id}: food should feed`);
  }
  for (const id of Object.keys(food.starterPantry)) assert.ok(itemDef(content, id), `pantry: unknown '${id}'`);
  for (const id of Object.keys(food.fridgeFinds.pool)) assert.ok(food.foods[id], `fridge: unknown '${id}'`);
});

test('every category from the brief has at least one food', () => {
  const cats = new Set(Object.values(food.foods).map((f) => f.category));
  for (const c of ['meal', 'snack', 'fruit', 'vegetable', 'treat', 'rare']) assert.ok(cats.has(c), c);
});

test('need requests point at real furniture in the right room', () => {
  for (const [need, r] of Object.entries(needs.requests)) {
    if (!r) continue;
    const placement = rooms[r.room].furniture.find((p) => furniture[p.id]?.actions?.[r.action]);
    assert.ok(placement, `${need}: nothing in ${r.room} can do '${r.action}'`);
    assert.ok(rooms[r.room].activities.some((a) => a.id === r.activity), `${need}: no activity '${r.activity}' in ${r.room}`);
    assert.ok(furniture[placement.id], `${need}: unknown furniture ${placement.id}`);
  }
});

// ------------------------------------------------------------------ inventory
test('inventory: counts, staples never run out, consume removes empty entries', () => {
  const inv = {};
  assert.equal(countOf(inv, content, 'kibble'), Infinity);
  assert.equal(consumeItem(inv, content, 'kibble'), true);
  assert.deepEqual(inv, {});
  assert.equal(consumeItem(inv, content, 'carrot'), false);
  assert.equal(addItem(inv, content, 'carrot', 2), 2);
  assert.equal(consumeItem(inv, content, 'carrot'), true);
  assert.equal(consumeItem(inv, content, 'carrot'), true);
  assert.equal('carrot' in inv, false);
  assert.throws(() => addItem(inv, content, 'nope'));
  assert.equal(itemDef(content, 'medicine').kind, 'item');
});

test('availableFoods lists only stocked foods, in category order', () => {
  const list = availableFoods({ berry_tart: 1, carrot: 0, moon_cheese: 2 }, content);
  const ids = list.map((f) => f.id);
  assert.ok(ids.includes('kibble') && ids.includes('apple'), 'staples always listed');
  assert.ok(!ids.includes('carrot'));
  const order = list.map((f) => food.categories[f.category].order);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(list.find((f) => f.id === 'moon_cheese').count, 2);
  assert.ok(!ids.includes('medicine'), 'care items are not food');
});

test('starter pantry is a copy and weightedItem respects weights', () => {
  const a = starterInventory(content);
  a.carrot = 99;
  assert.notEqual(starterInventory(content).carrot, 99);
  assert.equal(weightedItem({ a: 0, b: 1 }, () => 0.99), 'b');
  assert.equal(weightedItem({ a: 1, b: 1 }, () => 0.1), 'a');
  assert.equal(weightedItem({ a: 0 }), null);
});

// ------------------------------------------------------------------ feeding rules
const petWith = (hunger = 50, extra = {}) => ({
  needs: { hunger, happiness: 50, energy: 50, hygiene: 80, health: 90, affection: 20 },
  preferences: { discoveredFoods: [] },
  care: createCareRecord(),
  ...extra,
});
const def = (id) => itemDef(content, id);

test('a full pet refuses a meal but still fits a snack or a treat', () => {
  const pet = petWith(95);
  assert.equal(feedResult(pet, def('meat_patty'), creatures.puddle_pup, needs, food).refused, 'full');
  assert.equal(feedResult(pet, def('crunchy_biscuit'), creatures.puddle_pup, needs, food).refused, false);
  assert.equal(feedResult(pet, def('berry_tart'), creatures.puddle_pup, needs, food).refused, false);
});

test('favourite foods give a happiness bonus and are discovered once', () => {
  const pet = petWith();
  const r = feedResult(pet, def('fish_bites'), creatures.mochi_kit, needs, food);
  assert.equal(r.favorite, true);
  assert.equal(r.discovered, true);
  assert.equal(r.deltas.happiness, food.foods.fish_bites.effects.happiness + needs.care.favoriteHappinessBonus);
  pet.preferences.discoveredFoods.push('fish_bites');
  assert.equal(feedResult(pet, def('fish_bites'), creatures.mochi_kit, needs, food).discovered, false);
  assert.equal(feedResult(pet, def('carrot'), creatures.mochi_kit, needs, food).favorite, false);
});

test('too many treats in one day: less joy, a little health penalty', () => {
  const pet = petWith();
  pet.care.treatDay = new Date(NOON).toISOString().slice(0, 10);
  pet.care.treatsToday = needs.care.treatsPerDay;
  const r = feedResult(pet, def('star_candy'), creatures.puddle_pup, needs, food, NOON);
  assert.equal(r.tooManyTreats, true);
  assert.ok(r.deltas.health < food.foods.star_candy.effects.health);
  // a new day resets the allowance
  const next = feedResult(pet, def('star_candy'), creatures.puddle_pup, needs, food, NOON + 86_400_000);
  assert.equal(next.tooManyTreats, false);
});

test('messy food costs hygiene', () => {
  const r = feedResult(petWith(), def('meat_patty'), creatures.mochi_kit, needs, food);
  assert.equal(r.deltas.hygiene, -food.foods.meat_patty.messy);
  // mud pie already lists its own hygiene effect: not counted twice
  const mud = feedResult(petWith(), def('mud_pie'), creatures.mochi_kit, needs, food);
  assert.equal(mud.deltas.hygiene, food.foods.mud_pie.effects.hygiene);
});

test('GameState.feed consumes food, applies effects, records favourites and growth tags', () => {
  const gs = newPet('mochi_kit');
  gs.pet.needs.hunger = 30;
  const before = gs.itemCount('fish_bites');
  const r = gs.feed('fish_bites', NOON);
  assert.equal(r.refused, false);
  assert.equal(gs.itemCount('fish_bites'), before - 1);
  assert.equal(gs.pet.needs.hunger, 30 + food.foods.fish_bites.effects.hunger);
  assert.ok(gs.pet.preferences.discoveredFoods.includes('fish_bites'));
  assert.ok(gs.hasMemory('favorite_food'));
  assert.equal(gs.pet.evolution.points.healthy, 1);

  gs.pet.needs.hunger = 99;
  const full = gs.feed('meat_patty', NOON);
  assert.equal(full.refused, 'full');
  assert.equal(gs.itemCount('meat_patty'), food.starterPantry.meat_patty, 'refusals consume nothing');

  gs.pet.needs.hunger = 10;
  assert.equal(gs.feed('kibble', NOON).refused, false);
  assert.equal(gs.itemCount('kibble'), Infinity);
  assert.equal(gs.feed('golden_honey', NOON).refused, 'none', 'cannot serve what you do not have');
});

// ------------------------------------------------------------------ activities
test('boredom: repeating an activity gives less happiness, recovering after the window', () => {
  const pet = petWith();
  const t0 = NOON;
  assert.equal(activityGain(pet, 'tv', needs, t0), 1);
  const second = activityGain(pet, 'tv', needs, t0 + 60_000);
  assert.ok(second < 1);
  for (let i = 0; i < 6; i++) activityGain(pet, 'tv', needs, t0 + 120_000 + i);
  assert.equal(activityGain(pet, 'tv', needs, t0 + 200_000), needs.care.boredom.minimum);
  assert.equal(activityGain(pet, 'yarn', needs, t0 + 200_000), 1, 'other activities are unaffected');
  assert.equal(activityGain(pet, 'tv', needs, t0 + needs.care.boredom.windowMinutes * 60_000 + 300_000), 1);
  assert.deepEqual(scaleHappiness({ happiness: 10, energy: -2 }, 0.5), { happiness: 5, energy: -2 });
  assert.deepEqual(scaleHappiness({ happiness: -3 }, 0.5), { happiness: -3 }, 'only gains shrink');
});

test('GameState.applyActivity scales interrupted activities and counts interactions', () => {
  const gs = newPet();
  gs.pet.needs.hygiene = 20;
  const { deltas } = gs.applyActivity('bathe', { hygiene: 40 }, { share: 0.5, now: NOON });
  assert.equal(deltas.hygiene, 20);
  assert.equal(gs.pet.needs.hygiene, 40);
});

// ------------------------------------------------------------------ needs coupling & sleep
test('happiness falls faster when the pet is hungry, tired or dirty', () => {
  const ok = { hunger: 80, happiness: 60, energy: 80, hygiene: 80, health: 90, affection: 20 };
  const hungry = { ...ok, hunger: 10 };
  const a = tickNeeds(ok, 3600, needs);
  const b = tickNeeds(hungry, 3600, needs);
  const dropOk = ok.happiness - a.happiness;
  const dropHungry = hungry.happiness - b.happiness;
  assert.ok(Math.abs(dropHungry - dropOk * needs.happinessCoupling.multiplier) < 1e-9);
});

test('sleeping in the dark restores energy faster', () => {
  const n = { hunger: 80, happiness: 60, energy: 20, hygiene: 80, health: 90, affection: 20 };
  const light = tickNeeds(n, 3600, needs, { sleeping: true });
  const dark = tickNeeds(n, 3600, needs, { sleeping: true, sleepMultiplier: needs.needs.energy.darkSleepMultiplier });
  assert.ok(dark.energy > light.energy);
  const gs = newPet();
  assert.equal(gs.sleepMultiplier, 1);
  gs.roomState(gs.pet.position.room).lampOn = false;
  assert.equal(gs.sleepMultiplier, needs.needs.energy.darkSleepMultiplier);
});

test('dirt levels follow hygiene', () => {
  assert.equal(dirtLevel(90, needs), 0);
  assert.equal(dirtLevel(needs.dirt.level1Below - 1, needs), 1);
  assert.equal(dirtLevel(needs.dirt.level2Below - 1, needs), 2);
});

// ------------------------------------------------------------------ sickness & medicine
test('low health makes the pet sick (type from what was neglected); good health cures it', () => {
  const pet = petWith(80);
  pet.needs.hygiene = 5;
  pet.needs.health = needs.sickness.sickBelow - 1;
  const change = updateCondition(pet, needs, NOON);
  assert.deepEqual(change, { event: 'sick', type: 'sniffles' });
  assert.equal(updateCondition(pet, needs, NOON), null, 'no repeat events');
  pet.needs.health = needs.sickness.recoverAbove;
  assert.deepEqual(updateCondition(pet, needs, NOON), { event: 'recovered', type: 'sniffles' });
  assert.equal(sicknessType({ ...pet.needs, hygiene: 80, hunger: 5 }, needs), 'tummy_ache');
  assert.equal(sicknessType({ ...pet.needs, hygiene: 80, hunger: 80 }, needs), 'under_the_weather');
});

test('sick pets get hungrier and sadder faster', () => {
  const pet = petWith();
  assert.deepEqual(needRateMultipliers({ hunger: 1.2 }, pet, needs), { hunger: 1.2 });
  pet.condition = { sick: { type: 'sniffles', since: 0 } };
  const m = needRateMultipliers({ hunger: 1.2 }, pet, needs);
  assert.ok(Math.abs(m.hunger - 1.2 * needs.sickness.decayMultipliers.hunger) < 1e-9);
  assert.equal(m.happiness, needs.sickness.decayMultipliers.happiness);
});

test('medicine cures a sick pet; healthy pets refuse it', () => {
  const healthy = petWith();
  assert.equal(medicineResult(healthy, def('medicine')).refused, 'healthy');

  const gs = newPet();
  gs.pet.needs.health = 30;
  gs.update(gs.data.meta.lastTick + 1000);
  assert.equal(gs.isSick, true);
  assert.ok(gs.hasMemory('illness'));
  const before = gs.itemCount('medicine');
  const healthBefore = gs.pet.needs.health;
  const r = gs.giveMedicine('medicine', NOON);
  assert.equal(r.cured, true);
  assert.equal(gs.isSick, false);
  assert.equal(gs.itemCount('medicine'), before - 1);
  assert.equal(gs.pet.needs.health, healthBefore + items.items.medicine.effects.health);
  assert.ok(gs.hasMemory('recovered'));
  assert.equal(gs.giveMedicine('medicine', NOON).refused, false, 'still low on health: medicine helps');
  gs.pet.needs.health = 90;
  assert.equal(gs.giveMedicine('medicine', NOON).refused, 'healthy');
});

// ------------------------------------------------------------------ requests
test('need requests pick the lowest need and respect the cooldown', () => {
  const pet = petWith(10);
  pet.needs.hygiene = 15;
  assert.equal(needRequest(pet, needs, NOON), 'hunger');
  markRequested(pet, 'hunger', NOON);
  assert.equal(needRequest(pet, needs, NOON + 1000), 'hygiene');
  markRequested(pet, 'hygiene', NOON + 1000);
  assert.equal(needRequest(pet, needs, NOON + 2000), null);
  assert.equal(needRequest(pet, needs, NOON + needs.care.requestCooldownSeconds * 1000 + 1), 'hunger');
  assert.equal(needRequest(petWith(80), needs, NOON), null, 'content pets ask for nothing');
});

test('fridge finds add an item at most once per cooldown', () => {
  const gs = newPet();
  const id = gs.findInFridge(NOON, () => 0);
  assert.ok(food.foods[id]);
  assert.equal(gs.findInFridge(NOON + 60_000, () => 0), null);
  assert.ok(gs.findInFridge(NOON + food.fridgeFinds.cooldownMinutes * 60_000 + 1, () => 0));
});

// ------------------------------------------------------------------ save migration
test('v2 saves migrate to v3 with care state and a starter pantry', () => {
  const storage = new FakeStorage();
  const old = make(storage, 2);
  // write a v2-shaped save by hand
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: NOON });
  delete old.data.pet.condition;
  delete old.data.pet.care;
  old.data.player.inventory = { carrot: 1 };
  old.save();
  const raw = JSON.parse(storage.getItem('g'));
  assert.equal(raw.version, 2);

  const gs = make(storage);
  const res = gs.load(NOON);
  assert.equal(res.ok, true);
  assert.equal(gs.pet.condition.sick, null);
  assert.ok(gs.pet.care);
  assert.equal(gs.itemCount('carrot'), 1 + food.starterPantry.carrot, 'existing items kept, pantry added');
  assert.equal(gs.itemCount('medicine'), food.starterPantry.medicine);
  assert.equal('needsStarterPantry' in gs.data.player, false);
  // a second load must not hand out the pantry again
  gs.save();
  const again = make(storage);
  again.load(NOON);
  assert.equal(again.itemCount('carrot'), 1 + food.starterPantry.carrot);
});

test('new games start with the starter pantry', () => {
  const gs = newPet();
  assert.equal(gs.itemCount('moon_cheese'), food.starterPantry.moon_cheese);
  assert.deepEqual(gs.pet.condition, { sick: null });
});
