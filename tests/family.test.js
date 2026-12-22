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
import { restNeeds, nextRoom, roam, spread, swapPet, allPets, recordInBook, bookProgress, seededRandom, eggsWith } from '../src/systems/FamilySystem.js';
import { statValue, pickDailyTasks } from '../src/systems/ProgressionSystem.js';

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

test('a second egg changes nothing for the first pet, and both live on', () => {
  const storage = new FakeStorage();
  const gs = home(storage);
  gs.player.coins = 5;
  const pip = gs.pet;
  const before = structuredClone(gs.inventory);
  assert.equal(gs.eggPrice('cosmic_egg'), 0); // the first one is a present
  assert.equal(gs.addEgg({ eggType: 'meadow_egg', now: T0 }).ok, true);
  assert.equal(gs.pet, pip);
  assert.equal(gs.eggOnly, false);
  assert.equal(gs.egg.room, 'bedroom');
  assert.equal(gs.addEgg({ eggType: 'meadow_egg', now: T0 }).reason, 'egg'); // one nest, one egg
  gs.debugFinishEgg(T0);
  const bean = gs.hatch({ name: 'Bean', spawn: [250, 228], now: T0 });
  assert.equal(gs.pet, bean); // the baby gets the attention
  assert.deepEqual(gs.family, [pip]);
  assert.deepEqual(gs.inventory, before);
  assert.deepEqual(gs.pets.map((p) => p.name).sort(), ['Bean', 'Pip']);

  const again = make(storage);
  assert.equal(again.load(T0 + 1000).ok, true);
  assert.equal(again.pet.name, 'Bean');
  assert.equal(again.family[0].uid, pip.uid);
});

test('later eggs cost coins by rarity and are refused without them', () => {
  const gs = home();
  hatchAnother(gs, 'Bean');
  gs.player.coins = 79;
  assert.equal(gs.eggPrice('meadow_egg'), 80);
  assert.ok(gs.eggPrice('cosmic_egg') > gs.eggPrice('ember_egg'));
  assert.deepEqual(gs.addEgg({ eggType: 'meadow_egg', now: T0 }), { ok: false, reason: 'coins' });
  assert.equal(gs.egg, null);
  gs.player.coins = 80;
  assert.equal(gs.addEgg({ eggType: 'meadow_egg', now: T0 }).ok, true);
  assert.equal(gs.coins, 0);
});

test('the eggs on offer are the same all day, and new ones come after taking one', () => {
  const gs = home();
  assert.deepEqual(gs.eggOffer(T0), gs.eggOffer(T0 + HOUR));
  assert.equal(gs.eggOffer(T0).length, 3);
  const days = new Set(Array.from({ length: 30 }, (_, i) => gs.eggOffer(T0 + i * DAY).join()));
  assert.ok(days.size > 1);
  const r = seededRandom('x');
  const list = Array.from({ length: 2000 }, r);
  assert.ok(list.every((v) => v >= 0 && v < 1));
  assert.ok(Math.abs(list.reduce((a, b) => a + b) / 2000 - 0.5) < 0.03);
});

test('an egg beside the pets more often holds a creature the player never had', () => {
  const counts = {};
  for (let i = 0; i < 300; i++) {
    const gs = home();
    gs.addEgg({ eggType: 'meadow_egg', now: T0, random: () => (i + 0.5) / 300 });
    counts[gs.egg.creatureId] = (counts[gs.egg.creatureId] ?? 0) + 1;
  }
  assert.ok(counts.mochi_kit > 0 && counts.mochi_kit < 50); // still possible, but rarer than the others
  assert.ok(counts.puddle_pup > counts.mochi_kit * 2);
});

test('switching: the pets trade places and each keeps its own life', () => {
  const gs = home();
  gs.adjustNeeds({ hunger: -30 });
  const pip = gs.pet;
  const hunger = pip.needs.hunger;
  gs.addMemory('first_meal', 'Pip ate.', {}, T0);
  assert.ok(gs.hasMemory('first_meal'));
  const bean = hatchAnother(gs, 'Bean');
  assert.equal(gs.hasMemory('first_meal'), false); // Bean has not eaten yet
  bean.sleeping = true;
  pip.position.room = 'kitchen';
  let told = null;
  gs.events.on(EVENTS.PET_CHANGED, (p) => { told = p; });
  assert.equal(gs.switchPet(pip.uid, T0), true);
  assert.equal(told, pip);
  assert.equal(gs.pet.needs.hunger, hunger);
  assert.equal(gs.data.home.currentRoom, 'kitchen'); // the view goes where the pet is
  assert.deepEqual(gs.family, [bean]);
  assert.equal(bean.sleeping, false);
  assert.ok(gs.hasMemory('first_meal'));
  assert.equal(gs.switchPet('nobody'), false);
  assert.equal(bean.position.room, 'kitchen'); // and somebody keeps it company
});

test('the others look after themselves: needs drift to a calm middle, never to hunger or illness', () => {
  const cfg = Data.family;
  const low = { hunger: 5, happiness: 100, energy: 20, hygiene: 65, health: 36, affection: 44 };
  const hour = restNeeds(low, 3600, cfg);
  assert.equal(hour.hunger, 5 + cfg.rest.perHour);
  assert.equal(hour.happiness, 100 - cfg.rest.perHour);
  assert.equal(hour.affection, 44); // it does not forget you
  const week = restNeeds(low, 7 * 24 * 3600, cfg);
  assert.deepEqual(week, { ...cfg.rest.calm, affection: 44 });
  for (const v of Object.values(cfg.rest.calm)) assert.ok(v > Data.needs.lowWarning);
  assert.ok(cfg.rest.calm.health >= Data.needs.sickness.recoverAbove);
  assert.equal(low.hunger, 5);
});

test('everybody grows up, also while the player is with another pet or away', () => {
  const storage = new FakeStorage();
  const gs = home(storage);
  const pip = gs.pet;
  hatchAnother(gs, 'Bean', { now: T0 + HOUR });
  const grown = [];
  pip.condition.sick = { type: 'sniffles', since: T0 };
  gs.save(T0 + HOUR);
  // the player looks in every two days and cares for the one they are with (left alone for days
  // on end, it would fall ill and die: ADR-43)
  let later;
  for (const day of [2, 4, 6, 8]) {
    later = make(storage);
    later.events.on(EVENTS.PET_STAGE_CHANGED, (c) => grown.push([c.pet, c.to]));
    later.load(T0 + day * DAY);
    later.pet.needs = { ...later.pet.needs, hunger: 100, happiness: 100, energy: 100, hygiene: 100, health: 100 };
    later.save(T0 + day * DAY);
  }
  const old = later.petByUid(pip.uid);
  assert.equal(old.stage, 'adult');
  assert.ok(old.evolution.form);
  assert.equal(old.condition.sick, null);
  assert.equal(later.pet.stage, 'adult');
  assert.deepEqual(grown.filter(([p]) => p === pip.uid).map(([, s]) => s), ['child', 'teen', 'adult']);
  const evolved = later.data.memories.filter((m) => m.type === 'evolution');
  assert.deepEqual(evolved.map((m) => m.pet).sort(), later.pets.map((p) => p.uid).sort());
  assert.ok(evolved.some((m) => m.text.startsWith('Pip evolved into a ')));
});

test('pets wander through the house, a few to a room, and the rest explore', () => {
  const rooms = Object.keys(Data.rooms);
  const cfg = Data.family;
  const family = Array.from({ length: 25 }, (_, i) => ({ uid: `p${i}`, position: { room: null }, roamAt: 1 }));
  let now = T0;
  for (let i = 0; i < 400; i++) {
    roam(family, rooms, { here: 'garden' }, cfg, (now += 60_000));
    for (const id of rooms) assert.ok(family.filter((p) => p.position.room === id).length <= cfg.roam.perRoom);
  }
  assert.equal(family.filter((p) => p.position.room).length, rooms.length * cfg.roam.perRoom);
  // the last one with the player mostly stays
  let left = 0;
  for (let i = 0; i < 1000; i++) left += roam([{ uid: 'y', position: { room: 'garden' }, roamAt: 1 }], rooms, { here: 'garden' }, cfg, T0).length;
  assert.ok(left > 150 && left < 350);
  // a full house spreads out at once
  const crowd = Array.from({ length: 8 }, (_, i) => ({ uid: `c${i}`, position: { room: 'bedroom', x: 1, y: 1 } }));
  spread(crowd, rooms, cfg);
  assert.equal(crowd.filter((p) => p.position.room === 'bedroom').length, cfg.roam.perRoom);
  assert.equal(crowd.at(-1).position.x, 1); // the last ones to come stay where they are
  assert.ok(crowd.every((p) => p.position.room));
  // a single pet moves on now and then, and likes to be where the player is
  const one = { uid: 'x', position: { room: 'kitchen' }, roamAt: 1 };
  let here = 0;
  for (let i = 0; i < 3000; i++) {
    const to = nextRoom([one], one, rooms, { here: 'garden' }, cfg);
    assert.notEqual(to, 'kitchen');
    if (to === 'garden') here += 1;
  }
  assert.ok(here / 3000 > 0.28 && here / 3000 < 0.5);
  assert.equal(roam([one], rooms, {}, cfg, T0).length, 1);
  assert.equal(roam([one], rooms, {}, cfg, T0 + 1000).length, 0); // not again at once
});

test('saying hello and meeting a friend: small joys with a pause in between', () => {
  const gs = home();
  const pip = gs.pet;
  hatchAnother(gs, 'Bean');
  const joy = pip.needs.happiness;
  assert.equal(gs.sayHello(pip.uid, T0), true);
  assert.ok(pip.needs.happiness > joy);
  assert.equal(gs.sayHello(pip.uid, T0 + 1000), false);
  assert.equal(gs.sayHello(gs.pet.uid, T0), false); // that one is petted the normal way
  assert.equal(gs.friendsMeet(pip.uid, T0), true);
  assert.equal(gs.friendsMeet(pip.uid, T0 + 1000), false);
  assert.equal(gs.friendsMeet(pip.uid, T0 + HOUR), true);
  gs.switchPet(pip.uid, T0 + HOUR);
  gs.friendsMeet(gs.family[0].uid, T0 + 2 * HOUR);
  assert.equal(gs.data.memories.filter((m) => m.type === 'friends').length, 1); // friends once, whoever asks
  assert.equal(gs.player.stats.friends, 3);
});

test('a day with one pet counts for the whole family', () => {
  const gs = home();
  const pip = gs.pet;
  hatchAnother(gs, 'Bean');
  for (let d = 0; d < 4; d++) gs.markInteraction(T0 + d * DAY);
  assert.equal(pip.relationship.streak, 4);
  assert.equal(gs.pet.relationship.streak, 4);
  assert.equal(gs.data.memories.filter((m) => m.type === 'streak_3').length, 1);
  assert.equal(statValue(gs.data, 'streak'), 4);
});

test('one hat, one head: putting it on takes it off the other pet', () => {
  const gs = home();
  const pip = gs.pet;
  const hat = Object.values(Data.items.items).find((i) => i.category === 'accessory');
  const id = Object.keys(Data.items.items).find((k) => Data.items.items[k] === hat);
  gs.addItem(id, 1);
  gs.toggleWear(id, T0);
  hatchAnother(gs, 'Bean');
  assert.deepEqual(gs.wearers(id), [pip]);
  gs.toggleWear(id, T0);
  assert.equal(pip.outfit[hat.slot], null);
  gs.addItem(id, 1);
  gs.switchPet(pip.uid, T0);
  gs.toggleWear(id, T0);
  assert.equal(gs.family[0].outfit[hat.slot], id); // two hats, two heads
});

test('the collection book: 8 creatures, 40 forms, coins for something new', () => {
  const gs = home();
  const order = Data.evolution.formOrder;
  const four = ({ creatures, allCreatures, forms, allForms }) => ({ creatures, allCreatures, forms, allForms });
  assert.deepEqual(four(gs.bookProgress), { creatures: 1, allCreatures: 8, forms: 0, allForms: 40 });
  const news = [];
  gs.events.on(EVENTS.BOOK_NEW, (n) => news.push(n));
  hatchAnother(gs, 'Twin', { random: () => 0 }); // another mochi kit: nothing new
  assert.equal(news.length, 0);
  assert.equal(gs.book.mochi_kit.pets, 2);
  hatchAnother(gs, 'Mud', { random: () => 0.3 });
  assert.equal(gs.pet.creatureId, 'puddle_pup');
  assert.deepEqual(news.map((n) => [n.what, n.reward]), [['Puddle Pup', Data.family.book.creature.common]]);
  gs.agePet(200, T0);
  assert.equal(gs.bookProgress.forms, 1);
  assert.equal(news[1].reward, Data.family.book.form);
  assert.equal(gs.book.puddle_pup.forms[gs.pet.evolution.form].name, 'Mud');

  const book = {};
  for (const id of Object.keys(Data.creatures)) for (const form of order) recordInBook(book, { creatureId: id, name: 'A', bornAt: 1, evolution: { form } });
  assert.deepEqual(four(bookProgress(book, Data.creatures, order)), { creatures: 8, allCreatures: 8, forms: 40, allForms: 40 });
  assert.equal(recordInBook(book, { creatureId: 'zibbit', name: 'B', bornAt: 2, evolution: { form: 'wild' } }).form, null);
  assert.equal(book.zibbit.forms.wild.name, 'A'); // the first one stays in the book
  for (const id of Object.keys(Data.creatures)) assert.ok(eggsWith(Data.eggs.eggs, id).length, `${id} is in no egg`);
});

test('family achievements and daily tasks', () => {
  const gs = home();
  const prog = Data.progression;
  const days = Array.from({ length: 120 }, (_, i) => `2026-x-${i}`);
  const only = new Set(prog.daily.tasks.filter((t) => t.family).map((t) => t.id));
  assert.ok(only.size >= 2);
  assert.ok(days.every((d) => pickDailyTasks(prog, d).every((t) => !only.has(t.id)))); // impossible with one pet
  assert.ok(days.some((d) => pickDailyTasks(prog, d, { family: true }).some((t) => only.has(t.id))));
  hatchAnother(gs, 'Bean');
  assert.ok(gs.player.achievements.friend);
  assert.equal(gs.player.achievements.full_house, undefined);
  // seven tricks means one pet that knows them all
  const ids = Object.keys(Data.tricks.tricks);
  gs.pet.tricks = Object.fromEntries(ids.slice(0, 4).map((id) => [id, { xp: 99, learnedAt: 1 }]));
  gs.family[0].tricks = Object.fromEntries(ids.slice(4).map((id) => [id, { xp: 99, learnedAt: 1 }]));
  assert.equal(statValue(gs.data, 'tricks'), 4);
});

test('v7 saves become a family of one with the first page of the book filled in', () => {
  const storage = new FakeStorage();
  const old = home(storage);
  old.agePet(200, T0);
  const form = old.pet.evolution.form;
  const v7 = structuredClone(old.data);
  delete v7.family;
  delete v7.player.book;
  for (const m of v7.memories) delete m.pet;
  new SaveSystem({ key: 'g', version: 7, storage, migrations: {} }).save(v7, T0);
  const gs = make(storage);
  assert.equal(gs.load(T0).ok, true);
  assert.deepEqual(gs.family, []);
  assert.deepEqual(Object.keys(gs.book), ['mochi_kit']);
  assert.ok(gs.book.mochi_kit.forms[form]);
  assert.ok(gs.hasMemory('adopted'));
  hatchAnother(gs, 'Bean');
  assert.equal(gs.hasMemory('adopted'), false);
  // an egg that was already in the nest keeps its room
  const egg = MIGRATIONS[7]({ egg: { type: 'meadow_egg' }, pet: null, home: { currentRoom: 'bedroom' }, player: {}, memories: [{ type: 'egg_chosen' }] });
  assert.equal(egg.egg.room, 'bedroom');
  assert.deepEqual(egg.player.book, {});
});

test('a backup with an unknown pet in the family is refused', () => {
  const gs = home();
  hatchAnother(gs, 'Bean');
  const good = gs.exportSave(T0);
  assert.equal(gs.importSave(good, T0).ok, true);
  gs.family[0].creatureId = 'dragon';
  assert.equal(gs.importSave(gs.exportSave(T0), T0).ok, false);
});

test('swapPet and allPets work on plain data', () => {
  const a = { uid: 'a', bornAt: 2 }, b = { uid: 'b', bornAt: 1 };
  const data = { pet: a, family: [b] };
  assert.deepEqual(allPets(data), [b, a]);
  assert.equal(swapPet(data, 'b'), b);
  assert.deepEqual(data, { pet: b, family: [a] });
  assert.equal(swapPet(data, 'b'), null);
  assert.deepEqual(allPets(null), []);
});
