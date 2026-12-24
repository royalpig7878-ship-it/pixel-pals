// The garden, cooking, tricks, outfits, muddy paws and the two later mini-games (save v7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import rooms from '../src/data/rooms.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import surfaces from '../src/data/surfaces.json' with { type: 'json' };
import shop from '../src/data/shop.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import needs from '../src/data/needs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import evolution from '../src/data/evolution.json' with { type: 'json' };
import personalities from '../src/data/personalities.json' with { type: 'json' };
import eggs from '../src/data/eggs.json' with { type: 'json' };
import food from '../src/data/food.json' with { type: 'json' };
import items from '../src/data/items.json' with { type: 'json' };
import preferences from '../src/data/preferences.json' with { type: 'json' };
import progression from '../src/data/progression.json' with { type: 'json' };
import minigames from '../src/data/minigames.json' with { type: 'json' };
import garden from '../src/data/garden.json' with { type: 'json' };
import recipes from '../src/data/recipes.json' with { type: 'json' };
import tricks from '../src/data/tricks.json' with { type: 'json' };
import petAnchors from '../src/data/pet-anchors.json' with { type: 'json' };
import bond from '../src/data/bond.json' with { type: 'json' };
import { resolveCreatures } from '../src/data/resolve.js';
import { ANIM_STATES } from '../src/systems/AnimationStateMachine.js';
import { createGardenRecord, plant, water, harvest, plotView, growSpots, removeSpot, rollDig, STAGES } from '../src/systems/GardenSystem.js';
import { addNewContent, defaultItems, effectiveRoom, placementProblem, findSpot } from '../src/systems/LayoutSystem.js';
import { findRoute } from '../src/systems/HomeNavigation.js';
import { treasureIsland, stepsToChest } from '../src/systems/MiniGameSystem.js';
import { itemDef } from '../src/systems/InventorySystem.js';
import { nextStageInfo } from '../src/systems/EvolutionSystem.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SAVE_VERSION, EVENTS } from '../src/config/constants.js';
import { FOOD_ICON_ORDER } from '../tools/art/food.mjs';
import { ACCESSORY_ORDER } from '../tools/art/accessories.mjs';
import { CROP_ORDER } from '../tools/art/garden.mjs';

const resolved = resolveCreatures(creatures, animationSets, evolution);
const content = { needs, creatures: resolved, personalities, eggs, food, items, evolution, preferences, shop, progression, minigames, rooms, furniture, surfaces, garden, recipes, tricks };
const T0 = new Date(2026, 5, 1, 12).getTime();
const MIN = 60_000;

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), raw: m };
}
const store = (storage = memoryStorage()) =>
  new GameStateStore().init({ saveSystem: new SaveSystem({ storage, key: 'k', version: SAVE_VERSION, migrations: MIGRATIONS }), content });
function newGame(storage) {
  const gs = store(storage);
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  return gs;
}

// ------------------------------------------------------------------ data
test('garden data: crops, finds and treasures point at real things', () => {
  for (const [id, c] of Object.entries(garden.crops)) {
    assert.equal(CROP_ORDER[c.row], id, `${id}: row`);
    assert.equal(itemDef(content, c.seed)?.category, 'seed', id);
    assert.ok(food.foods[c.yields.item] && c.yields.min >= 1 && c.yields.max >= c.yields.min, id);
    assert.ok(shop.stock[c.seed] || Object.values(garden.finds).some((f) => f.pool[c.seed]) || garden.digSeeds[c.seed], `${c.seed} can be had`);
  }
  for (const pool of [garden.digSeeds, garden.digFoods, ...Object.values(garden.finds).map((f) => f.pool), garden.starterSeeds]) {
    for (const id of Object.keys(pool)) assert.ok(itemDef(content, id), id);
  }
  for (const id of garden.special) assert.ok(itemDef(content, id) && !shop.stock[id], `${id}: special items are not for sale`);
  for (const [id, t] of Object.entries(garden.treasures)) {
    assert.ok(FOOD_ICON_ORDER[t.icon] && t.name && t.description && garden.rarities[t.rarity], id);
  }
  for (const r of Object.keys(garden.rarities)) assert.ok(Object.values(garden.treasures).some((t) => t.rarity === r), r);
});

test('recipes use things the player can get and make real dishes', () => {
  const grown = new Set(Object.values(garden.crops).map((c) => c.yields.item));
  for (const [id, r] of Object.entries(recipes.recipes)) {
    assert.ok(food.foods[r.makes[0]] && r.makes[1] >= 1, id);
    for (const i of Object.keys(r.needs)) {
      const def = itemDef(content, i);
      assert.ok(def && (def.staple || shop.stock[i] || grown.has(i)), `${id}: ${i}`);
    }
  }
});

test('tricks: steps the BehaviorSystem can play, prerequisites without loops', () => {
  const fx = assets.frameNames.fx;
  for (const [id, t] of Object.entries(tricks.tricks)) {
    assert.ok(t.steps.length && t.name && t.description, id);
    for (const s of t.steps) {
      assert.ok(['anim', 'once', 'spin', 'lift', 'roll', 'squash', 'emote', 'fx'].some((k) => s[k]), `${id}: ${JSON.stringify(s)}`);
      if (s.anim) assert.ok(ANIM_STATES[s.anim]?.loop && s.ms, id);
      if (s.once) assert.ok(ANIM_STATES[s.once] && !ANIM_STATES[s.once].loop, id);
      if (s.fx) assert.ok(fx.includes(s.fx), id);
      if (s.lift || s.roll || s.squash) assert.ok(s.ms, id);
    }
    for (const r of t.requires ?? []) assert.ok(tricks.tricks[r].order < t.order, `${id} needs ${r}`);
  }
});

test('accessories: art, slot and a way to get each one', () => {
  for (const [id, d] of Object.entries(items.items).filter(([, i]) => i.category === 'accessory')) {
    assert.equal(ACCESSORY_ORDER[d.frame], id, `${id}: frame`);
    assert.ok(items.slots[d.slot], id);
    assert.ok(FOOD_ICON_ORDER[d.icon], id);
    const bondGift = bond.levels.some((l) => l.gift === id);
    assert.equal(!!d.bondGift, bondGift, `${id}: bondGift flag`);
    assert.ok(shop.stock[id] || garden.special.includes(id) || bondGift || d.prize, `${id}: nowhere to be found`);
    if (bondGift) assert.ok(!shop.stock[id], `${id}: a bond gift can't be bought`);
  }
});

test('pet anchors cover every frame of every creature sheet', () => {
  const sheets = Object.values(resolved).flatMap((c) => Object.values(c.sprites).map((s) => ({ ...s, animations: c.animations })));
  assert.ok(sheets.length > 50);
  for (const { key: k, frameWidth: w, animations } of sheets) {
    const set = petAnchors.sets[petAnchors.sheets[k]];
    assert.ok(set, `${k}: no anchors, run npm run assets`);
    for (const a of Object.values(animations)) assert.ok(set[a.row]?.length >= a.frames, `${k}: row ${a.row}`);
    for (const row of set) {
      for (const a of row) assert.ok(a.length === 5 && a.every((n) => n >= -4 && n <= w + 4), `${k}: ${a}`);
    }
  }
});

// ------------------------------------------------------------------ garden
test('crops: watered soil grows at full speed, dry soil slower, and nothing dies', () => {
  const g = createGardenRecord(garden, T0);
  assert.equal(plant(garden, g, 0, 'carrot_seeds', T0), true);
  assert.equal(plant(garden, g, 0, 'carrot_seeds', T0), false, 'taken');
  assert.equal(plant(garden, g, 1, 'apple', T0), false, 'not a seed');
  const need = garden.crops.carrot.growMinutes;
  assert.equal(plotView(garden, g.plots[0], T0).stage, 0);
  assert.equal(plotView(garden, g.plots[0], T0).minutesLeft, Math.ceil(need / garden.drySpeed));
  assert.equal(water(garden, g, 0, T0), true);
  assert.equal(water(garden, g, 0, T0 + MIN), false, 'still wet');
  assert.equal(plotView(garden, g.plots[0], T0).minutesLeft, need);
  const half = plotView(garden, g.plots[0], T0 + (need / 2) * MIN);
  assert.ok(Math.abs(half.progress - 0.5) < 1e-9 && half.wet && !half.ripe);
  assert.equal(harvest(garden, g, 0, T0 + (need / 2) * MIN), null);
  const ripe = plotView(garden, g.plots[0], T0 + need * MIN);
  assert.ok(ripe.ripe && ripe.stage === STAGES - 1 && ripe.minutesLeft === 0);
  const got = harvest(garden, g, 0, T0 + 400 * 24 * 60 * MIN, () => 0.99);
  assert.deepEqual(got, { crop: 'carrot', item: 'carrot', count: garden.crops.carrot.yields.max });
  assert.equal(g.plots[0], null);
});

test('dig spots: a few at a time, a new one a while after digging', () => {
  const g = createGardenRecord(garden, T0);
  const far = T0 + 10 * 24 * 60 * MIN;
  growSpots(garden, g, far);
  assert.equal(g.spots.length, garden.spots.max);
  assert.equal(new Set(g.spots.map((s) => s.id)).size, garden.spots.max);
  assert.equal(removeSpot(garden, g, g.spots[0].id, far), true);
  assert.equal(removeSpot(garden, g, 'nope', far), false);
  assert.equal(growSpots(garden, g, far + MIN), 0, 'no spot right away');
  assert.equal(growSpots(garden, g, far + garden.spots.everyMinutes * MIN), 1);
});

test('digging: the first find is a treasure, special items come only once', () => {
  for (let i = 0; i < 20; i++) assert.equal(rollDig(garden, { first: true }).type, 'treasure');
  const special = { ...garden, dig: { special: 1 } };
  assert.deepEqual(rollDig(special, {}), { type: 'special', id: garden.special[0] });
  assert.equal(rollDig(special, { owns: () => true }).type, 'treasure');
});

test('GameState garden: plant, water, harvest, dig, all saved', () => {
  const storage = memoryStorage();
  const gs = newGame(storage);
  const seeds = gs.itemCount('carrot_seeds');
  assert.ok(seeds > 0, 'a new game comes with seeds');
  assert.equal(gs.tendGarden('plant', { plot: 0, seed: 'carrot_seeds' }, T0).count, 1);
  assert.equal(gs.itemCount('carrot_seeds'), seeds - 1);
  assert.equal(gs.tendGarden('plant', { plot: 1, seed: 'moonflower_seeds' }, T0).count, 0, 'no such seeds in the bag');
  assert.equal(gs.tendGarden('water', {}, T0).count, 1);
  const later = T0 + 30 * MIN;
  const carrots = gs.itemCount('carrot');
  const res = gs.tendGarden('harvest', {}, later);
  assert.ok(res.items.carrot >= 2 && gs.itemCount('carrot') === carrots + res.items.carrot);
  assert.ok(gs.hasMemory('first_harvest'));
  gs.tickGarden(later);
  const find = gs.digSpot(gs.garden.spots[0].id, { now: later });
  assert.ok(find.isNew && gs.collection[find.id] === 1 && gs.hasMemory('treasure'));
  assert.equal(gs.digSpot('gone'), null);
  gs.save(later);
  const again = store(storage);
  again.load(later);
  assert.deepEqual(again.collection, gs.collection);
  assert.equal(again.garden.spots.length, gs.garden.spots.length);
});

test('the tree drops something, then needs a rest', () => {
  const gs = newGame();
  const id = gs.findAt('tree', T0);
  assert.ok(garden.finds.tree.pool[id]);
  assert.equal(gs.findAt('tree', T0 + MIN), null);
  assert.ok(gs.findAt('tree', T0 + garden.finds.tree.cooldownMinutes * MIN));
  assert.equal(gs.findAt('nowhere', T0), null);
});

// ------------------------------------------------------------------ mud
test('muddy paws leave prints once, a wash prevents them, wiping counts', () => {
  const gs = newGame();
  const steps = Array.from({ length: 6 }, (_, i) => ({ x: 100 + i * 5, y: 200, flip: i % 2 === 1 }));
  assert.equal(gs.leavePrints('playroom', steps), 0, 'clean paws');
  gs.addMud(4);
  assert.equal(gs.leavePrints('playroom', steps), 4);
  assert.deepEqual(gs.messyRooms, ['playroom']);
  assert.equal(gs.leavePrints('kitchen', steps), 0, 'the mud is used up');
  gs.addMud(50);
  gs.leavePrints('playroom', steps);
  assert.equal(gs.roomState('playroom').prints.length, garden.mess.maxPrints, 'never more than a few');
  gs.washMud();
  assert.equal(gs.leavePrints('kitchen', steps), 0);
  const seen = [];
  gs.events.on(EVENTS.PRINTS_CHANGED, (id) => seen.push(id));
  assert.equal(gs.wipePrints('playroom', 0), 1);
  assert.equal(gs.wipePrints('playroom'), garden.mess.maxPrints - 1);
  assert.equal(gs.wipePrints('playroom'), 0);
  assert.deepEqual(seen, ['playroom', 'playroom']);
  assert.deepEqual(gs.messyRooms, []);
});

// ------------------------------------------------------------------ cooking
test('cooking needs every ingredient and uses them up', () => {
  const gs = newGame();
  gs.player.inventory = { carrot: 1 };
  const soup = () => gs.recipes.find((r) => r.id === 'veggie_soup');
  assert.equal(soup().ready, false);
  assert.equal(gs.cook('veggie_soup', T0), null);
  assert.equal(gs.itemCount('carrot'), 1, 'nothing lost');
  gs.addItem('tomato', 1);
  assert.equal(soup().ready, true);
  const dish = gs.cook('veggie_soup', T0);
  assert.equal(dish.count, 2);
  assert.equal(gs.itemCount('veggie_soup'), 2);
  assert.equal(gs.itemCount('carrot') + gs.itemCount('tomato'), 0);
  assert.equal(gs.player.stats.cooked, 1);
  assert.equal(gs.cook('nonsense', T0), null);
});

// ------------------------------------------------------------------ tricks
test('training: lessons add up, a daily limit, prerequisites, then the trick is known', () => {
  const gs = newGame();
  assert.equal(gs.cannotTrain('backflip', T0), 'locked');
  assert.equal(gs.cannotTrain('nope', T0), 'unknown');
  let day = 0, last = null, lessons = 0;
  while (!last?.learned && lessons < 30) {
    const now = T0 + day * 24 * 60 * MIN;
    if (gs.cannotTrain('sit', now) === 'enough') { day += 1; continue; }
    last = gs.teachTrick('sit', now);
    lessons += 1;
    assert.ok(last.gain >= 5);
  }
  assert.ok(last.learned && lessons >= 3 && lessons <= 12, `${lessons} lessons`);
  assert.deepEqual(gs.learnedTricks, ['sit']);
  assert.equal(gs.teachTrick('sit', T0), null);
  assert.ok(gs.hasMemory('trick'));
});

test('a day has only so many lessons; only the first show of the day pays', () => {
  const gs = newGame();
  for (let i = 0; i < tricks.lessonsPerDay; i++) {
    const open = gs.tricks.find((t) => !t.learned && !t.locked);
    assert.ok(gs.teachTrick(open.id, T0));
  }
  const open = gs.tricks.find((t) => !t.learned && !t.locked);
  assert.equal(gs.cannotTrain(open.id, T0), 'enough');
  assert.equal(gs.teachTrick(open.id, T0), null);
  const coins = gs.finishShow(T0).coins;
  assert.equal(coins, gs.learnedTricks.length * tricks.show.coinsPerTrick);
  assert.equal(gs.finishShow(T0).coins, 0);
});

// ------------------------------------------------------------------ outfits
test('outfits: only owned things, one per slot, off again', () => {
  const gs = newGame();
  const heads = Object.keys(items.items).filter((id) => items.items[id].slot === 'head');
  assert.deepEqual(gs.toggleWear(heads[0]), { ok: false });
  gs.addItem(heads[0], 1);
  gs.addItem(heads[1], 1);
  const seen = [];
  gs.events.on(EVENTS.OUTFIT_CHANGED, (o) => seen.push(o.head));
  assert.equal(gs.toggleWear(heads[0]).isNew, true);
  gs.toggleWear(heads[1]);
  assert.equal(gs.outfit.head, heads[1]);
  assert.equal(gs.toggleWear(heads[1]).on, false);
  assert.equal(gs.outfit.head, null);
  assert.deepEqual(seen, [heads[0], heads[1], null]);
  assert.equal(gs.toggleWear('apple').ok, false);
});

// ------------------------------------------------------------------ rooms and saves
test('garden pieces stay outside, wall pieces inside, fences and lawns in the garden', () => {
  const gs = newGame();
  const at = { x: 240, y: 200 };
  assert.equal(placementProblem(rooms.bedroom, furniture, [], { uid: '?', id: 'tree_apple', ...at }), 'outside');
  assert.equal(findSpot(rooms.kitchen, furniture, rooms.kitchen.furniture, 'garden_pond', at), null);
  assert.ok(gs.fitsRoom('garden', 'fence_hedge') && !gs.fitsRoom('bedroom', 'fence_hedge'));
  assert.ok(!gs.fitsRoom('garden', 'wallpaper_space') && gs.fitsRoom('bedroom', 'wallpaper_space'));
  gs.addItem('fence_hedge', 1);
  assert.equal(gs.setSurface('bedroom', 'fence_hedge').ok, false);
  assert.equal(gs.setSurface('garden', 'fence_hedge').ok, true);
  assert.equal(gs.rooms.garden.surfaces.wainscot.texture, surfaces.panel.fence_hedge.texture);
});

test('every garden piece that is not in the default garden can be bought', () => {
  const placed = new Set(rooms.garden.furniture.map((p) => p.id));
  for (const [id, f] of Object.entries(furniture)) {
    if (f.outdoor === 'only' && f.category !== 'door') assert.ok(placed.has(id) || shop.stock[id], id);
  }
});

test('v6 saves: the rearranged rooms get the new furniture, the rest looks as before', () => {
  const storage = memoryStorage();
  const gs = newGame(storage);
  gs.storeFurniture('bathroom', 'bathroom_mat');
  gs.save(T0);
  // make it an old save again
  const raw = JSON.parse([...storage.raw.values()][0]);
  const data = raw.data ?? raw;
  raw.version = 6;
  if (data.version !== undefined) data.version = 6;
  for (const l of Object.values(data.home.layouts)) l.items = l.items?.filter((p) => !rooms.bathroom.furniture.find((d) => d.uid === p.uid)?.since);
  delete data.home.garden;
  delete data.home.contentVersion;
  delete data.player.collection;
  delete data.player.worn;
  for (const id of Object.keys(garden.starterSeeds)) delete data.player.inventory[id];
  for (const k of ['outfit', 'tricks', 'training', 'mud']) delete data.pet[k];
  for (const k of storage.raw.keys()) storage.raw.set(k, JSON.stringify(raw));

  const now = store(storage);
  assert.ok(now.load(T0 + MIN));
  const bath = now.rooms.bathroom.furniture.map((p) => p.uid);
  assert.ok(bath.includes('bathroom_shower') && bath.includes('bathroom_mop'));
  assert.ok(!bath.includes('bathroom_mat'), 'what was put away stays away');
  assert.deepEqual(now.outfit, { head: null, face: null, neck: null });
  assert.deepEqual(now.learnedTricks, []);
  assert.equal(now.itemCount('carrot_seeds'), garden.starterSeeds.carrot_seeds);
  assert.ok(findRoute(now.rooms, 'bedroom', 'garden').length > 0);
  assert.ok(now.pet.name === 'Pip');
});

test('new furniture never lands on top of the old', () => {
  for (const id of ['bathroom', 'playroom']) {
    const layouts = { [id]: { items: defaultItems({ furniture: rooms[id].furniture.filter((p) => !p.since) }) } };
    const stored = addNewContent(rooms, furniture, layouts, 6);
    assert.deepEqual(stored, []);
    const room = effectiveRoom(rooms, furniture, surfaces, id, layouts[id]);
    for (const p of room.furniture.filter((f) => !f.door)) {
      assert.equal(placementProblem(rooms[id], furniture, room.furniture.filter((o) => o !== p), p), null, p.uid);
    }
  }
});

// ------------------------------------------------------------------ mini-games
test('treasure hunt: chests apart from each other, numbers are steps', () => {
  const { cols, rows, chests } = minigames.games.treasure_hunt;
  for (let i = 0; i < 200; i++) {
    const c = treasureIsland(cols, rows, chests);
    assert.equal(c.length, chests);
    assert.ok(c.every((n) => n >= 0 && n < cols * rows));
    assert.ok(stepsToChest(cols, c[0], [c[1]]) > 1);
  }
  assert.equal(stepsToChest(8, 0, [10]), 3);
  assert.equal(stepsToChest(8, 7, [8]), 8, 'rows do not wrap');
  assert.equal(stepsToChest(8, 0, []), Infinity);
});

test('every mini-game in the data has a class in the scene', () => {
  const src = fs.readFileSync(new URL('../src/scenes/MiniGameScene.js', import.meta.url), 'utf8');
  for (const id of Object.keys(minigames.games)) assert.ok(src.includes(`${id}:`), id);
});

// ------------------------------------------------------------------ special items, growth, toys, save files
test('special items: icons, shop and what they do', () => {
  for (const [id, def] of Object.entries(items.items).filter(([, d]) => d.category === 'special')) {
    assert.equal(FOOD_ICON_ORDER[def.icon], id, `${id}: icon`);
    // (the mystery egg is only ever dug up)
    if (!def.found) assert.ok(shop.stock[id]?.price > 0 && shop.stock[id].tab === 'special', id);
  }
  const gs = newGame();
  for (const id of ['treasure_map', 'plant_food', 'crystal_ball']) gs.addItem(id, 1);
  // plant food: nothing is used up while nothing grows
  assert.equal(gs.useItem('plant_food', T0).refused, 'nothing');
  assert.equal(gs.itemCount('plant_food'), 1);
  gs.tendGarden('plant', { plot: 0, seed: 'carrot_seeds' }, T0);
  assert.equal(gs.useItem('plant_food', T0 + MIN).count, 1);
  assert.equal(gs.plots(T0 + MIN)[0].ripe, true);
  assert.equal(gs.itemCount('plant_food'), 0);
  // the map fills the garden with spots, then has nothing to add
  const map = gs.useItem('treasure_map', T0 + MIN);
  assert.ok(map.count > 0);
  assert.equal(gs.garden.spots.length, garden.spots.max);
  gs.addItem('treasure_map', 1);
  assert.equal(gs.useItem('treasure_map', T0 + MIN).refused, 'nothing');
  assert.equal(gs.itemCount('treasure_map'), 1);
});

test('crystal ball: clues until the whole personality is known', () => {
  const gs = newGame();
  gs.addItem('crystal_ball', 40);
  let used = 0;
  while (!gs.useItem('crystal_ball', T0 + used).refused) used += 1;
  assert.ok(gs.pet.personality.revealed && gs.pet.personality.secondaryRevealed);
  assert.equal(used, 3, 'the hint, the trait, the second trait');
  assert.equal(gs.itemCount('crystal_ball'), 40 - used);
});

test('good food brings the next life stage closer, up to a daily limit', () => {
  const gs = newGame();
  const before = nextStageInfo(gs.creature, gs.pet, T0).inHours;
  gs.addItem('veggie_soup', 30);
  gs.pet.needs.hunger = 10;
  assert.equal(gs.feed('veggie_soup', T0).growth, 15);
  assert.ok(Math.abs(before - nextStageInfo(gs.creature, gs.pet, T0).inHours - 0.25) < 1e-6);
  for (let i = 0; i < 12; i++) { gs.pet.needs.hunger = 10; gs.feed('veggie_soup', T0 + i); }
  assert.equal(gs.pet.growth.minutes, food.growth.dailyMaxMinutes);
  gs.pet.needs.hunger = 10;
  assert.equal(gs.feed('veggie_soup', T0 + 24 * 60 * MIN).growth, 15, 'a new day');
  const plain = newGame();
  plain.pet.needs.hunger = 10;
  assert.equal(plain.feed('kibble', T0).growth, 0);
  assert.equal(gs.pet.bornAt, T0, 'birthdays keep following real time');
});

test('the toy it plays with most becomes its favourite', () => {
  const gs = newGame();
  const play = (id, n) => { for (let i = 0; i < n; i++) gs.applyActivity(id, { happiness: 1 }, { kind: 'toys', now: T0 + i }); };
  play('wand', preferences.favoriteToy.plays - 1);
  play('forage', 10);
  assert.equal(gs.pet.preferences.favoriteToy, undefined);
  play('toy:bubble_wand', preferences.favoriteToy.plays);
  assert.equal(gs.pet.preferences.favoriteToy, 'bubble_wand');
  assert.ok(gs.data.memories.some((m) => m.type === 'favorite_toy'));
  play('wand', 9);
  assert.equal(gs.pet.preferences.favoriteToy, 'bubble_wand', 'it stays the favourite');
});

test('save files move a pet to another device and refuse anything else', () => {
  const a = newGame();
  a.addItem('crown', 1);
  const text = a.exportSave(T0);
  const b = store();
  assert.equal(b.importSave(text, T0).ok, true);
  assert.equal(b.load(T0).ok, true);
  assert.equal(b.pet.name, 'Pip');
  assert.equal(b.itemCount('crown'), 1);
  const c = newGame();
  c.save(T0);
  for (const bad of ['', 'hello', null, btoa('{"version":7,"data":{"pet":{"creatureId":"nope"}}}'), btoa('{"version":99,"data":{}}')]) {
    assert.equal(c.importSave(bad, T0).ok, false);
  }
  assert.equal(c.load(T0).ok, true);
  assert.equal(c.pet.name, 'Pip', 'the old save is untouched');
});
