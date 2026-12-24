// Phase 3: home navigation, room data integrity and contextual activities.
import { test } from 'node:test';
import { EVENT_BEHAVIORS } from '../src/systems/EventBehaviors.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import rooms from '../src/data/rooms.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };
import creatures from '../src/data/creatures.json' with { type: 'json' };
import assets from '../src/data/assets.json' with { type: 'json' };
import animationSets from '../src/data/animation-sets.json' with { type: 'json' };
import { roomList, doorsOf, findRoute, validateDoors, canPerform, activityMenu, roomWithAction } from '../src/systems/HomeNavigation.js';
import { ANIM_STATES } from '../src/systems/AnimationStateMachine.js';
import { FX_ORDER, ICON_ORDER } from '../tools/art/ui.mjs';

const PHASE3_ROOMS = ['bedroom', 'bathroom', 'kitchen', 'living_room'];
// Things the BehaviorSystem knows how to do (generic timed activities need a "duration").
import { ACTIVITY_ACTIONS, ACTIVITY_BEHAVIORS } from '../src/systems/ActivityBehaviors.js';

const BUILT_IN_ACTIONS = new Set([...ACTIVITY_ACTIONS, 'inspect', 'gaze', 'nudge', 'toggleLight', 'nap', 'play', 'enter', 'bedtime', 'medicine', 'wand', 'games', 'toys', 'garden', 'cook', 'train', 'show', 'dress', 'mop', 'awards']);
// Activities without furniture (room.activities[].behavior): methods of the BehaviorSystem.
const BEHAVIOR_ACTIVITIES = new Set(['forage', 'chase', ...ACTIVITY_BEHAVIORS, ...EVENT_BEHAVIORS]);

test('every room of the brief exists, in menu order', () => {
  assert.deepEqual(roomList(rooms).map((r) => r.id), ['bedroom', 'bathroom', 'living_room', 'kitchen', 'playroom', 'garden']);
  for (const id of PHASE3_ROOMS) assert.ok(rooms[id], id);
});

test('door graph is symmetric and every room is reachable', () => {
  assert.deepEqual(validateDoors(rooms, 'bedroom'), []);
});

test('validateDoors catches broken doors', () => {
  const broken = structuredClone(rooms);
  broken.kitchen.furniture.find((p) => p.door).door.arrive = 'nope';
  assert.ok(validateDoors(broken).some((p) => p.includes("arrival door 'nope'")));
  delete broken.living_room.furniture.find((p) => p.door?.to === 'kitchen').door;
  assert.ok(validateDoors(broken, 'bedroom').some((p) => p.startsWith('kitchen: unreachable')));
});

test('findRoute: shortest chain of doors', () => {
  assert.deepEqual(findRoute(rooms, 'bedroom', 'bedroom'), []);
  const one = findRoute(rooms, 'bedroom', 'bathroom');
  assert.equal(one.length, 1);
  assert.deepEqual(one[0], { from: 'bedroom', to: 'bathroom', exit: 'bedroom_door_bath', arrive: 'bathroom_door_bedroom' });
  const far = findRoute(rooms, 'bathroom', 'kitchen');
  assert.deepEqual(far.map((h) => h.to), ['bedroom', 'living_room', 'kitchen']);
  // every hop leaves through a door of the room it is in and arrives at a door of the next room
  for (const hop of far) {
    assert.ok(doorsOf(rooms, hop.from).some((d) => d.uid === hop.exit));
    assert.ok(doorsOf(rooms, hop.to).some((d) => d.uid === hop.arrive));
  }
  for (const a of PHASE3_ROOMS) for (const b of PHASE3_ROOMS) assert.ok(findRoute(rooms, a, b), `${a}->${b}`);
});

test('findRoute: unknown or locked rooms', () => {
  assert.equal(findRoute(rooms, 'bedroom', 'attic'), null);
  const locked = structuredClone(rooms);
  locked.kitchen.unlocked = false;
  assert.equal(findRoute(locked, 'bedroom', 'kitchen'), null);
});

test('every furniture placement exists, has a texture file and unique uid', () => {
  const uids = new Set();
  for (const [roomId, room] of Object.entries(rooms)) {
    for (const p of room.furniture) {
      assert.ok(furniture[p.id], `${roomId}: unknown furniture ${p.id}`);
      assert.ok(!uids.has(p.uid), `duplicate uid ${p.uid}`);
      uids.add(p.uid);
    }
  }
  for (const [id, def] of Object.entries(furniture)) {
    assert.ok(fs.existsSync(`public/${def.texture.url}`), `${id}: missing ${def.texture.url}`);
    if (def.light) assert.ok(def.light.offset && def.light.radius, `${id}: light needs offset & radius`);
    for (const frame of Object.values(def.frames ?? {})) assert.ok(def.texture.frameWidth, `${id}: frames need a frameWidth`);
  }
});

test('every room surface texture is a loaded asset', () => {
  const images = new Set(assets.images.map((i) => i.key));
  for (const [id, room] of Object.entries(rooms)) {
    const s = room.surfaces;
    assert.ok(room.outdoor ? s.sky.day && s.sky.sunset && s.sky.night : s.wallpaper, `${id}: something behind the furniture`);
    for (const t of [s.wallpaper?.texture, ...Object.values(s.sky ?? {}), s.wainscot?.texture, s.molding?.texture, s.baseboard?.texture, s.floor.texture, s.shading]) {
      if (t) assert.ok(images.has(t), `${id}: texture '${t}' not in assets.json`);
    }
    const w = room.walkable;
    assert.ok(w.x1 < w.x2 && w.y1 < w.y2, `${id}: walkable`);
  }
});

test('furniture actions are all implemented', () => {
  for (const [id, def] of Object.entries(furniture)) {
    const actions = def.actions ?? {};
    for (const [name, cfg] of Object.entries(actions)) {
      if (name === 'primary') continue;
      assert.ok(BUILT_IN_ACTIONS.has(name) || Array.isArray(cfg.duration), `${id}.${name}: unknown action without duration`);
      if (cfg.anim) assert.ok(ANIM_STATES[cfg.anim]?.loop, `${id}.${name}: anim '${cfg.anim}' must be a loop state`);
      if (cfg.settle) assert.ok(ANIM_STATES[cfg.settle]?.loop, `${id}.${name}: settle '${cfg.settle}'`);
      if (cfg.fx) assert.ok(assets.frameNames.fx.includes(cfg.fx), `${id}.${name}: fx '${cfg.fx}'`);
      for (const k of ['state', 'after']) {
        if (cfg[k]) assert.ok(def.frames?.[cfg[k]] !== undefined || def.animations?.[cfg[k]], `${id}.${name}: ${k} '${cfg[k]}'`);
      }
    }
    if (actions.primary) assert.ok(BUILT_IN_ACTIONS.has(actions.primary) || actions[actions.primary], `${id}: primary '${actions.primary}'`);
  }
});

test('room activities point at real furniture with that action', () => {
  for (const [id, room] of Object.entries(rooms)) {
    for (const a of room.activities ?? []) {
      if (a.behavior) {
        assert.ok(BEHAVIOR_ACTIVITIES.has(a.behavior), `${id}/${a.id}: ${a.behavior}`);
        continue;
      }
      const p = room.furniture.find((f) => f.uid === a.furniture);
      assert.ok(p, `${id}/${a.id}: furniture ${a.furniture} not in room`);
      const actions = furniture[p.id].actions;
      assert.ok(actions[a.action] || actions.primary === a.action, `${id}/${a.id}: ${p.id} has no '${a.action}'`);
    }
  }
  // the brief's core activities are covered
  const all = Object.values(rooms).flatMap((r) => r.activities.map((a) => a.action));
  for (const need of ['nap', 'bathe', 'shower', 'mop', 'brush', 'eat', 'cook', 'watch', 'rest', 'play', 'games', 'train', 'show', 'dress', 'garden']) assert.ok(all.includes(need), need);
});

test('contextual activity menu: current room first, the rest labelled', () => {
  const cat = { category: 'cats' };
  const dog = { category: 'dogs' };
  const m = activityMenu(rooms, furniture, 'bathroom', cat);
  assert.deepEqual(m.here.map((a) => a.id), ['bath', 'shower', 'brush', 'medicine', 'duck', 'towel', 'mop', 'dryer', 'bubble_pop']);
  assert.ok(m.here.every((a) => a.here && a.room === 'bathroom'));
  assert.ok(m.elsewhere.every((a) => !a.here && a.room !== 'bathroom' && a.roomName));
  const scratchCat = activityMenu(rooms, furniture, 'living_room', cat).here.find((a) => a.id === 'scratch');
  const scratchDog = activityMenu(rooms, furniture, 'living_room', dog).here.find((a) => a.id === 'scratch');
  assert.equal(scratchCat.available, true);
  assert.equal(scratchDog.available, false);
});

test('canPerform respects creature categories', () => {
  const cfg = furniture.scratch_post.actions.scratch;
  const allowed = Object.values(creatures).filter((c) => canPerform(cfg, c)).map((c) => c.id);
  assert.ok(allowed.includes('mochi_kit') && allowed.includes('maple_fox'));
  assert.ok(!allowed.includes('puddle_pup'));
  assert.equal(canPerform({}, creatures.puddle_pup), true);
});

test('a sleeping pet belongs in a room with a bed', () => {
  assert.equal(roomWithAction(rooms, furniture, 'nap', 'kitchen'), 'bedroom');
  assert.equal(roomWithAction(rooms, furniture, 'nap', 'bedroom'), 'bedroom');
  assert.equal(roomWithAction(rooms, furniture, 'bathe', 'kitchen'), 'bathroom');
});

test('UI frame names match the generated sheets', () => {
  assert.deepEqual(assets.frameNames.fx, FX_ORDER);
  assert.deepEqual(assets.frameNames.icons, ICON_ORDER);
});

test('eat animation is part of the shared creature set', () => {
  assert.equal(animationSets.standard_32.eat.row, 7);
  assert.equal(ANIM_STATES.eat.loop, true);
});
