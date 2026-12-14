// Phase 7: layouts, placement rules, path-finding, surfaces, home shop and the v6 save migration.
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
import { resolveCreatures } from '../src/data/resolve.js';
import { decorIconOrder, SURFACE_KINDS } from '../src/data/decor-icons.js';
import { createGrid, findPath, reachableFrom, nearestCell, segmentHits, contains } from '../src/systems/Pathfinder.js';
import {
  effectiveRoom, effectiveRooms, findAction, missingEssentials, placementProblem, clampPlacement, findSpot, defaultItems, roomMismatch,
} from '../src/systems/LayoutSystem.js';
import { validateDoors, activityMenu } from '../src/systems/HomeNavigation.js';
import { itemDef, countOf } from '../src/systems/InventorySystem.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';
import { GameStateStore, MIGRATIONS } from '../src/core/GameState.js';
import { SAVE_VERSION, EVENTS } from '../src/config/constants.js';

const resolved = resolveCreatures(creatures, animationSets, evolution);
const content = { needs, creatures: resolved, personalities, eggs, food, items, evolution, preferences, shop, progression, minigames, rooms, furniture, surfaces };
const WALK = { x1: 18, y1: 178, x2: 462, y2: 258 };

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), raw: m };
}
function newGame(storage = memoryStorage()) {
  const gs = new GameStateStore();
  gs.init({ saveSystem: new SaveSystem({ storage, key: 'k', version: SAVE_VERSION, migrations: MIGRATIONS }), content });
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', roomId: 'bedroom', spawn: [250, 222] });
  gs.player.coins = 5000;
  return { gs, storage };
}
const at = (gs, room, uid) => gs.rooms[room].furniture.find((p) => p.uid === uid);

// ------------------------------------------------------------------ data
test('every default layout obeys the placement rules the player has to follow', () => {
  for (const [id, room] of Object.entries(rooms)) {
    for (const p of room.furniture) {
      if (p.door) continue;
      const others = room.furniture.filter((o) => o.uid !== p.uid);
      assert.equal(placementProblem(room, furniture, others, p), null, `${id}: ${p.uid}`);
    }
  }
});

test('furniture "size" matches the art, and everything has a name, description and thumbnail', () => {
  for (const [id, def] of Object.entries(furniture)) {
    if (!def.texture) continue;
    const png = fs.readFileSync(new URL(`../public/${def.texture.url}`, import.meta.url));
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20);
    if (def.texture.frameWidth) assert.ok(def.size[0] === def.texture.frameWidth && def.size[1] === h && w % def.size[0] === 0, id);
    else assert.deepEqual(def.size, [w, h], id);
    assert.ok(def.name && def.description, id);
    for (const a of def.activities ?? []) assert.ok(def.actions[a.action] || def.actions.primary === a.action, `${id}: ${a.action}`);
  }
  const sheet = fs.readFileSync(new URL('../public/assets/ui/decor_icons.png', import.meta.url));
  const frames = (sheet.readUInt32BE(16) / 40) * (sheet.readUInt32BE(20) / 32);
  const n = decorIconOrder(furniture, surfaces).length;
  assert.ok(frames >= n && frames - n < 10, `icon sheet has ${frames} frames for ${n} pieces: run npm run assets`);
});

test('surfaces have textures, rooms use known ones, starter surfaces are free', () => {
  const keys = new Set(assets.images.map((i) => i.key));
  for (const kind of SURFACE_KINDS) for (const [id, s] of Object.entries(surfaces[kind])) {
    assert.ok(keys.has(s.texture), id);
    assert.equal(!!s.starter, !shop.stock[id], `${id} is either a starter or for sale`);
  }
  const byTexture = (kind, t) => Object.values(surfaces[kind]).find((s) => s.texture === t);
  for (const [id, r] of Object.entries(rooms)) {
    if (!r.outdoor) assert.ok(byTexture('wallpaper', r.surfaces.wallpaper.texture)?.starter, id);
    for (const [kind, slot] of [['panel', 'wainscot'], ['floor', 'floor']]) assert.equal(!!byTexture(kind, r.surfaces[slot].texture).outdoor, !!r.outdoor, `${id} ${kind}`);
    assert.ok(byTexture('panel', r.surfaces.wainscot.texture)?.starter, id);
    assert.ok(byTexture('floor', r.surfaces.floor.texture)?.starter, id);
  }
});

test('home shop: every tab fits its grid, ids never clash with foods and items', () => {
  const size = { pet: 27, home: 14 };
  for (const t of shop.tabs) {
    const n = Object.values(shop.stock).filter((e) => e.tab === t.id).length;
    assert.ok(n > 0 && n <= size[t.section], `${t.id}: ${n}`);
  }
  const surfaceIds = SURFACE_KINDS.flatMap((k) => Object.keys(surfaces[k]));
  const all = [...Object.keys(food.foods), ...Object.keys(items.items), ...Object.keys(furniture), ...surfaceIds];
  assert.equal(new Set(all).size, all.length);
  for (const theme of ['ocean', 'forest', 'candy', 'space']) {
    for (const k of SURFACE_KINDS) assert.ok(Object.values(surfaces[k]).some((s) => s.theme === theme), `${theme} ${k}`);
    assert.ok(Object.entries(furniture).filter(([id, f]) => f.theme === theme && shop.stock[id]).length >= 4, theme);
  }
});

// ------------------------------------------------------------------ path-finding
test('segmentHits: crossing, touching and missing a box', () => {
  const r = { x: 10, y: 10, w: 10, h: 10 };
  assert.ok(segmentHits({ x: 0, y: 15 }, { x: 30, y: 15 }, r));
  assert.ok(!segmentHits({ x: 0, y: 5 }, { x: 30, y: 5 }, r));
  assert.ok(!segmentHits({ x: 0, y: 10 }, { x: 30, y: 10 }, r), 'sliding along the edge is fine');
  assert.ok(!segmentHits({ x: 0, y: 15 }, { x: 8, y: 15 }, r));
});

test('paths go around furniture and never through it', () => {
  const rects = [{ x: 200, y: 178, w: 20, h: 60 }, { x: 300, y: 200, w: 30, h: 58 }];
  const grid = createGrid(WALK, rects);
  const from = { x: 100, y: 200 }, to = { x: 420, y: 230 };
  const path = findPath(grid, from, to);
  assert.deepEqual(path[path.length - 1], to);
  let prev = from;
  for (const p of path) {
    for (const r of rects) assert.ok(!segmentHits(prev, p, r), JSON.stringify(path));
    prev = p;
  }
  assert.deepEqual(findPath(createGrid(WALK, []), from, to), [to], 'nothing in the way: a straight line');
});

test('an unreachable goal leads to the closest reachable point', () => {
  const grid = createGrid(WALK, [{ x: 240, y: 170, w: 20, h: 100 }]); // a wall across the room
  const path = findPath(grid, { x: 100, y: 220 }, { x: 400, y: 220 });
  const end = path[path.length - 1];
  assert.ok(end.x < 240 && end.x > 200, `stopped at ${end.x}`);
  assert.ok(!reachableFrom(grid, 100, 220).has(nearestCell(grid, 400, 220)));
});

// ------------------------------------------------------------------ placement rules
test('placement: zones, doors, overlaps and blocked paths', () => {
  const room = rooms.living_room;
  const others = room.furniture;
  const why = (id, x, y, list = others) => placementProblem(room, furniture, list, { uid: 'new', id, x, y });
  assert.equal(why('plant_cactus', 240, 100), 'zone', 'a plant does not stand on the wall');
  assert.equal(why('clock_cuckoo', 240, 220), 'zone', 'a clock does not hang on the floor');
  assert.equal(why('plant_cactus', 30, 180), 'door');
  assert.equal(why('clock_cuckoo', 30, 140), 'door');
  assert.equal(why('plant_cactus', 160, 182), 'overlap', 'inside the sofa');
  assert.equal(why('clock_cuckoo', 262, 80), 'overlap', 'on top of a picture');
  assert.equal(why('plant_cactus', 240, 200), null);
  assert.equal(why('rug_heart', 160, 210), null, 'rugs fit under anything');
  // a sofa in front of the bedroom door plus a fish tank beside it would shut the door in
  const doors = others.filter((p) => p.door);
  const sofa = { uid: 's', id: 'sofa_peach', x: 51, y: 201 };
  assert.equal(placementProblem(room, furniture, doors, sofa), null, 'the sofa alone leaves a way out');
  assert.equal(why('fish_tank', 114, 184, doors), null, 'so does the tank alone');
  assert.equal(why('fish_tank', 114, 184, [...doors, sofa]), 'blocks');
});

test('clampPlacement keeps pieces on their wall or floor and inside the room', () => {
  const room = rooms.bedroom;
  for (const [id, def] of Object.entries(furniture)) {
    if (!def.texture || def.category === 'door') continue;
    for (const [x, y] of [[-50, -50], [600, 400], [240, 120], [240, 160]]) {
      const p = clampPlacement(room, def, x, y);
      assert.ok(p.x - def.size[0] / 2 >= 0 && p.x + def.size[0] / 2 <= 480, `${id} x`);
      if (def.layer === 'wall') assert.ok(p.y - def.size[1] >= 0 && p.y <= 148, `${id} y ${p.y}`);
      else assert.ok(p.y >= 160 && p.y <= 270, `${id} y ${p.y}`);
      assert.deepEqual(clampPlacement(room, def, p.x, p.y), p, `${id}: clamping twice changes nothing`);
    }
  }
});

test('findSpot finds room for every piece in every default room (or the room is honestly full)', () => {
  for (const [roomId, room] of Object.entries(rooms)) {
    let none = 0;
    for (const [id, def] of Object.entries(furniture)) {
      if (!def.texture || def.category === 'door' || roomMismatch(room, def)) continue;
      const spot = findSpot(room, furniture, room.furniture, id, { x: 240, y: 200 });
      if (!spot) { none++; continue; }
      assert.equal(placementProblem(room, furniture, room.furniture, { uid: '?', id, ...spot }), null, `${roomId}: ${id}`);
    }
    assert.ok(none <= 6, `${roomId}: ${none} pieces have no free spot`);
  }
});

// ------------------------------------------------------------------ effective rooms
test('no saved layout = the room exactly as in rooms.json', () => {
  for (const id of Object.keys(rooms)) assert.equal(effectiveRoom(rooms, furniture, surfaces, id, undefined), rooms[id]);
});

test('a customised room keeps its doors, swaps surfaces and offers the right activities', () => {
  const layout = {
    items: [...defaultItems(rooms.bedroom).filter((p) => p.uid !== 'bedroom_bed'), { uid: 'x1', id: 'toy_piano', x: 240, y: 200 }, { uid: 'gone', id: 'not_in_the_game', x: 1, y: 1 }],
    wallpaper: 'wallpaper_space', floor: 'nope',
  };
  const all = effectiveRooms(rooms, furniture, surfaces, { bedroom: layout });
  const b = all.bedroom;
  assert.deepEqual(validateDoors(all, 'bedroom'), []);
  assert.equal(b.surfaces.wallpaper.texture, 'wallpaper_space');
  assert.equal(b.surfaces.wallpaper.bottom, rooms.bedroom.surfaces.wallpaper.bottom);
  assert.equal(b.surfaces.floor.texture, rooms.bedroom.surfaces.floor.texture, 'unknown surface ids are ignored');
  assert.ok(!b.furniture.some((p) => p.id === 'not_in_the_game'), 'unknown furniture ids are skipped');
  const labels = activityMenu(all, furniture, 'bedroom', resolved.mochi_kit).here.map((a) => a.label);
  assert.ok(!labels.includes('Go to bed') && labels.includes('Play the piano') && labels.includes('Look outside'), labels.join());
  assert.equal(rooms.bedroom.surfaces.wallpaper.texture, 'wallpaper_rose_stripes', 'the game data itself is untouched');
});

test('findAction prefers a room, then menu order; missing essentials are reported', () => {
  assert.deepEqual(findAction(rooms, furniture, 'gaze', 'kitchen'), { room: 'kitchen', uid: 'kitchen_window', id: 'window_curtained' });
  assert.equal(findAction(rooms, furniture, 'bedtime').uid, 'bedroom_bed');
  assert.equal(findAction(rooms, furniture, 'fly'), null);
  assert.deepEqual(missingEssentials(rooms, furniture), []);
  const all = effectiveRooms(rooms, furniture, surfaces, { kitchen: { items: [] } });
  assert.deepEqual(missingEssentials(all, furniture), ['food bowl']);
});

// ------------------------------------------------------------------ GameState
test('buy, place, move, put away: furniture is never lost or duplicated', () => {
  const { gs } = newGame();
  assert.equal(gs.placeFurniture('bedroom', 'fish_tank', 240, 200).reason, 'none');
  assert.ok(gs.buyItem('fish_tank').ok);
  assert.equal(gs.itemCount('fish_tank'), 1);
  const spot = gs.findSpot('bedroom', 'fish_tank', { x: 240, y: 200 });
  const placed = gs.placeFurniture('bedroom', 'fish_tank', spot.x, spot.y);
  assert.ok(placed.ok && placed.isNew);
  assert.equal(gs.itemCount('fish_tank'), 0);
  assert.equal(gs.placedCount('fish_tank'), 1);

  const to = gs.findSpot('bedroom', 'fish_tank', { x: 300, y: 240 });
  assert.ok(gs.moveFurniture('bedroom', placed.uid, to.x, to.y).ok);
  assert.deepEqual([at(gs, 'bedroom', placed.uid).x, at(gs, 'bedroom', placed.uid).y], [to.x, to.y]);
  const bed = at(gs, 'bedroom', 'bedroom_bed');
  assert.equal(gs.moveFurniture('bedroom', placed.uid, bed.x, bed.y).reason, 'overlap');
  assert.equal(at(gs, 'bedroom', placed.uid).x, to.x, 'a refused move changes nothing');

  assert.ok(gs.storeFurniture('bedroom', placed.uid).ok);
  assert.equal(gs.itemCount('fish_tank'), 1);
  assert.equal(gs.placedCount('fish_tank'), 0);
  assert.equal(gs.storeFurniture('bedroom', 'bedroom_door_bath').reason, 'fixed', 'doors stay');
  assert.equal(gs.moveFurniture('bedroom', 'bedroom_door_bath', 200, 158).reason, 'fixed');
});

test('the bed can move to another room; its default slot is reused when it comes home', () => {
  const { gs } = newGame();
  const bed = at(gs, 'bedroom', 'bedroom_bed');
  gs.storeFurniture('bedroom', 'bedroom_bed');
  assert.deepEqual(gs.missingEssentials, ['bed']);
  gs.storeFurniture('living_room', 'living_sofa');
  const spot = gs.findSpot('living_room', 'bed_cozy', { x: 160, y: 190 });
  const res = gs.placeFurniture('living_room', 'bed_cozy', spot.x, spot.y);
  assert.ok(res.ok && !res.isNew, 'the starter bed is not "new"');
  assert.deepEqual(gs.missingEssentials, []);
  assert.ok(gs.rooms.living_room.activities.some((a) => a.action === 'bedtime' && a.furniture === res.uid));
  assert.equal(gs.whereIs('bedtime'), rooms.living_room.name);
  gs.storeFurniture('living_room', res.uid);
  assert.equal(gs.placeFurniture('bedroom', 'bed_cozy', bed.x, bed.y).uid, 'bedroom_bed');
});

test('surfaces: buy once, use everywhere; counts for the achievement', () => {
  const { gs } = newGame();
  assert.equal(gs.setSurface('bedroom', 'wallpaper_ocean').reason, 'none');
  assert.ok(gs.buyItem('wallpaper_ocean').ok);
  assert.equal(gs.buyItem('wallpaper_ocean').reason, 'owned');
  assert.equal(gs.buyItem('wallpaper_mint').ok, false, 'starter surfaces are not for sale');
  for (const r of ['bedroom', 'kitchen']) {
    assert.ok(gs.setSurface(r, 'wallpaper_ocean').changed);
    assert.equal(gs.surfaceIn(r, 'wallpaper'), 'wallpaper_ocean');
  }
  assert.equal(gs.setSurface('kitchen', 'wallpaper_ocean').changed, false);
  assert.ok(gs.setSurface('bedroom', 'floor_foam').ok, 'starter floors work in any room');
  assert.ok(gs.setSurface('bedroom', 'wainscot_walnut').ok);
  assert.equal(gs.rooms.bedroom.surfaces.wainscot.texture, 'wainscot_walnut');
  assert.ok(gs.player.achievements.painter);
  assert.equal(gs.layouts.bedroom.items, undefined, 'painting a wall does not freeze the furniture layout');
});

test('placing new kinds of furniture counts once per kind', () => {
  const { gs } = newGame();
  for (const id of ['plant_cactus', 'plant_cactus', 'plant_flowers', 'plant_monstera']) {
    gs.buyItem(id);
    const s = gs.findSpot('playroom', id, { x: 240, y: 200 });
    assert.ok(gs.placeFurniture('playroom', id, s.x, s.y).ok);
  }
  assert.equal(gs.player.stats.decorated, 2, 'the second cactus and the monstera (a starter piece) do not count');
});

test('reset: original look back, extras in storage, pieces used elsewhere stay there', () => {
  const { gs } = newGame();
  gs.buyItem('rug_wave');
  gs.placeFurniture('bedroom', 'rug_wave', 240, 250);
  gs.storeFurniture('bedroom', 'bedroom_plant');
  gs.setSurface('bedroom', 'floor_foam');
  assert.deepEqual(gs.resetRoom('bedroom'), { missing: 0 });
  assert.equal(gs.layouts.bedroom, undefined);
  assert.deepEqual(gs.rooms.bedroom, rooms.bedroom);
  assert.equal(gs.itemCount('rug_wave'), 1);
  assert.equal(gs.itemCount('plant_monstera'), 0);

  gs.storeFurniture('bedroom', 'bedroom_plant');
  const s = gs.findSpot('playroom', 'plant_monstera', { x: 240, y: 200 });
  gs.placeFurniture('playroom', 'plant_monstera', s.x, s.y);
  assert.deepEqual(gs.resetRoom('bedroom'), { missing: 1 });
  assert.equal(at(gs, 'bedroom', 'bedroom_plant'), undefined);
  assert.equal(gs.placedCount('plant_monstera'), 2, 'kitchen + playroom, none duplicated');
});

test('layouts survive saving and loading, and a new game starts fresh', () => {
  const { gs, storage } = newGame();
  gs.buyItem('rug_galaxy');
  const { uid } = gs.placeFurniture('kitchen', 'rug_galaxy', 200, 240);
  gs.setSurface('kitchen', 'floor_oak');
  gs.save();
  const again = new GameStateStore();
  again.init({ saveSystem: new SaveSystem({ storage, key: 'k', version: SAVE_VERSION, migrations: MIGRATIONS }), content });
  assert.ok(again.load().ok);
  assert.equal(at(again, 'kitchen', uid).id, 'rug_galaxy');
  assert.equal(again.surfaceIn('kitchen', 'floor'), 'floor_oak');
  again.newGame({ creatureId: 'mochi_kit', name: 'Two', roomId: 'bedroom', spawn: [250, 222] });
  assert.deepEqual(again.rooms.kitchen, rooms.kitchen);
});

test('moving a toy in decorate mode overrides where it was last kicked', () => {
  const { gs } = newGame();
  gs.roomState('bedroom').objects.bedroom_ball = { x: 100, y: 240 };
  assert.ok(gs.moveFurniture('bedroom', 'bedroom_ball', 260, 230).ok);
  const o = gs.roomState('bedroom').objects.bedroom_ball;
  assert.ok(o === undefined || o.x === undefined);
});

test('layout changes are announced', () => {
  const { gs } = newGame();
  const seen = [];
  gs.events.on(EVENTS.LAYOUT_CHANGED, (id) => seen.push(id));
  gs.setSurface('bathroom', 'floor_oak');
  gs.storeFurniture('bathroom', 'bathroom_mat');
  assert.deepEqual(seen, ['bathroom', 'bathroom']);
});

test('v5 saves migrate: same home as before, ready to decorate', () => {
  const v5 = { home: { currentRoom: 'kitchen', rooms: { kitchen: { lampOn: false, objects: {} } } }, player: { coins: 5 }, pet: null };
  const v6 = MIGRATIONS[5](structuredClone(v5));
  assert.deepEqual(v6.home, { ...v5.home, layouts: {} });
  assert.ok(MIGRATIONS[SAVE_VERSION - 1] && !MIGRATIONS[SAVE_VERSION], 'one migration per version');
});

test('storage counts come from the inventory', () => {
  assert.equal(itemDef(content, 'fish_tank').kind, 'furniture');
  assert.equal(itemDef(content, 'door_wood'), null, 'doors are not items');
  assert.equal(countOf({}, content, 'floor_oak'), Infinity);
  assert.equal(countOf({}, content, 'floor_moon'), 0);
  assert.ok(contains({ x: 0, y: 0, w: 2, h: 2 }, 1, 1));
});
