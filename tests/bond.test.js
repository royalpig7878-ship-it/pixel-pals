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
import bond from '../src/data/bond.json' with { type: 'json' };
import memories from '../src/data/memories.json' with { type: 'json' };
import { createBond, gainBond, levelFor, bondInfo, bondActivities, presentDue, tickTogether } from '../src/systems/Bond.js';

const Data = { personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden, recipes, tricks, family, behaviors, bond, memories, creatures: resolveCreatures(rawCreatures, animationSets, evolution) };

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});

// Bond (expansion phase 2, ADR-47).
const T0 = new Date(2026, 11, 20, 10).getTime();
const DAY = 86_400_000;
const source = ['BehaviorSystem', 'HomeActivities', 'LivingBehaviors', 'RoutineBehaviors']
  .map((f) => fs.readFileSync(`src/systems/${f}.js`, 'utf8')).join('\n');
const start = (storage) => {
  const gs = make(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  return gs;
};

test('bond data: levels climb, every unlock exists', () => {
  assert.equal(bond.levels.length, 5);
  bond.levels.forEach((l, i) => {
    assert.ok(l.name && l.unlock, `level ${i + 1}`);
    if (i) assert.ok(l.at > bond.levels[i - 1].at, `${l.name} needs more points than the level before`);
    if (l.activity) assert.ok(new RegExp(`\\basync ${l.activity.behavior}\\(`).test(source), `${l.activity.behavior} is not a behaviour`);
    if (l.gift) assert.equal(items.items[l.gift]?.category, 'accessory', `${l.gift}: a gift to wear`);
  });
  assert.equal(bond.levels[0].at, 0);
  assert.ok(/\basync bringPresent\(/.test(source));
  for (const id of Object.keys(bond.present.pool)) assert.ok(items.items[id] || food.foods[id], `present ${id}`);
  for (const [type, src] of Object.entries(bond.memories)) assert.ok(bond.sources[src], `${type} -> ${src}`);
  assert.ok(memories.types.bond_?.photo, 'growing closer goes in the album');
});

test('bond grows a little each day: per-source and daily limits, no grinding', () => {
  const b = createBond();
  for (let i = 0; i < 50; i++) gainBond(b, bond, 'play', T0);
  assert.equal(b.points, bond.sources.play.points * bond.sources.play.perDay, 'playing all day only counts a few times');
  for (const s of ['feed', 'trick', 'photo', 'time', 'request', 'hello']) for (let i = 0; i < 20; i++) gainBond(b, bond, s, T0);
  assert.equal(b.points, bond.dailyMax, 'never more than the daily maximum');
  gainBond(b, bond, 'play', T0 + DAY);
  assert.equal(b.points, bond.dailyMax + bond.sources.play.points, 'a new day starts afresh');
  // even a perfect player needs days, not minutes, for each level
  const friendDays = Math.ceil(bond.levels[2].at / bond.dailyMax);
  const soulmateDays = Math.ceil(bond.levels[4].at / bond.dailyMax);
  assert.ok(friendDays >= 4 && soulmateDays >= 14, `${friendDays} / ${soulmateDays} days`);
});

test('levels, progress and what each level opens up', () => {
  assert.equal(levelFor(0, bond), 1);
  assert.equal(levelFor(bond.levels[2].at, bond), 3);
  assert.equal(levelFor(99999, bond), 5);
  const b = { ...createBond(), points: bond.levels[2].at, level: 3 };
  const info = bondInfo(b, bond);
  assert.equal(info.name, 'Friend');
  assert.equal(info.progress, 0);
  assert.equal(info.next.name, 'Best Friend');
  assert.deepEqual(bondActivities(b, bond).map((a) => a.id), ['dance_together']);
  assert.deepEqual(bondActivities(createBond(), bond), []);
  assert.equal(presentDue(b, bond, T0), false, 'friends do not bring presents yet');
  assert.equal(presentDue({ ...b, level: 4 }, bond, T0), true);
  assert.equal(bondInfo({ points: 9999, level: 5 }, bond).next, null);
});

test('time together: one gain per 10 minutes', () => {
  const b = createBond();
  assert.equal(tickTogether(b, bond, 9 * 60), 0);
  assert.equal(tickTogether(b, bond, 60), 1);
  assert.equal(tickTogether(b, bond, 25 * 60), 2);
});

test('care, play, photos and hellos build the bond; Affection stays its own need', () => {
  const gs = start();
  gs.addItem('kibble', 3);
  gs.pet.needs.hunger = 30;
  const r = gs.feed('kibble', T0 + 1000);
  assert.ok(!r.refused, `fed: ${r.refused}`);
  assert.equal(gs.pet.bond.points, bond.sources.feed.points);
  gs.noteActivity('play_together', { byPlayer: true, now: T0 + 2000 });
  assert.equal(gs.pet.bond.points, bond.sources.feed.points + bond.sources.play.points);
  gs.noteActivity('play_together', { autonomous: true, now: T0 + 3000 });
  assert.equal(gs.pet.bond.points, bond.sources.feed.points + bond.sources.play.points, 'playing by itself is not together');
  const before = gs.pet.bond.points;
  gs.addMemory('photo', 'Pip in the bedroom.', {}, T0 + 4000);
  assert.equal(gs.pet.bond.points, before + bond.sources.photo.points);
  // affection falls over time; the bond does not
  const pts = gs.pet.bond.points;
  gs.pet.needs.affection = 5;
  gs.update(T0 + 5000);
  assert.equal(gs.pet.bond.points, pts);
  // another pet: its own bond, from hellos and its own birthday
  gs.data.family = [{ ...structuredClone(gs.pet), uid: 'pet_2', name: 'Bo', bond: createBond(), helloAt: 0 }];
  assert.ok(gs.sayHello('pet_2', T0 + 6000));
  assert.equal(gs.family[0].bond.points, bond.sources.hello.points);
  gs.addMemory('birthday', 'Bo is 7 days old!', { pet: 'pet_2' }, T0 + 7000);
  assert.equal(gs.family[0].bond.points, bond.sources.hello.points + bond.sources.birthday.points);
  assert.equal(gs.pet.bond.points, pts, "Bo's birthday is Bo's");
});

test('answering when the pet asks counts, but only soon after', () => {
  const gs = start();
  gs.addItem('kibble', 3);
  gs.pet.needs.hunger = 20;
  gs.askedFor('hunger', T0);
  gs.feed('kibble', T0 + 10_000);
  assert.equal(gs.pet.bond.today.request, 1);
  gs.askedFor('affection', T0 + 20_000);
  assert.equal(gs.answered('affection', T0 + 20_000 + bond.requestSeconds * 1000 + 1), null, 'too late');
  gs.askedFor('affection', T0 + 100_000);
  assert.equal(gs.answered('hunger', T0 + 100_500), null, 'not what it asked for');
  assert.ok(gs.answered('affection', T0 + 101_000));
});

test('levelling up: a memory, the unlock, and the Soulmate charm once', () => {
  const gs = start();
  const levels = [];
  gs.events.on(EVENTS.BOND_LEVEL, (e) => levels.push(e.level));
  let day = 0;
  while (gs.pet.bond.level < 5 && day < 60) {
    const now = T0 + day * DAY;
    for (const s of ['play', 'play', 'play', 'feed', 'trick', 'trick', 'photo', 'time', 'request', 'request']) gs.addBond(s, { now });
    day += 1;
  }
  assert.deepEqual(levels, [2, 3, 4, 5]);
  assert.ok(day >= 16, `took ${day} days`);
  for (const l of [2, 3, 4, 5]) assert.ok(gs.data.memories.some((m) => m.type === `bond_${l}` && m.pet === gs.pet.uid), `bond_${l} memory`);
  assert.equal(gs.itemCount('friend_charm'), 1);
  assert.deepEqual(gs.bondActivities.map((a) => a.behavior), ['danceTogether']);
  // the daily present
  const now = T0 + day * DAY;
  assert.equal(gs.presentDue, true);
  const id = gs.takePresent(now, () => 0);
  assert.ok(bond.present.pool[id]);
  assert.equal(gs.takePresent(now + 1000), null, 'one a day');
});

test('an old save (version 10) loads and every pet starts as a stranger; the bond is saved', () => {
  const storage = new FakeStorage();
  const old = make(storage, 10);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'shy', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  delete old.pet.bond;
  old.data.family = [{ ...structuredClone(old.pet), uid: 'pet_2', name: 'Bo' }];
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.equal(gs.pet.bond.level, 1);
  assert.equal(gs.pet.bond.points, 0);
  assert.equal(gs.data.family[0].bond.level, 1);
  gs.addBond('trick', { now: T0 + 2000 });
  gs.save(T0 + 2000);
  const again = make(storage);
  assert.equal(again.load(T0 + 3000).ok, true);
  assert.equal(again.pet.bond.points, bond.sources.trick.points);
  assert.equal(again.bond.name, 'Stranger');
});
