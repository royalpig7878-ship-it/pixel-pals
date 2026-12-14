// Phase 6: currency, shop, achievements, daily tasks, mini-game rules, save v5.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import needs from '../src/data/needs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import food from '../src/data/food.json' with { type: 'json' };
import items from '../src/data/items.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import preferences from '../src/data/preferences.json' with { type: 'json' };
import shop from '../src/data/shop.json' with { type: 'json' };
import progression from '../src/data/progression.json' with { type: 'json' };
import minigames from '../src/data/minigames.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import surfaces from '../src/data/surfaces.json' with { type: 'json' };
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { resolveCreatures } from '../src/data/resolve.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { earn, spend } from '../src/systems/CurrencySystem.js';
import { dailySpecial, priceOf, listing, buy, shopDay } from '../src/systems/ShopSystem.js';
import {
  statValue, pickDailyTasks, ensureDaily, checkDaily, dailyProgress, checkAchievements, dailyBonus, eventReward,
} from '../src/systems/ProgressionSystem.js';
import {
  cannotPlay, starsFor, gameRewards, recordGame, memoryBoard, memoryScore, weightedChoice,
} from '../src/systems/MiniGameSystem.js';
import { FOOD_ICON_ORDER } from '../tools/art/food.mjs';
import { dayKey } from '../src/systems/TimeSystem.js';
import { itemDef } from '../src/systems/InventorySystem.js';

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const resolved = resolveCreatures(creatures, animationSets, evolution);
const content = { needs, creatures: resolved, personalities, eggs, food, items, evolution, preferences, shop, progression, minigames, furniture, surfaces };
const make = (storage = new FakeStorage(), version = 5) =>
  new GameStateStore().init({ saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content });
const T0 = new Date(2026, 5, 1, 12).getTime(); // local noon: day keys are local
const DAY = 86_400_000;
const DAY0 = dayKey(T0);
const newPet = () => {
  const gs = make();
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: T0, personalityId: 'playful' });
  gs.pet.personality.secondary = null;
  return gs;
};
const player = (coins = 100) => ({ coins, inventory: {}, stats: {}, ledger: [] });

// ------------------------------------------------------------------ data
test('progression data is consistent', () => {
  for (const [id, e] of Object.entries(shop.stock)) {
    const def = itemDef(content, id);
    assert.ok(def, `shop sells unknown item ${id}`);
    assert.ok(!def.staple, `${id}: staples are free, not sold`);
    assert.ok(shop.tabs.some((t) => t.id === e.tab), `${id}: unknown tab ${e.tab}`);
    assert.ok(e.price > 0);
  }
  const icons = assets.frameNames;
  assert.ok(['bag', 'shop', 'trophy', 'scroll'].every((n) => icons.icons.includes(n)));
  const ids = new Set();
  for (const t of progression.daily.tasks) {
    assert.ok(!ids.has(t.id), `duplicate daily task ${t.id}`);
    ids.add(t.id);
    assert.ok(t.goal > 0 && t.reward > 0);
  }
  for (const a of progression.achievements) {
    assert.ok(!ids.has(a.id), `duplicate id ${a.id}`);
    ids.add(a.id);
    for (const k of a.stat.split('+')) {
      if (k.startsWith('best:')) assert.ok(minigames.games[k.slice(5)], `${a.id}: unknown game ${k}`);
    }
  }
  for (const [id, g] of Object.entries(minigames.games)) {
    assert.equal(g.stars.length, 3, id);
    for (const drop of Object.keys(g.drops)) assert.ok(food.foods[drop], `${id}: unknown drop ${drop}`);
    assert.ok(FOOD_ICON_ORDER[g.icon], `${id}: icon`);
  }
  for (const [id, it] of Object.entries(items.items)) {
    if (it.category === 'toy') assert.ok(preferences.kinds.toys.actions.includes(id), `${id}: toy not counted as a pastime`);
  }
});

// ------------------------------------------------------------------ currency
test('coins: earn and spend keep a ledger; overspending changes nothing', () => {
  const p = player(10);
  assert.equal(earn(p, 15.4, 'game', T0), 15);
  assert.equal(p.coins, 25);
  assert.equal(p.stats.coinsEarned, 15);
  assert.equal(spend(p, 30, 'buy', T0), false);
  assert.equal(p.coins, 25);
  assert.equal(spend(p, 20, 'buy', T0), true);
  assert.equal(p.coins, 5);
  assert.deepEqual(p.ledger.map((l) => l.amount), [15, -20]);
  for (let i = 0; i < 40; i++) earn(p, 1, 'x', T0, { ledgerSize: 30 });
  assert.equal(p.ledger.length, 30);
});

// ------------------------------------------------------------------ shop
test('shop: daily special is stable per day and discounted', () => {
  const a = dailySpecial(shop, '2026-06-01');
  assert.equal(a, dailySpecial(shop, '2026-06-01'));
  const specials = new Set(['2026-06-01', '2026-06-02', '2026-06-03', '2026-06-04', '2026-06-05'].map((d) => dailySpecial(shop, d)));
  assert.ok(specials.size > 1, 'the special changes from day to day');
  const p = priceOf(shop, a, '2026-06-01');
  assert.equal(p.special, true);
  assert.ok(p.price < p.base);
  assert.equal(listing(shop, content, player(), '2026-06-01', shop.stock[a].tab)[0].id, a, 'special listed first');
});

test('shop: buying adds the item, spends coins and respects limits', () => {
  const p = player(200);
  const day = '2026-06-01';
  shopDay(p, day);
  const r = buy(shop, content, p, 'carrot', day, T0);
  assert.equal(r.ok, true);
  assert.equal(p.inventory.carrot, 1);
  assert.equal(p.coins, 200 - r.price);
  // rare foods: one a day
  assert.equal(buy(shop, content, p, 'moon_cheese', day, T0).ok, true);
  assert.deepEqual(buy(shop, content, p, 'moon_cheese', day, T0), { ok: false, reason: 'soldOut' });
  shopDay(p, '2026-06-02');
  assert.equal(buy(shop, content, p, 'moon_cheese', '2026-06-02', T0).ok, true, 'restocked the next day');
  // toys: only one each
  assert.equal(buy(shop, content, p, 'squeaky_mouse', day, T0).ok, true);
  assert.equal(buy(shop, content, p, 'squeaky_mouse', day, T0).reason, 'owned');
  // not enough coins
  const poor = player(3);
  assert.deepEqual(buy(shop, content, poor, 'bubble_wand', day, T0), { ok: false, reason: 'coins' });
  assert.equal(poor.coins, 3);
  assert.deepEqual(poor.inventory, {});
});

// ------------------------------------------------------------------ daily tasks & achievements
test('daily tasks: three per day, stable, never two on the same stat', () => {
  for (let d = 1; d <= 28; d++) {
    const day = `2026-02-${String(d).padStart(2, '0')}`;
    const tasks = pickDailyTasks(progression, day);
    assert.equal(tasks.length, progression.daily.count, day);
    assert.equal(new Set(tasks.map((t) => t.stat)).size, tasks.length, day);
    assert.deepEqual(tasks, pickDailyTasks(progression, day));
  }
});

test('daily tasks count progress from the start of the day', () => {
  const data = { player: { stats: { meals: 10, games: 4 } }, memories: [], pet: null };
  const prog = { ...progression, daily: { ...progression.daily, count: 1, tasks: [progression.daily.tasks.find((t) => t.id === 'feed2')] } };
  assert.equal(ensureDaily(data, prog, DAY0), true);
  assert.equal(ensureDaily(data, prog, DAY0), false);
  assert.equal(dailyProgress(data, prog)[0].value, 0, 'meals from before today do not count');
  data.player.stats.meals = 11;
  assert.deepEqual(checkDaily(data, prog), { completed: [], allDone: false });
  data.player.stats.meals = 12;
  const r = checkDaily(data, prog);
  assert.equal(r.completed[0].id, 'feed2');
  assert.equal(r.allDone, true);
  assert.deepEqual(checkDaily(data, prog), { completed: [], allDone: false }, 'rewarded once');
});

test('achievements unlock once; derived stats read memories, bests and the streak', () => {
  const data = {
    player: { stats: { meals: 1 }, minigames: { hop_hop: { best: 30 } }, achievements: {} },
    memories: [{ type: 'favorite_food' }, { type: 'favorite_pastime' }, { type: 'favorite_food' }, { type: 'evolution' }],
    pet: { relationship: { best: 4 } },
  };
  assert.equal(statValue(data, 'memory:favorite_food+memory:favorite_pastime'), 3);
  assert.equal(statValue(data, 'best:hop_hop'), 30);
  assert.equal(statValue(data, 'streak'), 4);
  const ids = checkAchievements(data, progression, T0).map((a) => a.id).sort();
  assert.deepEqual(ids, ['evolved', 'first_meal', 'hopper', 'regular', 'whisperer']);
  assert.equal(checkAchievements(data, progression, T0).length, 0);
  assert.equal(dailyBonus(progression, 0), progression.dailyBonus.base);
  assert.equal(dailyBonus(progression, 99), progression.dailyBonus.base + progression.dailyBonus.perStreakDay * progression.dailyBonus.maxStreakDays);
  assert.equal(eventReward(progression, 'streak_7'), progression.eventRewards.streak);
  assert.equal(eventReward(progression, 'first_meal'), 0);
});

// ------------------------------------------------------------------ mini-game rules
test('mini-games: stars, coins, fewer coins after many plays, drops', () => {
  const def = minigames.games.berry_catch;
  assert.equal(starsFor(def, 0), 0);
  assert.equal(starsFor(def, def.stars[1]), 2);
  const r = gameRewards(def, minigames, def.stars[2], 0, () => 0);
  assert.equal(r.stars, 3);
  assert.equal(r.coins, Math.min(def.maxCoins, Math.round(def.stars[2] * def.coinsPerPoint)));
  assert.ok(r.drop && def.drops[r.drop], 'random 0 always drops at 3 stars');
  assert.equal(r.needs.happiness, Math.round(def.needs.happiness * 1.2), "3 stars: 120% of the fun");
  assert.equal(r.needs.energy, def.needs.energy, 'costs are not scaled');
  const tired = gameRewards(def, minigames, def.stars[2], minigames.fullRewardPlays, () => 0.99);
  assert.equal(tired.reduced, true);
  assert.equal(tired.coins, Math.round(r.coins * minigames.reducedMultiplier));
  assert.equal(tired.drop, null);
  assert.equal(gameRewards(def, minigames, 1, 0, () => 0).drop, null, 'no drops below 2 stars');
  assert.equal(weightedChoice({ a: 1, b: 3 }, () => 0.5), 'b');
});

test('mini-games: bests and plays per day', () => {
  const p = player();
  assert.deepEqual(recordGame(p, 'hop_hop', 10, '2026-06-01'), { best: 10, newBest: true, playsToday: 1 });
  assert.deepEqual(recordGame(p, 'hop_hop', 5, '2026-06-01'), { best: 10, newBest: false, playsToday: 2 });
  assert.deepEqual(recordGame(p, 'hop_hop', 12, '2026-06-02'), { best: 12, newBest: true, playsToday: 1 });
  assert.equal(p.minigames.hop_hop.plays, 3);
});

test('mini-games: who can play', () => {
  const pet = { needs: { energy: 50 }, sleeping: false, condition: {} };
  assert.equal(cannotPlay(pet, minigames), null);
  assert.equal(cannotPlay({ ...pet, needs: { energy: 5 } }, minigames), 'tired');
  assert.equal(cannotPlay({ ...pet, sleeping: true }, minigames), 'sleeping');
  assert.equal(cannotPlay({ ...pet, condition: { sick: { type: 'sniffles' } } }, minigames), 'sick');
});

test('memory match: board has every card twice; score rewards few tries', () => {
  const board = memoryBoard(6, [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(board.length, 12);
  for (const s of new Set(board)) assert.equal(board.filter((x) => x === s).length, 2);
  assert.equal(memoryScore(6, 6), 60);
  assert.equal(memoryScore(6, 10), 52);
  assert.equal(memoryScore(2, 40), 0);
});

// ------------------------------------------------------------------ GameState
test('GameState: a new day brings a bonus and tasks; caring completes them', () => {
  const gs = newPet();
  const start = gs.coins;
  const day = gs.startDay(T0);
  assert.equal(day.bonus, progression.dailyBonus.base);
  assert.equal(gs.coins, start + day.bonus);
  assert.equal(gs.startDay(T0 + 1000), null, 'once a day');
  assert.equal(gs.today.tasks.length, progression.daily.count);
  // force a known task list
  gs.data.player.daily.tasks = [{ id: 'feed2', base: 0, done: false }];
  gs.pet.needs.hunger = 10;
  gs.feed('meat_patty', T0);
  gs.pet.needs.hunger = 10;
  const before = gs.coins;
  gs.feed('fish_bites', T0);
  const feed2 = progression.daily.tasks.find((t) => t.id === 'feed2');
  assert.ok(gs.today.tasks[0].done);
  assert.ok(gs.today.allDone);
  assert.ok(gs.coins >= before + feed2.reward + progression.daily.allDoneBonus);
  assert.ok(gs.data.player.achievements.first_meal, 'First Bite unlocked');
  assert.ok(gs.hasMemory('achievement'));
  assert.equal(gs.startDay(T0 + DAY).day, dayKey(T0 + DAY));
});

test('GameState: finishing a mini-game pays out, changes needs and is remembered', () => {
  const gs = newPet();
  gs.pet.needs.happiness = 50;
  gs.pet.needs.energy = 80;
  const coins = gs.coins;
  const def = minigames.games.memory_match;
  const r = gs.finishMiniGame('memory_match', 60, T0, () => 0);
  assert.equal(r.stars, 3);
  assert.equal(r.newBest, true);
  assert.ok(r.drop);
  assert.equal(gs.itemCount(r.drop) >= 1, true);
  assert.ok(gs.pet.needs.happiness > 50);
  assert.equal(gs.pet.needs.energy, 80 + def.needs.energy);
  assert.ok(gs.hasMemory('first_minigame'));
  assert.ok(gs.data.player.achievements.game_on);
  const ach = progression.achievements.find((a) => a.id === 'game_on').reward;
  assert.ok(gs.coins >= coins + r.coins + ach);
  assert.equal(gs.player.stats.games, 1);
  assert.equal(gs.player.stats.stars3, 1);
  assert.equal(gs.player.stats['player:minigame'], 1);
});

test('GameState: shop purchases and using items from the bag', () => {
  const gs = newPet();
  gs.data.player.coins = 100;
  const r = gs.buyItem('vitamins', T0);
  assert.equal(r.ok, true);
  assert.equal(gs.itemCount('vitamins'), 1);
  assert.equal(gs.player.stats.bought, 1);
  gs.pet.needs.health = 50;
  assert.equal(gs.useItem('vitamins', T0).used, true);
  assert.equal(gs.pet.needs.health, 60);
  assert.equal(gs.itemCount('vitamins'), 0);
  assert.equal(gs.useItem('vitamins', T0).refused, 'none');
  assert.equal(gs.useItem('carrot', T0).refused, 'unusable');
  gs.data.player.coins = 5;
  assert.equal(gs.buyItem('bubble_wand', T0).reason, 'coins');
});

test('GameState: discoveries and special events earn coins', () => {
  const gs = newPet();
  const c = gs.coins;
  gs.addMemory('evolution', 'Pip evolved!', {}, T0);
  assert.equal(gs.coins - c >= progression.eventRewards.evolution, true);
  assert.ok(gs.data.player.achievements.evolved);
});

test('v4 saves migrate to v5 and keep their coins', () => {
  const storage = new FakeStorage();
  const old = make(storage, 4);
  old.newGame({ creatureId: 'maple_fox', name: 'Rusty', roomId: 'bedroom', spawn: [250, 222], now: T0, personalityId: 'curious' });
  old.data.player = { coins: 123, inventory: { carrot: 2 } };
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.equal(gs.data.player.inventory.carrot, 2);
  assert.ok(gs.coins >= 123);
  assert.deepEqual(Object.keys(gs.data.player).sort(), ['achievements', 'coins', 'daily', 'inventory', 'ledger', 'minigames', 'shop', 'stats']);
  assert.ok(gs.today, 'the first load of the day starts the daily tasks');
});
