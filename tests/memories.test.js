import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { composePhoto, photoView, memoryStyle, milestones, trimPhotos, PHOTO_W, PHOTO_H } from '../src/systems/PhotoSystem.js';
import { GameStateStore } from '../src/core/GameState.js';
import { SaveSystem } from '../src/systems/SaveSystem.js';

const json = (f) => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const cfg = json('memories');
const icons = json('assets').frameNames.icons;
const anims = json('animation-sets');

test('memory styles: exact type, prefix, default', () => {
  assert.equal(memoryStyle(cfg, 'first_bath').icon, 'bath');
  assert.equal(memoryStyle(cfg, 'streak_7'), cfg.types.streak_);
  assert.equal(memoryStyle(cfg, 'first_toy_ball'), cfg.types.first_toy_);
  assert.equal(memoryStyle(cfg, 'whatever'), cfg.default);
});

test('memories.json: icons and poses exist', () => {
  for (const [type, s] of [['default', cfg.default], ...Object.entries(cfg.types)]) {
    assert.ok(icons.includes(s.icon), `${type}: icon ${s.icon}`);
    if (s.photo) assert.ok(cfg.poses[s.photo], `${type}: pose ${s.photo}`);
  }
  for (const m of cfg.milestones) assert.ok(icons.includes(m.icon) && m.types.length, m.label);
  for (const set of Object.values(anims)) {
    if (typeof set !== 'object') continue;
    const clips = set.animations ?? set;
    if (!clips.idle) continue;
    for (const [pose, [anim, column]] of Object.entries(cfg.poses)) {
      assert.ok(clips[anim], `pose ${pose}: animation ${anim}`);
      const frames = Math.max(clips[anim].frames ?? 0, ...(clips[anim].sequence ?? []).map((i) => i + 1));
      assert.ok(column < frames, `pose ${pose}: frame ${column} of ${frames}`);
    }
  }
});

test('the brief: every important event is a milestone or a pictured memory', () => {
  const types = new Set(cfg.milestones.flatMap((m) => m.types));
  for (const t of ['hatched', 'first_meal', 'first_bath', 'first_minigame', 'favorite_food', 'favorite_toy', 'birthday', 'evolution', 'achievement']) assert.ok(types.has(t), t);
  assert.ok(cfg.types.illness);
  const stamps = milestones(cfg, [{ type: 'first_meal', at: 1 }, { type: 'birthday', at: 2 }, { type: 'birthday', at: 3 }]);
  assert.equal(stamps.filter((s) => s.memory).length, 2);
  assert.equal(stamps.find((s) => s.icon === 'cake').memory.at, 2); // the first one counts
});

const scene = (over = {}) => ({
  room: { id: 'bedroom', surfaces: { wallpaper: { texture: 'w' }, floor: { texture: 'f' } } },
  phase: 'day',
  pet: { x: 200, y: 220, sprite: 'pet_a', frame: 3, flip: true, outfit: { head: 'cap', face: null }, depth: 220 },
  furniture: [
    { id: 'near_front', x: 210, y: 240, width: 20, height: 20, frame: 0, angle: 0, depth: 240 },
    { id: 'near_back', x: 190, y: 200, width: 40, height: 30, frame: 2, angle: 5, depth: 200 },
    { id: 'far', x: 460, y: 200, width: 20, height: 20, frame: 0, angle: 0, depth: 200 },
  ],
  ...over,
});

test('a photo describes what is around the pet, back to front, and is small', () => {
  const p = composePhoto(scene());
  assert.deepEqual(p.items.map((i) => i[0]), ['near_back', 'near_front']);
  assert.equal(p.behind, 1);
  assert.deepEqual(p.items[0], ['near_back', 190, 200, 2, 5]);
  assert.deepEqual(p.outfit, { head: 'cap' });
  assert.deepEqual(p.walls, ['w', null, 'f']);
  assert.equal(p.dark, undefined);
  assert.ok(JSON.stringify(p).length < 400);
  assert.deepEqual(JSON.parse(JSON.stringify(p)), p);
});

test('the picture never shows the outside of the room', () => {
  for (const [x, y] of [[0, 0], [479, 269], [240, 200]]) {
    const v = photoView({ x, y });
    assert.ok(v.x >= 0 && v.y >= 0 && v.x + PHOTO_W <= 480 && v.y + PHOTO_H <= 270);
  }
});

test('a full album drops ordinary old photos first, then milestones, the player\'s own last', () => {
  const list = [
    { type: 'photo', at: 1, photo: {} }, { type: 'first_meal', at: 2, photo: {} },
    { type: 'special_find', at: 3, photo: {} }, { type: 'special_find', at: 4, photo: {} }, { type: 'illness', at: 5 },
  ];
  assert.equal(trimPhotos(list, 2, (m) => m.type === 'first_meal').length, 2);
  assert.deepEqual(list.filter((m) => m.photo).map((m) => m.type), ['photo', 'first_meal']);
  assert.equal(list.length, 5);
  assert.equal(trimPhotos(list, 2).length, 0);
});

function newGame(storage) {
  const gs = new GameStateStore();
  gs.init({
    saveSystem: new SaveSystem({ key: 't', version: 7, storage }),
    content: { needs: json('needs'), creatures: json('creatures'), personalities: json('personalities'), rooms: json('rooms'), furniture: json('furniture'), memories: { ...cfg, maxPhotos: 2 } },
  });
  return gs;
}
const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('GameState keeps photos with memories; the player\'s photos go with their picture', () => {
  const gs = newGame(memoryStorage());
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222] });
  const before = gs.data.memories.length;
  const own = ['a', 'b', 'c'].map((t, i) => gs.addMemory('photo', t, {}, 1000 + i));
  for (const m of own) gs.attachPhoto(m.id, composePhoto(scene()));
  assert.deepEqual(gs.data.memories.slice(before).map((m) => m.text), ['b', 'c']); // the album holds 2 here
  gs.removePhoto(own[1].id);
  assert.deepEqual(gs.data.memories.slice(before).map((m) => m.text), ['c']);
  assert.equal(gs.attachPhoto('nope', {}), null);
});

test('renaming cleans the name and refuses nonsense', () => {
  const gs = newGame(memoryStorage());
  gs.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222] });
  assert.equal(gs.renamePet('   '), false);
  assert.equal(gs.renamePet('Pip'), false);
  assert.equal(gs.renamePet('  Bo  2 '), true);
  assert.equal(gs.pet.name, 'Bo 2');
});

test('settings changed on the title screen are kept, without touching "last seen"', () => {
  const storage = memoryStorage();
  const a = newGame(storage);
  a.newGame({ creatureId: 'mochi_kit', name: 'Pip', personalityId: 'playful', roomId: 'bedroom', spawn: [250, 222] });
  a.save();
  const savedAt = a.saveSystem.load().savedAt;
  const b = newGame(storage);
  b.setSetting('musicVolume', 0);
  const c = newGame(storage);
  assert.equal(c.settings.musicVolume, 0);
  assert.equal(c.settings.batterySaver, false);
  assert.equal(c.saveSystem.load().savedAt, savedAt);
});
