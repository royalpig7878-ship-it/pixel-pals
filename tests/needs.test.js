import { test } from 'node:test';
import assert from 'node:assert/strict';
import needsConfig from '../src/data/needs.json' with { type: 'json' };
import { createInitialNeeds, tickNeeds, simulateOffline, mostUrgentNeed, moodOf } from '../src/systems/NeedsSystem.js';

const full = () => ({ hunger: 100, happiness: 100, energy: 100, hygiene: 100, health: 100, affection: 100 });

test('initial needs come from config', () => {
  const n = createInitialNeeds(needsConfig);
  assert.equal(n.hunger, needsConfig.needs.hunger.start);
  assert.deepEqual(Object.keys(n), needsConfig.order);
});

test('needs decay at configured hourly rates and do not mutate input', () => {
  const start = full();
  const out = tickNeeds(start, 3600, needsConfig);
  assert.equal(start.hunger, 100);
  assert.equal(out.hunger, 100 - needsConfig.needs.hunger.decayPerHour);
  assert.equal(out.hygiene, 100 - needsConfig.needs.hygiene.decayPerHour);
  assert.equal(out.health, 100);
});

test('values are clamped to 0..100', () => {
  const out = tickNeeds({ ...full(), hunger: 1 }, 3600 * 10, needsConfig);
  assert.equal(out.hunger, 0);
  const slept = tickNeeds({ ...full(), energy: 99 }, 3600, needsConfig, { sleeping: true });
  assert.equal(slept.energy, 100);
});

test('sleeping regenerates energy and slows happiness decay', () => {
  const start = { ...full(), energy: 20, happiness: 80 };
  const out = tickNeeds(start, 1800, needsConfig, { sleeping: true });
  assert.equal(out.energy, 20 + needsConfig.needs.energy.sleepRegenPerHour / 2);
  assert.ok(out.happiness > 80 - needsConfig.needs.happiness.decayPerHour / 2);
});

test('health drops only when needs are neglected', () => {
  const fine = tickNeeds(full(), 3600, needsConfig);
  assert.equal(fine.health, 100);
  const neglected = tickNeeds({ ...full(), hunger: 5, hygiene: 5 }, 3600, needsConfig);
  assert.ok(neglected.health < 100);
});

test('offline simulation is gentler, respects floors, and caps duration', () => {
  const start = full();
  const week = 7 * 24 * 3600;
  const res = simulateOffline(start, week, needsConfig);
  assert.equal(res.simulatedSeconds, needsConfig.offline.maxHours * 3600);
  for (const k of ['hunger', 'happiness', 'hygiene']) assert.ok(res.needs[k] >= needsConfig.offline.floor, `${k} >= floor`);
  assert.ok(res.needs.health >= needsConfig.offline.healthFloor);
  // 4h away at half rate costs half of what 4h online would
  const online = tickNeeds(start, 4 * 3600, needsConfig);
  const offline = simulateOffline(start, 4 * 3600, needsConfig).needs;
  assert.ok(Math.abs((100 - offline.hunger) - (100 - online.hunger) / 2) < 1e-9);
});

test('offline pet naps when exhausted and wakes when rested', () => {
  const res = simulateOffline({ ...full(), energy: 21 }, 3600, needsConfig);
  assert.equal(res.sleeping, true);
  const rested = simulateOffline({ ...full(), energy: 90 }, 3 * 3600, needsConfig, { sleeping: true });
  assert.equal(rested.sleeping, false);
  // it woke within minutes, then spent the rest of the time awake (slow offline decay)
  assert.ok(rested.needs.energy > 85 && rested.needs.energy < needsConfig.sleep.wakeAbove);
});

test('urgent need and mood helpers', () => {
  assert.equal(mostUrgentNeed(full(), needsConfig), null);
  assert.equal(mostUrgentNeed({ ...full(), hunger: 10, hygiene: 5 }, needsConfig), 'hygiene');
  assert.equal(moodOf(full()), 'happy');
  assert.equal(moodOf({ ...full(), happiness: 10 }), 'sad');
});
