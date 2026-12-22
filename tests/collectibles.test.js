import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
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
import looks from '../src/data/looks.json' with { type: 'json' };
import petColours from '../src/data/pet-colours.json' with { type: 'json' };
import petAnchors from '../src/data/pet-anchors.json' with { type: 'json' };
import { resolveCreatures, rareFormsFor, spriteName } from '../src/data/resolve.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { SAVE_VERSION } from '../src/config/constants.js';
import { rollLook, upbringingTrait, lookWords, lookPixels } from '../src/systems/PetLooks.js';
import { rareForms, rareGoal, rareOffers, rareStageOk, goalText } from '../src/systems/RareForms.js';
import { createFinds, setProgress, setsToClaim, setOf, noseFor, mysteryEggReady } from '../src/systems/Collections.js';
import { rollTreasure, rollDig } from '../src/systems/GardenSystem.js';
import { seededRandom } from '../src/systems/FamilySystem.js';

// Evolution and collectibles (expansion phase 6, ADR-51): looks, rare forms, treasure sets, the mystery egg.
const creatures = resolveCreatures(rawCreatures, animationSets, evolution);
const Data = {
  personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden,
  recipes, tricks, family, behaviors, bond, memories, quests, weather, routines, activities, looks, creatures,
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
/** Make the pet a grown-up of a normal form (the game would get there in 7 days). */
const grownUp = (gs, form = 'sunny', stage = 'adult') => {
  gs.pet.stage = stage;
  gs.pet.evolution.form = form;
  return gs;
};
const HEX = /^#[0-9a-f]{6}$/;

// ------------------------------------------------------------------ looks
test('looks data: every pattern, eye colour, habit and trait is complete', () => {
  for (const group of ['patterns', 'eyes', 'habits']) {
    for (const [id, x] of Object.entries(looks[group])) {
      assert.ok(x.name, `${group}.${id} has a name`);
      assert.ok(x.weight > 0, `${group}.${id} has a weight`);
    }
  }
  for (const [id, e] of Object.entries(looks.eyes)) assert.ok(e.color === null || HEX.test(e.color), `${id} eye colour`);
  for (const [id, t] of Object.entries(looks.traits)) {
    assert.ok(t.name && t.metric, id);
    assert.ok((t.min == null) !== (t.max == null), `${id} has a min or a max`);
  }
  // every habit has its own little act in the behaviour system
  const behaviour = readFileSync(new URL('../src/systems/BehaviorSystem.js', import.meta.url), 'utf8');
  for (const id of Object.keys(looks.habits)) assert.ok(behaviour.includes(`case '${id}':`), `habit ${id} is acted out`);
});

test('a look is picked once from the pet: always the same, and pets differ', () => {
  const a = rollLook(looks, 'pet_abc');
  assert.deepEqual(rollLook(looks, 'pet_abc'), a);
  assert.ok(looks.patterns[a.pattern] && looks.eyes[a.eyes] && looks.habits[a.habit]);
  assert.equal('trait' in a, false, 'the trait comes when it grows up');
  const seen = new Set(), eyes = new Set();
  for (let i = 0; i < 200; i++) {
    const l = rollLook(looks, `pet_${i}`);
    seen.add(l.pattern);
    eyes.add(l.eyes);
  }
  assert.equal(seen.size, Object.keys(looks.patterns).length, 'every pattern turns up');
  assert.equal(eyes.size, Object.keys(looks.eyes).length, 'every eye colour turns up');
});

test('the upbringing trait is the one most past its line, or none', () => {
  assert.equal(upbringingTrait(looks, { sweet: 0.1, grime: 0.5, explore: 0.1, play: 0.1, rest: 0.1 }), null);
  assert.equal(upbringingTrait(looks, { sweet: 0.6, grime: 0.5, explore: 0.1, play: 0.45, rest: 0.1 }), 'rosy');
  assert.equal(upbringingTrait(looks, { sweet: 0.1, grime: 0.0, explore: 0.1, play: 0.1, rest: 0.1 }), 'glossy');
  const w = lookWords(looks, { pattern: 'spots', eyes: 'blue', habit: 'hops', trait: 'dreamy' });
  assert.deepEqual(w, { pattern: 'Spotted', eyes: 'Blue', habit: looks.habits.hops.name, trait: 'Dreamy eyes' });
});

test('look pixels: only fur and pupils change, and every colour is a real colour', () => {
  // a 24x24 frame: a round body in the body colour, two 2x2 pupils, a mouth in ink
  const [body, shade, deep, hi, blush] = ['#fff1dc', '#f2cfa8', '#dcae84', '#ffffff', '#ff8fa3'];
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
  const W = 24, H = 24;
  const pupils = new Set(['9,10', '10,10', '9,11', '10,11', '14,10', '15,10', '14,11', '15,11']);
  const at = (x, y) => {
    if (pupils.has(`${x},${y}`)) return rgb(petColours.pupil);
    if (x === 12 && y === 13) return rgb('#2b1d2e');
    if (y === 12 && (x === 7 || x === 17)) return rgb(blush);
    const d = (x - 12) ** 2 + (y - 12) ** 2;
    if (d > 100) return [0, 0, 0, 0];
    return rgb(d > 81 ? deep : d > 64 ? shade : body);
  };
  const base = { cfg: looks, anchor: [12, 2, 12, 10, 18], colours: [body, shade, deep, hi, blush], pupil: petColours.pupil };
  for (const pattern of Object.keys(looks.patterns)) {
    for (const trait of [undefined, ...Object.keys(looks.traits)]) {
      const out = lookPixels(at, W, H, { ...base, look: { pattern, eyes: 'green', trait } });
      for (const [x, y, c] of out) {
        assert.match(c, HEX, `${pattern}/${trait}: ${c} at ${x},${y}`);
        assert.ok(at(x, y)[3] > 0, 'never outside the creature');
        assert.notDeepEqual(at(x, y), rgb('#2b1d2e'), 'the outline and mouth stay');
      }
    }
  }
  // green eyes: the pupils are green now, and nothing else is when the coat is plain
  const plain = lookPixels(at, W, H, { ...base, look: { pattern: 'plain', eyes: 'green' } });
  assert.equal(plain.length, pupils.size);
  assert.ok(plain.every(([x, y]) => pupils.has(`${x},${y}`)));
  assert.equal(lookPixels(at, W, H, { ...base, look: { pattern: 'plain', eyes: 'ink' } }).length, 0, 'the usual look changes nothing');
  assert.ok(lookPixels(at, W, H, { ...base, look: { pattern: 'spots', eyes: 'ink' } }).length > 0, 'spots show');
});

test('every pet sheet has its colours and anchors for the looks', () => {
  for (const c of Object.values(creatures)) {
    for (const def of Object.values(c.sprites)) {
      assert.ok(petColours.sheets[def.key] != null, `${def.key} colours`);
      assert.ok(petColours.sets[petColours.sheets[def.key]].every((h) => HEX.test(h)), `${def.key} colours are colours`);
      assert.ok(petAnchors.sheets[def.key] != null, `${def.key} anchors`);
    }
  }
});

test('pets get their look: new pets, hatched pets (as the egg showed) and old saves', () => {
  const gs = start();
  assert.deepEqual(gs.pet.look, rollLook(looks, gs.pet.uid));
  assert.equal(gs.pet.look.trait, undefined, 'a baby has no trait yet');
  assert.ok(gs.book.mochi_kit.looks.patterns[gs.pet.look.pattern], 'the book has seen it');
  // grown up: the trait comes, once
  grownUp(gs);
  gs.giveLook(gs.pet, T0);
  assert.ok(gs.pet.look.trait !== undefined, 'decided (maybe null: nothing stood out)');
  // an egg: the hatching shows the look the pet will have
  gs.layEgg('meadow_egg', T0);
  const shown = gs.eggLook();
  assert.ok(shown?.pattern);
  gs.hatch({ name: 'Bo', spawn: [250, 228], now: T0 + 3 * DAY });
  assert.equal(gs.pet.look.pattern, shown.pattern);
  assert.equal(gs.pet.look.eyes, shown.eyes);
});

test('an old save (version 13) gets finds, and every pet a look', () => {
  const storage = new FakeStorage();
  const old = make(storage, 13);
  old.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'lazy', roomId: 'bedroom', spawn: [250, 222], now: T0 });
  delete old.pet.look;
  delete old.data.player.finds;
  old.data.family = [{ ...structuredClone(old.pet), uid: 'pet_2', name: 'Bo' }];
  old.save(T0);
  const gs = make(storage);
  assert.equal(gs.load(T0 + 1000).ok, true);
  assert.deepEqual(gs.data.player.finds, createFinds());
  assert.deepEqual(gs.pet.look, rollLook(looks, gs.pet.uid));
  assert.deepEqual(gs.data.family[0].look, rollLook(looks, 'pet_2'));
  assert.ok(MIGRATIONS[13]);
  assert.equal(SAVE_VERSION, 14);
});

// ------------------------------------------------------------------ rare forms
test('rare forms: five, each with a goal, a hint and art for every creature', () => {
  const rare = rareForms(evolution);
  assert.deepEqual(rare, ['crystal', 'golden', 'shadow', 'rainbow', 'ancient']);
  for (const f of rare) {
    const def = evolution.forms[f];
    assert.ok(def.rare && def.hint && def.description && def.goal?.type, f);
    assert.equal(evolution.formOrder.includes(f), false, 'never picked by growing up alone');
    for (const stage of def.stages ?? ['adult', 'elder']) {
      for (const c of Object.values(creatures)) assert.ok(c.sprites[spriteName(stage, f)], `${c.id ?? c.name} ${stage} ${f}`);
    }
  }
  assert.deepEqual(rareFormsFor(evolution, 'elder'), rare);
  assert.equal(rareFormsFor(evolution, 'adult').includes('ancient'), false, 'ancient is for elders');
  assert.equal(rareStageOk(evolution.forms.ancient, 'adult'), false);
  assert.equal(rareStageOk(evolution.forms.golden, 'baby'), false);
});

test('rare goals say plainly how far a pet is', () => {
  const ctx = {
    stage: 'adult', personality: 'shy', metrics: { mischief: 0.1 }, setFound: () => 2, setSize: () => 3, setName: () => 'Crystals',
    achievements: 7, bond: 2, bondName: () => 'Best Friend', tricks: 5, quests: 1, days: 30, personalityName: (p) => p[0].toUpperCase() + p.slice(1),
  };
  const g = (f) => rareGoal(evolution.forms[f], ctx);
  assert.deepEqual(g('crystal'), { met: false, parts: [{ label: 'Crystals found', have: 2, need: 3 }] });
  assert.equal(goalText(g('golden')), '7/20 awards');
  assert.equal(goalText(g('shadow')), 'Mischievous, Independent or Shy: yes, 10% of 25% mischief');
  assert.equal(g('rainbow').met, false);
  assert.equal(g('ancient').met, false, 'an adult is not an elder yet');
  assert.equal(rareGoal(evolution.forms.ancient, { ...ctx, stage: 'elder' }).met, true);
  assert.equal(rareGoal(evolution.forms.crystal, { ...ctx, setFound: () => 3 }).met, true);
});

test('rare offers: goal met, right stage, not turned down; a rare pet only goes on to Ancient', () => {
  const pet = { stage: 'adult', evolution: { form: 'sunny' } };
  const ctx = { stage: 'adult', personality: 'playful', metrics: {}, setFound: () => 3, setSize: () => 3, setName: () => 'Crystals', achievements: 25, bond: 1, bondName: () => '', tricks: 0, quests: 0, days: 40, personalityName: (p) => p };
  assert.deepEqual(rareOffers(evolution, pet, ctx), ['crystal', 'golden']);
  assert.deepEqual(rareOffers(evolution, { ...pet, evolution: { form: 'sunny', declined: ['crystal'] } }, ctx), ['golden']);
  assert.deepEqual(rareOffers(evolution, { stage: 'child', evolution: { form: null } }, ctx), [], 'no form yet');
  const elder = { stage: 'elder', evolution: { form: 'golden' } };
  assert.deepEqual(rareOffers(evolution, elder, { ...ctx, stage: 'elder' }), ['ancient']);
});

test('taking a rare form: the pet changes, the book and the awards know', () => {
  const gs = start();
  assert.equal(gs.canTakeRare('golden'), false, 'a baby cannot');
  grownUp(gs);
  for (let i = 0; i < 20; i++) gs.data.player.achievements[`x${i}`] = T0;
  assert.equal(gs.rareOffer(T0), 'golden');
  const seen = [];
  gs.events.on('pet:stage-changed', (e) => seen.push(e));
  assert.equal(gs.takeRareForm('golden', T0 + 1), true);
  assert.equal(gs.pet.evolution.form, 'golden');
  assert.equal(gs.pet.evolution.baseForm, 'sunny');
  assert.ok(gs.hasMemory('rare_form'));
  assert.ok(gs.book.mochi_kit.forms.golden, 'in the book');
  assert.equal(gs.bookProgress.rare, 1);
  assert.ok(gs.data.player.achievements.rare_beauty, 'Rare Beauty');
  assert.equal(gs.rareOffer(T0 + 2), null, 'nothing else to offer an adult golden pet');
  assert.equal(gs.takeRareForm('golden', T0 + 3), false, 'already golden');
  if (seen.length) assert.equal(seen[0].rare, true);
});

test('turning a rare form down: not offered again, the book can still do it', () => {
  const gs = grownUp(start());
  for (let i = 0; i < 20; i++) gs.data.player.achievements[`x${i}`] = T0;
  gs.declineRareForm('golden', T0);
  assert.equal(gs.rareOffer(T0), null);
  assert.equal(gs.canTakeRare('golden'), true);
  assert.equal(gs.takeRareForm('golden', T0 + 1), true);
  assert.deepEqual(gs.pet.evolution.declined, []);
});

// ------------------------------------------------------------------ garden treasures and sets
test('garden data: 25 treasures, every one in exactly one set, every prize a decoration', () => {
  const ids = Object.keys(garden.treasures);
  assert.equal(ids.length, 25);
  const inSets = Object.values(garden.sets).flatMap((s) => s.treasures);
  assert.deepEqual([...inSets].sort(), [...ids].sort(), 'each treasure in one set');
  const gs = start();
  for (const [id, s] of Object.entries(garden.sets)) {
    assert.ok(s.name && s.reward?.coins > 0, id);
    const prize = furniture[s.reward.item] ?? furniture.furniture?.[s.reward.item];
    assert.ok(prize?.reward, `${id}: ${s.reward.item} is a reward decoration`);
    assert.ok(gs.itemDef(s.reward.item), `${s.reward.item} can be owned`);
  }
  for (const set of Object.values(garden.noses)) assert.ok(garden.sets[set], set);
  for (const p of Object.keys(personalities.personalities ?? personalities)) if (p !== '_doc') assert.ok(garden.noses[p], `${p} has a nose`);
  assert.equal(progression.achievements.find((a) => a.id === 'museum').goal ?? progression.achievements.find((a) => a.id === 'museum').count, 25);
  // found things are never for sale
  const stock = Object.keys(shop.stock);
  for (const id of ['mystery_egg', 'sunflower_seeds', 'glimmer_seeds', ...Object.values(garden.sets).map((s) => s.reward.item)]) {
    assert.equal(stock.includes(id), false, `${id} is not in the shop`);
  }
  // the new crops have seeds that are dug up, and grow into food
  for (const crop of ['sunflower', 'glimmerbell']) {
    const c = garden.crops[crop];
    assert.ok(garden.digSeeds[c.seed] > 0, `${c.seed} can be dug up`);
    assert.ok(gs.itemDef(c.yields.item)?.icon != null, c.yields.item);
  }
});

test('set progress and paying out a finished set once', () => {
  const col = { amethyst: 1, rose_quartz: 2 };
  const crystals = setProgress(garden, col).find((s) => s.id === 'crystals');
  assert.equal(crystals.found, 2);
  assert.equal(crystals.done, false);
  assert.equal(setOf(garden, 'moon_crystal'), 'crystals');
  col.moon_crystal = 1;
  assert.deepEqual(setsToClaim(garden, col).map((s) => s.id), ['crystals']);
  assert.deepEqual(setsToClaim(garden, col, { crystals: T0 }), []);
  const gs = start();
  for (const t of garden.sets.crystals.treasures) gs.collection[t] = 1;
  const coins = gs.coins;
  const paid = gs.claimSets(T0);
  assert.deepEqual(paid.map((s) => s.id), ['crystals']);
  assert.ok(gs.coins - coins >= garden.sets.crystals.reward.coins);
  assert.equal(gs.itemCount('crystal_lamp'), 1);
  assert.ok(gs.hasMemory('set_done'));
  assert.ok(gs.data.player.achievements.set_collector);
  assert.deepEqual(gs.claimSets(T0 + 1), [], 'only once');
  assert.ok(gs.sets.find((s) => s.id === 'crystals').claimed);
});

test('a pet with a nose finds more of its set', () => {
  assert.equal(noseFor(garden, 'curious'), 'fossils');
  const count = (nose) => {
    const random = seededRandom('nose');
    let n = 0;
    for (let i = 0; i < 3000; i++) if (garden.sets.fossils.treasures.includes(rollTreasure(garden, random, nose))) n += 1;
    return n;
  };
  assert.ok(count('fossils') > count(null) * 1.4, `${count('fossils')} vs ${count(null)}`);
});

// ------------------------------------------------------------------ the mystery egg
test('the mystery egg: rare, never on the first dig, once a week, one at a time', () => {
  const m = garden.mysteryEgg;
  assert.ok(m.chance <= 0.05 && m.cooldownDays >= 7);
  assert.deepEqual(rollDig(garden, { eggReady: true }, () => 0.01), { type: 'egg', id: 'mystery_egg' });
  assert.notEqual(rollDig(garden, { eggReady: true, first: true }, () => 0.01).type, 'egg');
  assert.notEqual(rollDig(garden, { eggReady: false }, () => 0.01).type, 'egg');
  assert.equal(mysteryEggReady(garden, { ownsOne: false, lastAt: 0, now: T0 }), true);
  assert.equal(mysteryEggReady(garden, { ownsOne: true, lastAt: 0, now: T0 }), false);
  assert.equal(mysteryEggReady(garden, { ownsOne: false, lastAt: T0, now: T0 + 6 * DAY }), false);
  assert.equal(mysteryEggReady(garden, { ownsOne: false, lastAt: T0, now: T0 + 7 * DAY }), true);
  const egg = eggs.eggs.mystery_egg;
  assert.equal(egg.offerWeight, 0, 'never offered to choose');
  const sold = Object.keys(shop.stock);
  assert.equal(sold.includes('mystery_egg'), false);
});

test('digging up a mystery egg, then putting it in the nest', () => {
  const gs = start();
  gs.player.stats.dug = 1; // (not the first dig)
  gs.garden.spots.push({ id: 'spot1', u: 0.5, v: 0.5 });
  const spot = 'spot1';
  const find = gs.digSpot(spot, { now: T0 + 1000, random: () => 0.01 });
  assert.equal(find.type, 'egg');
  assert.equal(gs.itemCount('mystery_egg'), 1);
  assert.equal(gs.finds.mysteryEggAt, T0 + 1000);
  assert.ok(gs.hasMemory('mystery_egg'));
  assert.equal(gs.mysteryEggReady(T0 + 30 * DAY), false, 'not while one waits in the bag');
  // the nest is busy
  gs.layEgg('meadow_egg', T0);
  assert.deepEqual(gs.placeMysteryEgg(T0 + 2000), { ok: false, reason: 'egg' });
  gs.data.egg = null;
  assert.deepEqual(gs.placeMysteryEgg(T0 + 3000), { ok: true });
  assert.equal(gs.egg.type, 'mystery_egg');
  assert.equal(gs.itemCount('mystery_egg'), 0);
  assert.deepEqual(gs.placeMysteryEgg(T0 + 4000), { ok: false, reason: 'none' });
});
