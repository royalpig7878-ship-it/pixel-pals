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
import weather from '../src/data/weather.json' with { type: 'json' };
import routines from '../src/data/routines.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import sounds from '../src/data/sounds.json' with { type: 'json' };
import { seasonFor, weatherFor, weatherBlock, decorationsFor, routinePeriod, routineWeights, periodDay, momentDone, markMoment, momentChance } from '../src/systems/WeatherSystem.js';

const Data = { personalities, needs, eggs, furniture, food, items, evolution, preferences, shop, progression, minigames, rooms, surfaces, garden, recipes, tricks, family, behaviors, weather, routines, creatures: resolveCreatures(rawCreatures, animationSets, evolution) };

class FakeStorage {
  constructor() { this.m = new Map(); }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
}
const make = (storage = new FakeStorage(), version = SAVE_VERSION) => new GameStateStore().init({
  saveSystem: new SaveSystem({ key: 'g', version, storage, migrations: MIGRATIONS }), content: Data,
});

// Weather, seasons and the daily routine (expansion phase 3, ADR-48).
const source = ['BehaviorSystem', 'HomeActivities', 'LivingBehaviors', 'RoutineBehaviors']
  .map((f) => fs.readFileSync(`src/systems/${f}.js`, 'utf8')).join('\n');
const isBehavior = (name) => new RegExp(`\\basync ${name}\\(`).test(source);
const at = (y, m, d, h = 12, min = 0) => new Date(y, m - 1, d, h, min);

test('every month has one season; the south has them the other way round', () => {
  const seen = Object.values(weather.seasons).flat().sort((a, b) => a - b);
  assert.deepEqual(seen, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(seasonFor(at(2026, 12, 20), weather), 'winter');
  assert.equal(seasonFor(at(2026, 7, 1), weather), 'summer');
  assert.equal(seasonFor(at(2026, 12, 20), { ...weather, hemisphere: 'south' }), 'summer');
  assert.equal(seasonFor(at(2026, 4, 2), { ...weather, hemisphere: 'south' }), 'autumn');
});

test('the weather holds for a few hours, then may change; snow only in winter', () => {
  const a = weatherFor(at(2026, 12, 20, 9, 5).getTime(), weather, 'seed');
  const b = weatherFor(at(2026, 12, 20, 11, 55).getTime(), weather, 'seed');
  assert.equal(weatherBlock(at(2026, 12, 20, 9), weather), weatherBlock(at(2026, 12, 20, 11, 59), weather));
  assert.deepEqual(a, b, 'the same all through one block');
  const count = {};
  for (let day = 0; day < 365; day++) {
    for (let h = 0; h < 24; h += weather.changeHours) {
      const w = weatherFor(new Date(2026, 0, 1 + day, h).getTime(), weather, 'seed');
      count[`${w.season}:${w.kind}`] = (count[`${w.season}:${w.kind}`] ?? 0) + 1;
      assert.ok(weather.kinds[w.kind], w.kind);
    }
  }
  for (const s of ['spring', 'summer', 'autumn']) assert.equal(count[`${s}:snow`] ?? 0, 0, `no snow in ${s}`);
  const winter = Object.entries(count).filter(([k]) => k.startsWith('winter:'));
  const all = winter.reduce((n, [, v]) => n + v, 0);
  const share = (count['winter:snow'] ?? 0) / all;
  assert.ok(share > 0.2 && share < 0.5, `snow ${share.toFixed(2)} of winter`);
  assert.ok(count['summer:clear'] > count['summer:rain'] * 2, 'summer is mostly sunny');
  // different saves see different skies
  const other = Array.from({ length: 30 }, (_, d) => weatherFor(new Date(2026, 11, 1 + d, 12).getTime(), weather, 'other').kind).join();
  const mine = Array.from({ length: 30 }, (_, d) => weatherFor(new Date(2026, 11, 1 + d, 12).getTime(), weather, 'seed').kind).join();
  assert.notEqual(other, mine);
});

test('weather data: pictures, particles and sounds all exist', () => {
  const images = new Map(assets.images.map((i) => [i.key, i.url]));
  for (const t of ['garden_sky_overcast_day', 'garden_sky_overcast_sunset', 'garden_sky_overcast_night', 'snow_cover', ...weather.decorations.map((d) => d.texture)]) {
    assert.ok(images.has(t), `picture ${t}`);
    assert.ok(fs.existsSync(`public/${images.get(t)}`), `${t}: file`);
  }
  for (const fx of ['rain', 'snow', 'drop', ...Object.values(weather.seasonal).map((s) => s.gardenFx)]) assert.ok(assets.frameNames.fx.includes(fx), `fx ${fx}`);
  for (const k of Object.values(weather.kinds)) for (const key of Object.values(k.ambience ?? {})) assert.ok(sounds.ambience[key], `sound ${key}`);
  for (const kind of Object.keys(weather.announce)) assert.ok(weather.kinds[kind], kind);
  for (const season of Object.keys(weather.chances)) assert.ok(weather.seasons[season], season);
  // a window's glass sits inside its picture
  for (const [id, f] of Object.entries(furniture).filter(([, f]) => f.glass)) {
    const [x, y, w, h] = f.glass;
    assert.ok(x >= 0 && y >= 0 && x + w <= f.size[0] && y + h <= f.size[1], `${id}: glass`);
  }
  assert.deepEqual(decorationsFor(at(2026, 12, 20), weather).map((d) => d.texture), ['season_wreath']);
  assert.deepEqual(decorationsFor(at(2026, 6, 1), weather).map((d) => d.texture), ['season_lanterns']);
  assert.deepEqual(decorationsFor(at(2026, 4, 1), weather).map((d) => d.texture), ['season_garland']);
  assert.deepEqual(decorationsFor(at(2026, 10, 1), weather).map((d) => d.texture), ['season_pumpkins']);
  assert.deepEqual(decorationsFor(at(2026, 11, 1), weather).map((d) => d.texture), ['season_leaves']);
  assert.deepEqual(decorationsFor(at(2026, 1, 10), weather), []);
});

test('the routine covers every hour of the day once, and names real behaviours', () => {
  for (let h = 0; h < 24; h++) {
    const hits = routines.periods.filter((p) => (p.from <= p.to ? h >= p.from && h < p.to : h >= p.from || h < p.to));
    assert.equal(hits.length, 1, `hour ${h}`);
  }
  for (const p of routines.periods) {
    if (p.moment) assert.ok(isBehavior(p.moment), `${p.id}: ${p.moment}`);
    for (const name of Object.keys(p.weights ?? {})) assert.ok(isBehavior(name), `${p.id}: ${name}`);
  }
  const moments = new Set(routines.periods.map((p) => p.moment).filter(Boolean));
  for (const [id, m] of Object.entries(routines.personality)) {
    assert.ok(personalities[id], id);
    for (const name of Object.keys(m)) assert.ok(moments.has(name), `${id}: ${name}`);
  }
  for (const name of ['watchWeather', 'shakeOff', 'snowPlay']) assert.ok(isBehavior(name), name);
});

test('routine periods, nudged weights and once-a-period moments', () => {
  assert.equal(routinePeriod(at(2026, 12, 20, 7), routines).id, 'morning');
  assert.equal(routinePeriod(at(2026, 12, 20, 13), routines).id, 'afternoon');
  assert.equal(routinePeriod(at(2026, 12, 20, 23, 30), routines).id, 'night');
  const night = routinePeriod(at(2026, 12, 21, 3), routines);
  assert.equal(night.id, 'night');
  assert.equal(periodDay(at(2026, 12, 21, 3), night), '2026-12-20', 'after midnight is still last night');
  const morning = routinePeriod(at(2026, 12, 20, 7), routines);
  const w = routineWeights({ nap: 2, window: 1, play: 1 }, morning);
  assert.equal(w.nap, 2 * morning.weights.nap);
  assert.equal(w.play, 1, 'untouched');
  assert.equal(w.stretch, undefined, 'nothing new is added');
  const habits = {};
  assert.equal(momentDone(habits.routine, at(2026, 12, 20, 7), morning), false);
  markMoment(habits, at(2026, 12, 20, 7), morning);
  assert.equal(momentDone(habits.routine, at(2026, 12, 20, 8, 30), morning), true, 'once a morning');
  assert.equal(momentDone(habits.routine, at(2026, 12, 21, 7), morning), false, 'tomorrow again');
  for (let i = 0; i < 20; i++) markMoment(habits, at(2026, 11, 1 + i, 7), morning);
  assert.ok(habits.routine.done.length <= 10, 'the record stays small');
  assert.ok(momentChance(routines, morning, 'lazy') < momentChance(routines, morning, 'playful'), 'lazy pets sleep in');
  assert.equal(momentChance(routines, routinePeriod(at(2026, 12, 20, 10), routines), 'playful'), 0, 'mid-morning has no moment');
});

test('the game state knows the weather; the routine is on unless turned off', () => {
  const gs = make();
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'lazy', roomId: 'bedroom', spawn: [250, 222], now: Date.now() });
  assert.ok(weather.kinds[gs.weather.kind]);
  gs.weatherOverride = 'snow';
  assert.equal(gs.weather.kind, 'snow');
  assert.equal(gs.weather.cover, true);
  gs.weatherOverride = null;
  assert.equal(gs.settings.routines, true);
  gs.setSetting('routines', false);
  assert.equal(gs.settings.routines, false);
});
