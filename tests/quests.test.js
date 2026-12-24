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
import quests from '../src/data/quests.json' with { type: 'json' };
import { createPetQuests, eligible, longProgress, questValue, rewardText } from '../src/systems/QuestSystem.js';

const Data = { personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden, recipes, tricks, family, behaviors, bond, memories, quests, creatures: resolveCreatures(rawCreatures, animationSets, evolution) };

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});

// Quests (expansion phase 4, ADR-49).
const T0 = new Date(2026, 11, 21, 10).getTime();
const start = (storage, personalityId = 'playful') => {
  const gs = make(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId, roomId: 'bedroom', spawn: [250, 222], now: T0 });
  gs.track('debug', 0, T0); // (hands out the first quests)
  return gs;
};
const ids = (gs) => gs.quests.personal.map((q) => q.def.id);
const thing = (id) => gs0().itemDef(id);
let shared;
const gs0 = () => (shared ??= start());

test('quest data: every key, item, requirement and personality is real', () => {
  const keys = /^(pet:.+|petTricks|petStage|bond|rooms|petMemory:.+|stage|owned:.+|recipes|creatures|forms|treasures|fishSpecies|cups)$/;
  const seen = new Set();
  const check = (where, reward) => {
    assert.ok(reward && (reward.coins || reward.items), `${where}: a reward`);
    for (const id of Object.keys(reward.items ?? {})) assert.ok(thing(id), `${where}: ${id} is not an item`);
  };
  for (const q of quests.personal) {
    assert.ok(!seen.has(q.id), `${q.id} twice`);
    seen.add(q.id);
    assert.ok(q.title, q.id);
    const parts = q.parts ?? [{ progress: q.progress, goal: q.goal }];
    for (const p of parts) assert.ok(keys.test(p.progress) && p.goal > 0, `${q.id}: ${p.progress}`);
    if (q.parts) for (const p of q.parts) assert.ok(p.text, `${q.id}: each part says what to do`);
    for (const id of q.personality ?? []) assert.ok(personalities[id], `${q.id}: ${id}`);
    for (const r of q.requires ?? []) {
      assert.ok(/^(garden|family|action:.+)$/.test(r), `${q.id}: ${r}`);
      if (r.startsWith('action:')) assert.ok(Object.values(furniture).some((f) => f.actions?.[r.slice(7)] || f.actions?.primary === r.slice(7)), `${q.id}: no furniture does ${r}`);
    }
    check(q.id, q.reward);
  }
  for (const id of Object.keys(personalities)) {
    if (!personalities[id].name) continue;
    assert.equal(quests.personal.filter((q) => q.personality?.includes(id)).length, 1, `${id} has one personality quest`);
  }
  for (const q of quests.long) {
    assert.ok(keys.test(q.progress), `${q.id}: ${q.progress}`);
    q.steps.forEach((s, i) => {
      if (i) assert.ok(s.goal > q.steps[i - 1].goal, `${q.id}: steps climb`);
      check(`${q.id} step ${i + 1}`, s.reward);
    });
    if (q.labels) assert.ok(q.labels.length > q.steps.at(-1).goal, `${q.id}: a label for every step`);
    if (q.progress.startsWith('owned:')) {
      const set = quests.collections[q.progress.slice(6)];
      assert.ok(set, q.progress);
      assert.equal(q.steps.at(-1).goal, set.pieces.length, `${q.id}: the whole collection`);
    }
  }
  // collections can be finished from the shop, and none of their pieces come with a new house
  const inHouse = new Set(Object.values(rooms).flatMap((r) => (r.furniture ?? []).map((f) => f.id)));
  for (const [id, set] of Object.entries(quests.collections)) {
    for (const piece of set.pieces) {
      assert.ok(shop.stock[piece], `${id}: ${piece} is not sold`);
      assert.ok(!inHouse.has(piece), `${id}: ${piece} is already in a new house`);
    }
  }
  // the goals can all be reached in this game
  const forms = Object.values(Data.creatures).reduce((n, c) => n + Object.keys(evolution.forms).length, 0);
  const goal = (id) => quests.long.find((q) => q.id === id).steps.at(-1).goal;
  assert.equal(goal('creatures'), Object.keys(Data.creatures).length);
  assert.ok(goal('forms') <= forms);
  assert.equal(goal('treasures'), Object.keys(garden.treasures).length);
  // (seasonal recipes are left out: a quest must not need a whole year)
  assert.equal(goal('recipes'), Object.values(recipes.recipes).filter((r) => !r.season).length);
  assert.equal(goal('raise'), Object.keys(evolution.stages).indexOf('elder'));
  assert.ok(progression.daily.tasks.some((t) => t.stat === 'photos'), 'a daily photo quest');
});

test('a new pet gets a few personal quests; personality ones only once that trait is known', () => {
  const gs = start(undefined, 'shy');
  assert.equal(ids(gs).length, quests.active);
  assert.ok(!ids(gs).includes('shy_brave'), 'no personality quest while the personality is hidden');
  assert.ok(ids(gs).every((id) => (quests.personal.find((q) => q.id === id).tier ?? 1) === 1), 'the first tier first');
  gs.pet.personality.revealed = true;
  gs.track('debug', 0, T0);
  assert.ok(ids(gs).includes('shy_brave'), 'the shy quest, once it is known the pet is shy');
  assert.equal(ids(gs).length, quests.active + 1, 'on top of the others');
  // never a quest it cannot do: no family, so no family quest; one already done is not handed out
  const pet = gs.pet;
  const ctx = gs.questCtx;
  assert.equal(eligible(gs.data, pet, quests.personal.find((q) => q.id === 'family_hello'), ctx), false);
  gs.addMemory('favorite_food', 'Pip loves carrots!', {}, T0);
  const fresh = { ...structuredClone(pet), quests: createPetQuests() };
  assert.equal(eligible(gs.data, fresh, quests.personal.find((q) => q.id === 'fav_food'), ctx), false, 'already known');
});

test('progress counts what the player does with this pet, from when the quest starts', () => {
  const gs = start();
  for (let i = 0; i < 6; i++) gs.noteActivity('play_together', { byPlayer: true, now: T0 }); // (before the quest)
  gs.pet.personality.revealed = true;
  gs.track('debug', 0, T0);
  const q = () => gs.quests.personal.find((x) => x.def.id === 'playful_games');
  assert.deepEqual(q().parts.map((p) => p.value), [0, 0], 'earlier play does not count');
  gs.noteActivity('play_together', { byPlayer: true, now: T0 });
  gs.noteActivity('minigame', { byPlayer: false, now: T0 }); // (the pet on its own)
  assert.deepEqual(q().parts.map((p) => p.value), [0, 1]);
  assert.equal(q().complete, false);
  // the other pet in the house has counts of its own
  assert.equal(questValue(gs.data, { uid: 'x', quests: createPetQuests() }, 'pet:played', gs.questCtx), 0);
});

test('a reward is paid once: claim, claim again, reload', () => {
  const storage = new FakeStorage();
  const gs = start(storage, 'shy');
  gs.pet.personality.revealed = true;
  gs.track('debug', 0, T0);
  const ready = [];
  gs.events.on(EVENTS.QUEST_READY, (e) => ready.push(e.def.id));
  assert.equal(gs.claimQuest('personal', 'shy_brave', T0).ok, false, 'not finished yet');
  for (let i = 0; i < 10; i++) gs.noteActivity('seek_attention', { byPlayer: true, now: T0 });
  for (let i = 0; i < 5; i++) gs.noteActivity('play_together', { byPlayer: true, now: T0 });
  for (let i = 0; i < 2; i++) gs.noteActivity('outdoors', { byPlayer: true, now: T0 });
  gs.track('debug', 0, T0);
  assert.equal(ready.filter((id) => id === 'shy_brave').length, 1, 'told once');
  assert.equal(gs.quests.ready >= 1, true);
  const coins = gs.coins;
  const res = gs.claimQuest('personal', 'shy_brave', T0);
  assert.equal(res.ok, true);
  assert.match(res.text, /40 coins and Bow Tie/);
  assert.equal(gs.coins - coins, 40);
  assert.equal(gs.itemCount('bow_tie'), 1);
  assert.ok(gs.pet.habits.brave, 'the shy pet is braver');
  assert.ok(gs.data.memories.some((m) => m.type === 'quest' && /braver/.test(m.text)));
  assert.equal(gs.claimQuest('personal', 'shy_brave', T0).ok, false, 'no second time');
  assert.ok(!ids(gs).includes('shy_brave'));
  assert.equal(ids(gs).length, quests.active, 'a new quest fills the list');
  // reload: still done, still paid once
  const again = make(storage);
  assert.equal(again.load(T0 + 1000).ok, true);
  const paid = (g) => g.player.ledger.filter((e) => e.reason === 'quest:shy_brave').length;
  assert.equal(paid(again), 1, 'paid once, also after loading');
  const coinsNow = again.coins;
  assert.equal(again.claimQuest('personal', 'shy_brave', T0 + 1000).ok, false);
  assert.equal(again.coins, coinsNow);
  assert.ok(again.pet.quests.done.shy_brave);
});

test('long-term quests: one step at a time; an accessory already owned is paid in coins', () => {
  const gs = start();
  const recipesQuest = () => gs.quests.long.find((q) => q.def.id === 'recipes');
  assert.equal(recipesQuest().complete, false);
  for (const id of Object.keys(recipes.recipes).slice(0, 3)) gs.player.stats[`recipe:${id}`] = 1;
  assert.equal(recipesQuest().complete, true);
  const coins = gs.coins;
  assert.equal(gs.claimQuest('long', 'recipes', T0).ok, true);
  assert.equal(gs.coins - coins, 30);
  assert.equal(gs.claimQuest('long', 'recipes', T0).ok, false, 'the next step is not reached yet');
  assert.equal(recipesQuest().step, 1);
  assert.equal(recipesQuest().goal, 8);
  // the raise quest: the furthest any pet has grown
  assert.equal(longProgress(gs.data, quests.long.find((q) => q.id === 'raise'), gs.questCtx).value, 0);
  gs.pet.stage = 'teen';
  assert.equal(questValue(gs.data, gs.pet, 'stage', gs.questCtx), 2);
  assert.equal(longProgress(gs.data, quests.long.find((q) => q.id === 'raise'), gs.questCtx).complete, true, 'step 1 (child) is passed');
  // owned accessory -> coins instead
  gs.addItem('party_hat', 1);
  const before = gs.coins;
  const res = gs.claimQuest('long', 'raise', T0); // (step 1: 20 coins)
  assert.equal(res.ok, true);
  const res2 = gs.claimQuest('long', 'raise', T0); // (step 2: 30 coins and a party hat, already owned)
  assert.equal(res2.ok, true);
  assert.equal(gs.itemCount('party_hat'), 1, 'not a second hat');
  assert.equal(gs.coins - before, 20 + 30 + Math.round(shop.stock.party_hat.price * quests.ownedAccessoryCoins));
  assert.equal(rewardText({ coins: 5, items: { carrot_seeds: 2, beanie: 1 } }, (id) => gs.itemDef(id).name), `5 coins, 2 ${gs.itemDef('carrot_seeds').name} and ${gs.itemDef('beanie').name}`);
});

test('collections count what is in storage and what is placed', () => {
  const gs = start();
  const set = quests.collections.lights.pieces;
  assert.equal(questValue(gs.data, gs.pet, 'owned:lights', gs.questCtx), 0);
  gs.addItem(set[0], 1);
  assert.equal(questValue(gs.data, gs.pet, 'owned:lights', gs.questCtx), 1);
});

test('an old save (version 11) gets quests for every pet and the player', () => {
  const storage = new FakeStorage();
  const old = make(storage, 11);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'lazy', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  delete old.pet.quests;
  delete old.data.player.quests;
  old.data.family = [{ ...structuredClone(old.pet), uid: 'pet_2', name: 'Bo' }];
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.ok(gs.data.player.quests.long);
  assert.ok(gs.data.family[0].quests.active);
  assert.equal(gs.quests.personal.length, quests.active, 'quests handed out on load');
  assert.ok(MIGRATIONS[11]);
});
