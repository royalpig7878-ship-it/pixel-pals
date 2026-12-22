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
import behaviors from '../src/data/behaviors.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { EVENTS, SAVE_VERSION } from '../src/config/constants.js';
import fs from 'node:fs';
import { applyRules, createHabits, noteSpot, favoriteSpot, clearOf, comeOverChance } from '../src/systems/PetHabits.js';

const Data = { personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden, recipes, tricks, family, behaviors, creatures: resolveCreatures(rawCreatures, animationSets, evolution) };

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});

// Living-pet behaviour (expansion phase 1, ADR-46).
const T0 = new Date(2026, 11, 20, 10).getTime();
const behaviorSource = ['BehaviorSystem', 'HomeActivities', 'LivingBehaviors', 'RoutineBehaviors', 'ActivityBehaviors']
  .map((f) => fs.readFileSync(`src/systems/${f}.js`, 'utf8')).join('\n');
const isBehavior = (name) => new RegExp(`\\basync ${name}\\(`).test(behaviorSource);
const GREETINGS = ['run', 'peek', 'glance', 'yawn', 'zoom', 'bounce', 'sniff', 'sly'];

test('every personality has at least three behaviours of its own, and they all exist', () => {
  for (const [id, p] of Object.entries(personalities)) {
    assert.ok(new Set(p.signatures).size >= 3, `${id}: only ${p.signatures.length} signature behaviours`);
    for (const name of [...p.signatures, ...Object.keys(p.behaviorWeights)]) {
      assert.ok(isBehavior(name), `${id}: behaviour "${name}" is not implemented`);
    }
  }
  for (const name of [...Object.keys(behaviors.cooldowns), ...Object.keys(behaviors.gates)]) {
    assert.ok(isBehavior(name), `behaviors.json names "${name}", which is not a behaviour`);
  }
});

test('a personality picks its own behaviours more than the others do', () => {
  const all = Object.values(personalities);
  for (const [id, p] of Object.entries(personalities)) {
    for (const name of p.signatures) {
      if (p.behaviorWeights[name] === undefined) continue; // (reactions and garden-only behaviours)
      const average = all.reduce((s, o) => s + (o.behaviorWeights[name] ?? 0), 0) / all.length;
      assert.ok(p.behaviorWeights[name] > average, `${id}: ${name} ${p.behaviorWeights[name]} is not above average ${average.toFixed(2)}`);
    }
  }
});

test('every personality says hello its own way', () => {
  const styles = new Set();
  for (const [id, p] of Object.entries(personalities)) {
    assert.ok(GREETINGS.includes(p.greeting?.style), `${id}: greeting style`);
    assert.ok(p.greeting.text.includes('{name}'), `${id}: greeting text`);
    assert.ok(p.comesOver >= 0 && p.comesOver <= 1, `${id}: comesOver`);
    styles.add(p.greeting.style);
  }
  assert.equal(styles.size, Object.keys(personalities).length);
});

test('a behaviour the pet just did cools down, then comes back', () => {
  const w = { bringToy: 3, idle: 1 };
  const needs = { energy: 90, hunger: 90, happiness: 90 };
  const used = { bringToy: 1000 };
  assert.equal(applyRules(w, { cfg: behaviors, used, now: 1000 + 10_000, needs }).bringToy, 0);
  assert.equal(applyRules(w, { cfg: behaviors, used, now: 1000 + behaviors.cooldowns.bringToy * 1000, needs }).bringToy, 3);
  assert.equal(applyRules(w, { cfg: behaviors, used, now: 1000 + 10_000, needs }).idle, 1);
});

test('tired, hungry or sick pets never start an active behaviour', () => {
  const active = Object.entries(behaviors.gates).filter(([, g]) => g.active).map(([n]) => n);
  const w = Object.fromEntries([...active, 'favoriteSpot', 'idle'].map((n) => [n, 5]));
  const fine = { energy: 90, hunger: 90, happiness: 90 };
  for (const n of active) assert.equal(applyRules(w, { cfg: behaviors, needs: fine })[n], 5, n);
  const tired = applyRules(w, { cfg: behaviors, needs: { ...fine, energy: 20 } });
  const hungry = applyRules(w, { cfg: behaviors, needs: { ...fine, hunger: 10 } });
  const sick = applyRules(w, { cfg: behaviors, needs: fine, sick: true });
  for (const n of active) {
    assert.equal(tired[n], 0, `tired: ${n}`);
    assert.equal(sick[n], 0, `sick: ${n}`);
  }
  for (const n of ['bringToy', 'soloPlay', 'sprint']) assert.equal(hungry[n], 0, `hungry: ${n}`);
  for (const r of [tired, hungry, sick]) {
    assert.equal(r.favoriteSpot, 5); // a rest is always fine
    assert.equal(r.idle, 5);
  }
});

test('the pet learns a favourite resting spot', () => {
  const h = createHabits();
  assert.equal(favoriteSpot(h), null);
  noteSpot(h, 'sofa_peach');
  assert.equal(favoriteSpot(h, null, 2), null, 'once is not a habit');
  noteSpot(h, 'sofa_peach');
  noteSpot(h, 'bed_cozy');
  assert.equal(favoriteSpot(h, null, 2), 'sofa_peach');
  assert.equal(favoriteSpot(h, ['bed_cozy', 'beanbag'], 2), null, 'not in this room');
  noteSpot(h, 'bed_cozy');
  noteSpot(h, 'bed_cozy');
  assert.equal(favoriteSpot(h), 'bed_cozy');
  assert.equal(favoriteSpot(h, ['sofa_peach']), 'sofa_peach');
});

test('a hidden toy stays clear of doors, beds and the bowl', () => {
  const keep = [{ x: 100, y: 200 }, { x: 300, y: 210 }];
  assert.equal(clearOf({ x: 110, y: 200 }, keep, 34), false);
  assert.equal(clearOf({ x: 200, y: 205 }, keep, 34), true);
});

test('affectionate pets come over to watch much more often than independent ones', () => {
  const chance = (primary, secondary = null) => comeOverChance(personalities, { primary, secondary });
  assert.ok(chance('affectionate') > 0.8);
  assert.ok(chance('independent') < 0.1);
  assert.ok(chance('independent', 'affectionate') > chance('independent'));
});

test('an old save (version 9) loads and every pet gets habits; resting spots are saved', () => {
  const storage = new FakeStorage();
  const old = make(storage, 9);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'lazy', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  delete old.pet.habits;
  old.data.family = [{ ...structuredClone(old.pet), uid: 'pet_2', name: 'Bo' }];
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.deepEqual(gs.pet.habits, { spots: {} });
  assert.deepEqual(gs.data.family[0].habits, { spots: {} });
  gs.noteRestSpot('sofa_peach');
  gs.noteRestSpot('sofa_peach');
  gs.save(T0 + 2000);
  const again = make(storage);
  assert.equal(again.load(T0 + 3000).ok, true);
  assert.equal(favoriteSpot(again.habits), 'sofa_peach');
});
