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
import bond from '../src/data/bond.json' with { type: 'json' };
import memories from '../src/data/memories.json' with { type: 'json' };
import quests from '../src/data/quests.json' with { type: 'json' };
import weather from '../src/data/weather.json' with { type: 'json' };
import routines from '../src/data/routines.json' with { type: 'json' };
import activities from '../src/data/activities.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { SAVE_VERSION } from '../src/config/constants.js';
import {
  sleepStyleFor, plushIds, favouritePlush, missingPlush, puzzleSeconds, courseSeconds, recordTime, makePainting,
  pickWeighted, birdWeights, bugWeights, catchChance, collect, feederFull, bakeQuality, bakeServings, inSeason,
  birthdayNow, activityOnOffer, hidingSpot, boardWinner, petMove, danceMoves, stackDrop, bubblePoints, clawGrabs,
} from '../src/systems/RoomActivities.js';
import { aOrAn, capitalise } from '../src/core/words.js';

// Room activities (expansion phase 5, ADR-50).
const Data = {
  personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden,
  recipes, tricks, family, behaviors, bond, memories, quests, weather, routines, activities,
  creatures: resolveCreatures(rawCreatures, animationSets, evolution),
};

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});
const T0 = new Date(2026, 11, 21, 10).getTime();
const DAY = 86_400_000;
const start = (personalityId = 'playful', creatureId = 'mochi_kit') => {
  const gs = make();
  gs.newGame({ creatureId, name: 'Pip', personalityId, roomId: 'bedroom', spawn: [250, 222], now: T0 });
  return gs;
};

// ------------------------------------------------------------------ data
test('activity data: every plushie, soap, song, recipe and garden theme is real', () => {
  for (const [creature, id] of Object.entries(activities.plush.byCreature)) {
    assert.ok(rawCreatures[creature] ?? rawCreatures.creatures?.[creature], `${creature} is a creature`);
    assert.ok(items[id] ?? items.items?.[id] ?? food[id] ?? food.food?.[id] ?? start().itemDef(id), `${id} is an item`);
  }
  const gs = start();
  for (const id of plushIds(activities.plush)) assert.ok(gs.itemDef(id)?.icon != null, `${id} has an icon`);
  for (const s of activities.music.songs) assert.ok(['dance', 'calm', 'sleepy'].includes(s.mood), s.id);
  for (const [id, r] of Object.entries(recipes.recipes)) {
    for (const ing of Object.keys(r.needs)) assert.ok(gs.itemDef(ing), `${id}: ${ing}`);
    assert.ok(gs.itemDef(r.makes[0]), `${id} makes a real food`);
    if (r.season) assert.ok(['spring', 'summer', 'autumn', 'winter'].includes(r.season), `${id}: ${r.season}`);
  }
  const themes = Object.entries(activities.gardenThemes).filter(([id]) => id !== '_doc');
  assert.equal(themes.filter(([, t]) => t.price === 0).length, 1, 'one free (original) view');
  // every machine game has a cabinet, and every new mini-game is registered
  for (const [id, g] of Object.entries(minigames.games ?? minigames)) {
    if (!g?.machine) continue;
    assert.ok(Object.values(furniture).some((f) => Object.values(f.actions ?? {}).some((a) => a?.game === id)), `${id} has a piece to play it on`);
  }
});

// ------------------------------------------------------------------ pure rules
test('sleep style: personality, cold weather and a mix', () => {
  const cfg = activities.sleep;
  assert.equal(sleepStyleFor(cfg, { personality: 'lazy', roll: 0 }), 'sleep_sprawl');
  assert.equal(sleepStyleFor(cfg, { personality: 'shy', roll: 0 }), 'sleep_curl');
  assert.equal(sleepStyleFor(cfg, { personality: 'lazy', weather: { kind: 'snow' }, roll: 0 }), cfg.cold, 'snow curls it up');
  for (const roll of [0.7, 0.8, 0.99]) assert.ok(cfg.styles.includes(sleepStyleFor(cfg, { personality: 'playful', roll })));
});

test('plushies: the favourite is its own kind, a missing one is never owned', () => {
  const cfg = activities.plush;
  const all = plushIds(cfg);
  assert.equal(all.length, 8);
  assert.equal(favouritePlush(cfg, all, 'maple_fox'), 'plush_fox');
  assert.equal(missingPlush(cfg, all, 0.5), null);
  const owned = all.slice(0, 6);
  for (const roll of [0, 0.4, 0.99]) assert.ok(!owned.includes(missingPlush(cfg, owned, roll)));
});

test('puzzles and the course get quicker with practice; records keep the best', () => {
  const p = activities.puzzle ?? furniture.puzzle_box.actions.puzzle;
  const course = activities.course;
  if (p?.seconds) assert.ok(puzzleSeconds(p, 10, 'smart') <= puzzleSeconds(p, 0, 'smart'));
  assert.ok(courseSeconds(course, { runs: 10, roll: 0.5 }) <= courseSeconds(course, { runs: 0, roll: 0.5 }));
  assert.ok(courseSeconds(course, { energy: 20, roll: 0.5 }) >= courseSeconds(course, { energy: 100, roll: 0.5 }), 'a tired pet is slower');
  const rec = { best: null };
  assert.equal(recordTime(rec, 9), true);
  assert.equal(recordTime(rec, 11), false);
  assert.equal(rec.best, 9);
});

test('a painting is the same for the same seed and fits its canvas', () => {
  const cfg = activities.painting;
  const a = makePainting(cfg, { seed: 'x1', personality: 'playful', palette: 'day' });
  const b = makePainting(cfg, { seed: 'x1', personality: 'playful', palette: 'day' });
  assert.deepEqual(a, b);
  assert.equal(String(a.cells).length, a.w * a.h);
});

test('birds and bugs: weights follow the season and time; a book counts each kind once', () => {
  const cfg = activities.birds;
  const night = birdWeights(cfg, { season: 'winter', phase: 'night' });
  assert.deepEqual(night.filter(([, n]) => n > 0).map(([id]) => id), ['owl'], 'only the owl at night');
  assert.ok(birdWeights(cfg, { season: 'spring', phase: 'day' }).filter(([, n]) => n > 0).length >= 3);
  assert.equal(pickWeighted([['a', 1], ['b', 3]], 0), 'a');
  assert.equal(pickWeighted([['a', 1], ['b', 3]], 0.99), 'b');
  const rain = bugWeights(activities.bugs, { season: 'summer', phase: 'day', weather: 'rain' });
  assert.ok(rain.length > 0);
  for (const id of Object.keys(activities.bugs.species)) {
    const c = catchChance(activities.bugs, id, { personality: 'playful' });
    assert.ok(c > 0 && c <= 1, id);
  }
  const book = {};
  assert.equal(collect(book, 'robin'), true);
  assert.equal(collect(book, 'robin'), false);
  assert.equal(feederFull({ filledAt: T0 }, 3, T0 + 3600_000), true);
  assert.equal(feederFull({ filledAt: T0 }, 3, T0 + 4 * 3600_000), false);
  assert.equal(feederFull({}, 3, T0), false);
});

test('baking: the timing decides the quality and the servings', () => {
  const cfg = recipes.bake;
  assert.equal(bakeQuality(cfg, (cfg.perfect[0] + cfg.perfect[1]) / 2), 'perfect');
  assert.equal(bakeQuality(cfg, cfg.good[0]), 'good');
  assert.equal(bakeQuality(cfg, 0), 'raw');
  assert.equal(bakeQuality(cfg, 1), 'burnt');
  assert.equal(bakeServings(cfg, 3, 'perfect'), 3 + cfg.perfectBonus);
  assert.equal(bakeServings(cfg, 3, 'good'), 3);
  assert.equal(bakeServings(cfg, 3, 'burnt'), 2);
  assert.equal(bakeServings(cfg, 1, 'raw'), 1, 'always at least one');
  assert.equal(inSeason(recipes.recipes.blossom_buns, 'spring'), true);
  assert.equal(inSeason(recipes.recipes.blossom_buns, 'winter'), false);
  assert.equal(inSeason(recipes.recipes.star_cookies, 'winter'), true);
});

test('weather activities are offered only in their weather and time of day', () => {
  assert.equal(activityOnOffer({ weather: ['rain'] }, { weather: 'clear', phase: 'day' }), false);
  assert.equal(activityOnOffer({ weather: ['rain'] }, { weather: 'rain', phase: 'day' }), true);
  assert.equal(activityOnOffer({ phases: ['day'] }, { weather: 'clear', phase: 'night' }), false);
  assert.equal(activityOnOffer({}, { weather: 'snow', phase: 'night' }), true);
  for (const room of Object.values(rooms)) for (const a of room.activities ?? []) {
    for (const k of a.weather ?? []) assert.ok(weather.kinds[k], `${a.id}: ${k}`);
  }
});

test('hide and seek picks a big piece to hide behind', () => {
  const pieces = [{ id: 'a', def: { hideBehind: true } }, { id: 'b', def: {} }, { id: 'c', hideBehind: true }];
  for (const roll of [0, 0.5, 0.99]) assert.ok(['a', 'c'].includes(hidingSpot(pieces, roll).id));
  assert.equal(hidingSpot([{ id: 'b', def: {} }], 0.5), null);
});

test('three in a row: wins are found and a clever pet blocks you', () => {
  assert.equal(boardWinner(['X', 'X', 'X', null, null, null, null, null, null]), 'X');
  assert.equal(boardWinner(['O', 'X', 'X', 'O', 'X', null, 'O', null, null]), 'O');
  assert.equal(boardWinner(['O', 'X', 'O', 'X', 'X', 'O', 'X', 'O', 'X']), 'draw');
  assert.equal(boardWinner(Array(9).fill(null)), null);
  // X threatens the top row: a smart pet takes the last square
  assert.equal(petMove(['X', 'X', null, null, 'O', null, null, null, null], 1, () => 0.99), 2);
  // and it wins when it can
  assert.equal(petMove(['X', 'X', null, 'O', 'O', null, 'X', null, null], 1, () => 0.99), 5);
});

test('dance moves, snack stacking, bubbles and the claw', () => {
  const moves = danceMoves(7, 5);
  assert.deepEqual(moves, danceMoves(7, 5));
  assert.equal(moves.length, 5);
  assert.ok(moves.every((m) => m >= 0 && m < 4));
  const top = { x: 100, w: 60 };
  assert.equal(stackDrop(top, { x: 200, w: 60 }), null, 'a miss');
  const part = stackDrop(top, { x: 120, w: 60 });
  assert.deepEqual([part.x, part.w], [120, 40]);
  assert.equal(stackDrop(top, { x: 101, w: 60 }).perfect, true, 'within a pixel or two is perfect');
  assert.equal(bubblePoints('bubble_gold'), 3);
  assert.ok(bubblePoints('bubble_soap') < 0);
  assert.equal(clawGrabs(100, 100, 12, 0.99), true, 'dead centre always holds');
  assert.equal(clawGrabs(100, 140, 12, 0), false, 'too far away');
});

// ------------------------------------------------------------------ the game state
test('an old save (version 12) gets activity records for every pet and the player', () => {
  const storage = new FakeStorage();
  const old = make(storage, 12);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'lazy', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  delete old.pet.activity;
  delete old.data.player.activity;
  old.data.family = [{ ...structuredClone(old.pet), uid: 'pet_2', name: 'Bo' }];
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.equal(gs.data.pet.activity.puzzle.solves, 0);
  assert.equal(gs.data.family[0].activity.wetUntil, 0);
  assert.ok(gs.data.player.activity.claw);
  assert.deepEqual(gs.plushies, []);
  assert.equal(gs.gardenTheme, 'meadow');
  assert.ok(SAVE_VERSION >= 13);
});

test('the claw machine: the caught plushie, once a day; one you have pays coins', () => {
  const gs = start();
  const r = gs.clawPrize('plush_fox', T0);
  assert.deepEqual(r, { plush: 'plush_fox' });
  assert.ok(gs.plushies.includes('plush_fox'));
  assert.ok(gs.hasMemory('plush_won'));
  assert.deepEqual(gs.clawPrize('plush_bun', T0 + 1000), { already: true }, 'one prize a day');
  const coins = gs.coins;
  const next = gs.clawPrize('plush_fox', T0 + DAY);
  assert.equal(next.owned, 'plush_fox');
  assert.equal(gs.coins - coins, activities.plush.allOwnedCoins);
  // (an older caller without a catch gets a missing one)
  const any = gs.clawPrize(null, T0 + 2 * DAY, 0);
  assert.ok(any.plush && any.plush !== 'plush_fox');
});

test('digging can turn up a missing plushie', () => {
  const gs = start();
  const later = T0 + 60 * 60_000;
  gs.tickGarden(later);
  assert.ok(gs.garden.spots.length >= 2, 'dig spots to try');
  const out = gs.digSpot(gs.garden.spots[0].id, { now: later, plushRoll: 0 });
  assert.ok(out.plush, 'a plushie under the soil');
  assert.ok(gs.plushies.includes(out.plush));
  assert.ok(gs.hasMemory('plush_dug'));
  const none = gs.digSpot(gs.garden.spots[0].id, { now: later, plushRoll: 0.99 });
  assert.equal(none.plush, undefined, 'usually just the normal find');
});

test('baking makes more when perfect, and the oven shows only bakes in season', () => {
  const gs = start();
  const r = recipes.recipes.star_cookies;
  for (const [id, n] of Object.entries(r.needs)) gs.addItem(id, n * 2);
  const a = gs.bake('star_cookies', 'perfect', T0);
  assert.equal(a.servings ?? gs.itemCount('star_cookies'), r.makes[1] + recipes.bake.perfectBonus);
  assert.ok(gs.hasMemory('first_bake'));
  gs.bake('star_cookies', 'burnt', T0 + 1000);
  assert.equal(gs.itemCount('star_cookies'), r.makes[1] + recipes.bake.perfectBonus + r.makes[1] - 1);
  assert.equal(gs.bake('not_a_recipe', 'good', T0), null);
  assert.ok(gs.bakes.every((b) => b.bake));
  assert.ok(gs.recipes.every((b) => !b.bake), 'the stove menu has no oven bakes');
  assert.ok(gs.bakes.every((b) => inSeason(recipes.recipes[b.id], gs.season)));
});

test('a birthday cake right after a birthday is a party, once per birthday', () => {
  const gs = start();
  gs.pet.bornAt = T0 - 7 * DAY;
  gs.pet.birthdays = [7];
  const coins = gs.coins;
  const p = gs.birthdayParty(T0 + 1000);
  assert.ok(p);
  assert.equal(gs.coins - coins, activities.birthday.coins);
  assert.ok(gs.hasMemory('birthday_party'));
  assert.equal(gs.birthdayParty(T0 + 2000), null, 'only once');
  assert.equal(birthdayNow(gs.pet, activities.birthday.days, T0 + 5 * DAY), false, 'too long after');
});

test('garden views: a new one is bought once, the free one costs nothing', () => {
  const gs = start();
  gs.player.coins = 200;
  assert.equal(gs.setGardenTheme('seaside', T0), true);
  assert.equal(gs.coins, 200 - activities.gardenThemes.seaside.price);
  assert.equal(gs.gardenTheme, 'seaside');
  assert.equal(gs.setGardenTheme('mountains', T0), false, 'not enough coins');
  assert.equal(gs.gardenTheme, 'seaside');
  assert.equal(gs.setGardenTheme('meadow', T0), true);
  const left = gs.coins;
  assert.equal(gs.setGardenTheme('seaside', T0), true, 'owned: free to switch back');
  assert.equal(gs.coins, left);
  assert.equal(gs.setGardenTheme('nope', T0), false);
});

test('wet fur dries off; the nightlight remembers its colour', () => {
  const gs = start();
  gs.makeWet(T0);
  assert.equal(gs.isWet(T0 + 1000), true);
  assert.equal(gs.isWet(T0 + (activities.wet.minutes + 1) * 60_000), false);
  gs.makeWet(T0);
  gs.dryOff(T0 + 1000);
  assert.equal(gs.isWet(T0 + 2000), false);
  gs.setNightlight('ocean');
  assert.deepEqual([gs.nightlight.on, gs.nightlight.color], [true, 'ocean']);
  gs.setNightlight(null);
  assert.deepEqual([gs.nightlight.on, gs.nightlight.color], [false, 'ocean']);
});

test('words: a or an, and capitals', () => {
  assert.equal(aOrAn('Owl'), 'an owl');
  assert.equal(aOrAn('robin'), 'a robin');
  assert.equal(capitalise('an owl'), 'An owl');
});
