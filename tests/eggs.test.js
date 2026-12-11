import { test } from 'node:test';
import assert from 'node:assert/strict';
import eggs from '../src/data/eggs.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import {
  weightedChoice, rollEggOffer, creatureOdds, rollCreature, eggProgress, createEggRecord, warmEgg, sanitizeName, NAME_MAX,
} from '../src/systems/EggSystem.js';

// Deterministic PRNG for distribution tests.
function seeded(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('weightedChoice respects weights and skips zero weights', () => {
  const r = seeded(1);
  const counts = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 20000; i++) counts[weightedChoice(['a', 'b', 'c'], (x) => ({ a: 1, b: 3, c: 0 })[x], r)]++;
  assert.equal(counts.c, 0);
  assert.ok(Math.abs(counts.b / 20000 - 0.75) < 0.02, `b ratio ${counts.b / 20000}`);
  assert.equal(weightedChoice([], () => 1), null);
});

test('egg offer always includes the starter egg and never repeats', () => {
  const r = seeded(7);
  for (let i = 0; i < 200; i++) {
    const offer = rollEggOffer(eggs, r);
    assert.equal(offer.length, eggs.offer.count);
    assert.equal(offer[0], 'meadow_egg');
    assert.equal(new Set(offer).size, offer.length);
  }
});

test('creature odds sum to 1 and match observed hatch rates', () => {
  for (const [id, egg] of Object.entries(eggs.eggs)) {
    const odds = creatureOdds(egg, creatures, eggs.rarities);
    const sum = odds.reduce((s, o) => s + o.chance, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `${id} odds sum ${sum}`);
    const r = seeded(id.length * 13);
    const N = 20000;
    const seen = {};
    for (let i = 0; i < N; i++) { const c = rollCreature(egg, creatures, eggs.rarities, r); seen[c] = (seen[c] ?? 0) + 1; }
    for (const o of odds) assert.ok(Math.abs((seen[o.creature] ?? 0) / N - o.chance) < 0.02, `${id}/${o.creature}`);
  }
});

test('incubation progress, crack stages and warming', () => {
  const def = { hatchMinutes: 10, warmSecondsPerPat: 30, maxWarmSeconds: 60 };
  const egg = createEggRecord({ eggType: 'x', eggDef: def, creatureId: 'c', now: 0, uid: 'e' });
  assert.deepEqual(eggProgress(egg, 0), { progress: 0, remainingMs: 600_000, ready: false, crack: 0 });
  assert.equal(eggProgress(egg, 420_000).crack, 1);
  assert.equal(eggProgress(egg, 540_000).crack, 2);
  assert.equal(eggProgress(egg, 580_000).crack, 3);
  assert.equal(eggProgress(egg, 600_000).ready, true);
  assert.equal(warmEgg(egg, def), 30);
  assert.equal(warmEgg(egg, def), 30);
  assert.equal(warmEgg(egg, def), 0); // capped
  assert.equal(eggProgress(egg, 0).remainingMs, 540_000);
  assert.equal(eggProgress(egg, 10 ** 9).progress, 1);
});

test('names are sanitized to the pixel font and length limit', () => {
  assert.equal(sanitizeName('  Pip  '), 'Pip');
  assert.equal(sanitizeName('Mr. Bean-Jr'), 'Mr. Bean-J');
  assert.equal(sanitizeName('<script>'), 'script');
  assert.equal(sanitizeName('a    b'), 'a b');
  assert.equal(sanitizeName(''), '');
  assert.equal(sanitizeName(null), '');
  assert.ok(sanitizeName('x'.repeat(50)).length === NAME_MAX);
});
