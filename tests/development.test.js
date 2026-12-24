// Phase 5: aging, evolution, personality discovery, preferences, relationship, save v4.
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
import furniture from '../src/data/furniture.json' with { type: 'json' };
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { resolveCreatures } from '../src/data/resolve.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import {
  stageAt, growthSteps, nextStageInfo, spriteFor, formScores, chooseForm, recordCare, careAverages,
  evolutionMetrics, dueBirthdays, createEvolutionRecord, HOUR_MS, DAY_MS,
} from '../src/systems/EvolutionSystem.js';
import {
  createPersonalityRecord, observeBehavior, personalityLabel, blendedWeights, pickSecondary, secondaryFromUid,
  kindOf, enjoyment, recordPastime, createRelationship, markInteraction, streakBonus, personalityRates,
} from '../src/systems/PersonalitySystem.js';

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const resolved = resolveCreatures(creatures, animationSets, evolution);
const content = { needs, creatures: resolved, personalities, eggs, food, items, evolution, preferences };
const make = (storage = new FakeStorage(), version = 5) =>
  new GameStateStore().init({ saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content });
const T0 = Date.UTC(2026, 5, 1, 12);
const newPet = (opts = {}) => {
  const gs = make();
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222], now: T0, personalityId: 'lazy', ...opts });
  return gs;
};
const kit = resolved.mochi_kit;
const cfg = evolution.personality;

// ------------------------------------------------------------------ data
test('evolution data: every stage and form is complete and every personality has signatures', () => {
  for (const c of Object.values(creatures)) {
    for (const g of c.growthStages) assert.ok(evolution.stages[g.stage], `${c.id}: unknown stage ${g.stage}`);
    for (const f of c.evolution.forms) assert.ok(evolution.forms[f], `${c.id}: unknown form ${f}`);
    for (const k of c.favoriteActivities) assert.ok(preferences.kinds[k], `${c.id}: unknown pastime ${k}`);
    for (const f of c.dislikedFoods) assert.ok(food.foods[f], `${c.id}: unknown disliked food ${f}`);
    for (const f of c.dislikedFoods) assert.ok(!c.favoriteFoods.includes(f), `${c.id}: ${f} both liked and disliked`);
  }
  for (const [id, p] of Object.entries(personalities)) {
    assert.ok(p.signatures.length, `${id}: no signature behaviours`);
    for (const k of Object.keys(p.likes)) assert.ok(preferences.kinds[k], `${id}: likes unknown pastime ${k}`);
  }
  for (const f of Object.values(evolution.forms)) {
    for (const m of Object.keys(f.weights ?? {})) {
      const known = ['wellbeing', 'affection', 'consistency', 'neglect', 'grime', ...Object.keys(evolution.metrics.activity), ...Object.keys(evolution.metrics.food)];
      assert.ok(known.includes(m), `unknown metric ${m}`);
    }
  }
  for (const [kind, def] of Object.entries(preferences.kinds)) {
    for (const a of def.actions) {
      const [fid] = a.split(':');
      if (a.includes(':') && fid !== '*') assert.ok(furniture[fid], `${kind}: unknown furniture ${fid}`);
    }
  }
});

// ------------------------------------------------------------------ aging
test('stages follow age, and growth goes one stage at a time', () => {
  assert.equal(stageAt(kit, 0), 'baby');
  assert.equal(stageAt(kit, 24), 'child');
  assert.equal(stageAt(kit, 100), 'teen');
  assert.equal(stageAt(kit, 200), 'adult');
  assert.equal(stageAt(kit, 1000), 'elder');
  const pet = { stage: 'baby', bornAt: T0 };
  assert.deepEqual(growthSteps(kit, pet, T0 + 80 * HOUR_MS), ['child', 'teen']);
  const info = nextStageInfo(kit, pet, T0 + 12 * HOUR_MS);
  assert.equal(info.stage, 'child');
  assert.equal(info.progress, 0.5);
  assert.equal(info.inHours, 12);
});

test('GameState grows the pet, records memories, celebrates birthdays and evolves at adulthood', () => {
  const gs = newPet();
  const changes = [];
  gs.events.on('pet:stage', (c) => changes.push(c));
  gs.checkGrowth(T0 + 25 * HOUR_MS);
  assert.equal(gs.pet.stage, 'child');
  assert.ok(gs.hasMemory('grew'));
  assert.ok(gs.hasMemory('birthday'), 'one day old');
  assert.equal(gs.spriteDef.key, 'pet_mochi_kit_child');
  // a long absence: every stage is passed through, the form is chosen once
  gs.checkGrowth(T0 + 200 * HOUR_MS);
  assert.equal(gs.pet.stage, 'adult');
  assert.ok(gs.pet.evolution.form);
  assert.deepEqual(changes.map((c) => c.to), ['child', 'teen', 'adult']);
  assert.equal(changes[2].form, gs.pet.evolution.form);
  assert.ok(gs.hasMemory('evolution'));
  assert.equal(gs.spriteDef.key, `pet_mochi_kit_adult_${gs.pet.evolution.form}`);
  assert.equal(gs.spriteDef.frameWidth, 40);
  assert.deepEqual(gs.pet.birthdays, [1, 7]);
  // the form never changes again; elders keep it
  const form = gs.pet.evolution.form;
  gs.checkGrowth(T0 + 800 * HOUR_MS);
  assert.equal(gs.pet.stage, 'elder');
  assert.equal(gs.pet.evolution.form, form);
  assert.equal(gs.spriteDef.key, `pet_mochi_kit_elder_${form}`);
  assert.equal(gs.checkGrowth(T0 + 900 * HOUR_MS).length, 0);
});

test('growth stages change walking pace and need rates', () => {
  const gs = newPet();
  assert.equal(gs.stageDef.walkSpeed, evolution.stages.baby.walkSpeed);
  const baby = gs.rateMultipliers.hunger;
  gs.checkGrowth(T0 + 30 * HOUR_MS);
  assert.ok(gs.rateMultipliers.hunger < baby, 'babies get hungry faster');
});

// ------------------------------------------------------------------ evolution
/** A pet raised a particular way: average needs, pastime counts, meal tags. */
function raised({ avg = 75, neglect = 0, activity = {}, foods = {}, meals = 20, days = 7, consistentDays = 7, affection = 60 }) {
  const pet = { bornAt: T0, stage: 'teen', needs: { affection }, evolution: createEvolutionRecord(), relationship: createRelationship() };
  const hours = days * 24;
  const n = { hunger: avg, happiness: avg, energy: avg, hygiene: avg, health: avg, affection };
  recordCare(pet, n, hours * 3600 * (1 - neglect), evolution);
  if (neglect) recordCare(pet, { hunger: 5, happiness: 5, energy: 5, hygiene: 5, health: 40, affection: 5 }, hours * 3600 * neglect, evolution);
  pet.evolution.activity = { ...activity };
  pet.evolution.points = { ...foods, meals };
  for (let d = 0; d < consistentDays; d++) pet.relationship.days.push(`d${d}`);
  return { pet, now: T0 + days * DAY_MS };
}
const formOf = ({ pet, now }) => chooseForm(pet, kit, evolution, now);

test('different care patterns lead to different adult forms', () => {
  assert.equal(formOf(raised({ avg: 85, affection: 90, activity: { play: 5, rest: 5, explore: 5, attention: 10 } })), 'sunny');
  assert.equal(formOf(raised({ activity: { play: 40, rest: 3, attention: 5 }, foods: { healthy: 10 } })), 'swift');
  assert.equal(formOf(raised({ activity: { rest: 30, play: 3 }, foods: { sweet: 12, hearty: 5 } })), 'cozy');
  assert.equal(formOf(raised({ avg: 30, neglect: 0.6, consistentDays: 2, activity: { mischief: 12, rest: 4 } })), 'wild');
  assert.equal(formOf(raised({ activity: { explore: 30, play: 4 }, foods: { cosmic: 4, magic: 3, golden: 2, strange: 5 } })), 'mystic');
});

test('evolution is deterministic and explainable', () => {
  const a = raised({ activity: { play: 20 } });
  assert.deepEqual(formScores(a.pet, kit, evolution, a.now), formScores(a.pet, kit, evolution, a.now));
  const m = evolutionMetrics(a.pet, evolution, a.now);
  assert.ok(m.play > 0.9 && m.play <= 1);
  assert.equal(m.consistency, 1);
  // a pet with no data at all still gets the gentle default
  const blank = { bornAt: T0, stage: 'teen', needs: { affection: 0 }, evolution: createEvolutionRecord() };
  assert.equal(chooseForm(blank, kit, evolution, T0 + DAY_MS), 'sunny');
});

test('the care log averages needs over time and counts neglect', () => {
  const pet = { evolution: createEvolutionRecord() };
  recordCare(pet, { hunger: 100, happiness: 100, energy: 100, hygiene: 100, health: 100, affection: 50 }, 3600, evolution);
  recordCare(pet, { hunger: 10, happiness: 50, energy: 50, hygiene: 50, health: 100, affection: 50 }, 3600, evolution);
  assert.equal(careAverages(pet).hunger, 55);
  assert.equal(pet.evolution.care.neglectSeconds, 3600);
});

test('birthdays are celebrated once each', () => {
  const pet = { bornAt: T0, birthdays: [] };
  assert.deepEqual(dueBirthdays(pet, evolution, T0 + 8 * DAY_MS), [1, 7]);
  pet.birthdays = [1, 7];
  assert.deepEqual(dueBirthdays(pet, evolution, T0 + 8 * DAY_MS), []);
});

test('sprites exist for every stage and form', () => {
  for (const c of Object.values(resolved)) {
    for (const g of c.growthStages) {
      for (const form of c.evolution.forms) {
        const s = spriteFor(c, { stage: g.stage, evolution: { form } });
        assert.ok(s.key.startsWith(`pet_${c.id}_`), `${c.id} ${g.stage}/${form}`);
        if (g.stage === 'adult' || g.stage === 'elder') assert.ok(s.key.endsWith(form));
      }
    }
  }
});

// ------------------------------------------------------------------ personality
test('personality: clues lead to a hint, then a reveal; then the secondary trait', () => {
  const r = createPersonalityRecord('lazy', 'shy');
  let t = T0;
  const step = () => { t += cfg.clueCooldownSeconds * 1000; };
  assert.equal(observeBehavior(r, personalities, 'zoomies', cfg, t), null, 'not a lazy or shy signature');
  assert.equal(observeBehavior(r, personalities, 'nap', cfg, t).event, 'clue');
  assert.equal(observeBehavior(r, personalities, 'nap', cfg, t + 1000), null, 'cooldown');
  step();
  assert.equal(observeBehavior(r, personalities, 'flop', cfg, t).event, 'hint');
  assert.equal(personalityLabel(r, personalities), `??? "${personalities.lazy.hint}"`);
  assert.equal(observeBehavior(r, personalities, 'hide', cfg, t + cfg.clueCooldownSeconds * 1000), null, 'secondary waits for the primary');
  for (let i = 2; i < cfg.revealAt; i++) { step(); observeBehavior(r, personalities, 'nap', cfg, t); }
  assert.equal(r.revealed, true);
  assert.equal(personalityLabel(r, personalities), 'Lazy');
  let last = null;
  for (let i = 0; i < cfg.secondaryRevealAt; i++) { step(); last = observeBehavior(r, personalities, 'hide', cfg, t); }
  assert.equal(last.event, 'secondary');
  assert.equal(personalityLabel(r, personalities), 'Lazy, a bit shy');
});

test('the secondary trait nudges behaviour and need rates', () => {
  const r = createPersonalityRecord('lazy', 'energetic');
  const w = blendedWeights(personalities, r, cfg);
  assert.ok(w.zoomies > personalities.lazy.behaviorWeights.zoomies);
  assert.ok(w.nap < personalities.lazy.behaviorWeights.nap);
  const rates = personalityRates(personalities, r);
  assert.ok(rates.energy > personalities.lazy.needRates.energy, 'energetic half-weight raises energy use');
  assert.notEqual(pickSecondary(['a', 'b'], 'a'), 'a');
  assert.equal(secondaryFromUid(['a', 'b', 'c'], 'a', 'pet_x'), secondaryFromUid(['a', 'b', 'c'], 'a', 'pet_x'));
});

test('GameState: personality discoveries are remembered', () => {
  const gs = newPet({ personalityId: 'mischievous' });
  let t = T0;
  for (let i = 0; i < cfg.revealAt; i++) { t += cfg.clueCooldownSeconds * 1000; gs.observeBehavior('knockOver', t); }
  assert.equal(gs.pet.personality.revealed, true);
  assert.ok(gs.hasMemory('personality'));
});

// ------------------------------------------------------------------ preferences
test('pastime kinds come from preferences.json', () => {
  assert.equal(kindOf(preferences, { furnitureId: 'toy_ball', action: 'play' }), 'play_ball');
  assert.equal(kindOf(preferences, { furnitureId: 'window_curtain', action: 'gaze' }), 'window_watch');
  assert.equal(kindOf(preferences, { action: 'pet' }), 'seek_attention');
  assert.equal(kindOf(preferences, { action: 'flop' }), 'nap');
  assert.equal(kindOf(preferences, { furnitureId: 'tv_retro', action: 'nope' }), null);
});

test('favourite pastimes are more fun and get discovered by doing them', () => {
  const r = createPersonalityRecord('curious', null);
  const fav = enjoyment(personalities, r, kit, preferences, 'play_ball');
  assert.equal(fav.favorite, true);
  assert.equal(fav.multiplier, preferences.favoriteMultiplier);
  assert.equal(enjoyment(personalities, r, kit, preferences, 'investigate').multiplier, personalities.curious.likes.investigate);
  const pet = { preferences: {} };
  for (let i = 1; i < preferences.discoverAfter; i++) assert.equal(recordPastime(pet, kit, preferences, 'play_ball').discovered, false);
  assert.equal(recordPastime(pet, kit, preferences, 'play_ball').discovered, true);
  assert.equal(recordPastime(pet, kit, preferences, 'play_ball').discovered, false);
  assert.equal(recordPastime(pet, kit, preferences, 'tv').discovered, false, 'not a favourite');
});

test('GameState: activities feed evolution and discovery; favourite pastimes give more joy', () => {
  const gs = newPet({ personalityId: 'independent' });
  gs.pet.personality.secondary = null; // the random secondary trait could add its own likes
  gs.pet.needs.happiness = 10;
  const r = gs.applyActivity('play:toy_ball', { happiness: 10 }, { kind: 'play_ball', now: T0 });
  assert.equal(r.favorite, true);
  assert.equal(gs.pet.needs.happiness, 10 + 10 * preferences.favoriteMultiplier);
  assert.equal(gs.pet.evolution.activity.play, 1);
  for (let i = 0; i < preferences.discoverAfter; i++) gs.noteActivity('play_ball');
  assert.ok(gs.pet.preferences.discoveredActivities.includes('play_ball'));
  assert.ok(gs.hasMemory('favorite_pastime'));
});

test('disliked food: eaten reluctantly and remembered', () => {
  const gs = newPet();
  gs.pet.needs.hunger = 30;
  gs.pet.needs.happiness = 50;
  const r = gs.feed('spicy_pepper', T0);
  assert.equal(r.disliked, true);
  assert.equal(gs.pet.needs.happiness, 46);
  assert.ok(gs.pet.preferences.dislikedFoods.includes('spicy_pepper'));
});

// ------------------------------------------------------------------ relationship
test('care streak: consecutive days build it, a gap resets it, milestones are marked', () => {
  const rel = createRelationship();
  const R = evolution.relationship;
  assert.deepEqual(markInteraction(rel, R, T0), { streak: 1, milestone: false, grace: false });
  assert.equal(markInteraction(rel, R, T0 + 1000), null, 'same day');
  markInteraction(rel, R, T0 + DAY_MS);
  assert.deepEqual(markInteraction(rel, R, T0 + 2 * DAY_MS), { streak: 3, milestone: true, grace: false });
  assert.equal(streakBonus(rel, R), 1 + 2 * R.streakBonusPerDay);
  markInteraction(rel, R, T0 + 5 * DAY_MS);
  assert.equal(rel.streak, 1);
  assert.equal(rel.best, 3);
  assert.equal(rel.days.length, 4);
});

test('GameState: a streak boosts affection gains', () => {
  const gs = newPet();
  gs.pet.relationship.streak = 11;
  gs.pet.needs.affection = 0;
  gs.adjustNeeds({ affection: 10 });
  assert.equal(gs.pet.needs.affection, 10 * (1 + evolution.relationship.maxBonusDays * evolution.relationship.streakBonusPerDay));
  gs.adjustNeeds({ affection: -5 });
  assert.equal(gs.pet.needs.affection, 15 - 5, 'losses are not boosted');
});

// ------------------------------------------------------------------ save v4
test('v3 saves migrate to v4 and grow to their real age on load', () => {
  const storage = new FakeStorage();
  const old = make(storage, 3);
  old.newGame({ creatureId: 'maple_fox', name: 'Rusty', roomId: 'bedroom', spawn: [250, 222], now: T0, personalityId: 'curious' });
  old.data.pet.personality = { primary: 'curious', revealed: false, discoveredTraits: [] };
  for (const k of ['relationship', 'birthdays']) delete old.data.pet[k];
  old.data.pet.evolution = { points: { meals: 3, healthy: 2 } };
  old.data.pet.preferences = { discoveredFoods: ['berry_tart'], discoveredActivities: [] };
  old.save(T0);
  assert.equal(JSON.parse(storage.getItem('g')).version, 3);

  const gs = make(storage);
  const res = gs.load(T0 + 30 * HOUR_MS);
  assert.equal(res.ok, true);
  const p = gs.pet.personality;
  assert.equal(p.primary, 'curious');
  assert.ok(p.secondary && p.secondary !== 'curious');
  assert.deepEqual(p.clues, { primary: 0, secondary: 0 });
  assert.equal(gs.pet.evolution.points.healthy, 2, 'old evolution points kept');
  assert.ok(gs.pet.evolution.care.seconds > 0, 'time away counted in the care log');
  assert.deepEqual(gs.pet.preferences.discoveredFoods, ['berry_tart']);
  assert.ok(Array.isArray(gs.pet.preferences.dislikedFoods));
  assert.equal(gs.pet.stage, 'child', 'grew up while away');
});
