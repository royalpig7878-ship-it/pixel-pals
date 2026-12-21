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

test('every piece of furniture you can tap says what it is for', () => {
  for (const [id, def] of Object.entries(furniture)) {
    if (!def.actions?.primary || def.actions.primary === 'enter') continue;
    assert.ok(typeof def.use === 'string' && def.use.length > 2, `${id}: missing "use"`);
  }
});

test('nothing you can tap is only looked at', () => {
  // (the old "inspect" primary: the pet walked over, showed an emote and nothing else happened)
  for (const [id, def] of Object.entries(furniture)) {
    assert.notEqual(def.actions?.primary, 'inspect', `${id} only gets looked at`);
  }
});

test('the gumball machine gives one gumball a day', () => {
  const s = make();
  s.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222] });
  const day1 = new Date(2026, 11, 20, 10).getTime();
  assert.equal(s.takeDaily('gumball:gumball_machine', 1, day1), true);
  assert.equal(s.takeDaily('gumball:gumball_machine', 1, day1 + 3_600_000), false);
  assert.equal(s.takeDaily('gumball:gumball_machine', 1, day1 + 24 * 3_600_000), true);
});
