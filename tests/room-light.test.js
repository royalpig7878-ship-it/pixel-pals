import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lightState, roomShade, lightSources, lightAt, paintShade } from '../src/systems/RoomLight.js';

const load = (n) => JSON.parse(readFileSync(new URL(`../src/data/${n}.json`, import.meta.url)));
const rules = load('lighting'), rooms = load('rooms'), defs = load('furniture');
const put = (id, x, y, extra = {}) => ({ id, def: defs[id], x, y, ...extra });
const PHASES = ['morning', 'day', 'evening', 'night'];

/** Average darkness of a room, weighed by how far its shade is from white (0 = untouched). */
function darkness(roomId, phase, state, furniture) {
  const shade = roomShade(rooms[roomId], rules, phase, state);
  const w = 96, h = 54, px = new Uint8ClampedArray(w * h * 4);
  const near = lightSources(rooms[roomId], rules, phase, state, furniture).map((s) => ({ ...s, x: s.x / 5, y: s.y / 5, reach: s.reach / 5 }));
  paintShade(px, w, h, shade, near, rules.steps);
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += (px[i + 3] / 255) * (1 - (px[i] + px[i + 1] + px[i + 2]) / 765);
  return sum / (w * h);
}

test('every indoor room is clearly darker with its lamps off, at any time of day', () => {
  for (const [id, room] of Object.entries(rooms)) {
    const furniture = room.furniture.map((f) => put(f.id, f.x, f.y));
    assert.equal(lightState(furniture, true), 'on', `${id} has a lamp`);
    for (const phase of PHASES) {
      const on = darkness(id, phase, 'on', furniture), off = darkness(id, phase, 'off', furniture);
      if (!room.outdoor) assert.ok(off > on + 0.12, `${id} ${phase}: on ${on.toFixed(2)}, off ${off.toFixed(2)}`);
      else if (phase === 'night') assert.ok(off > on + 0.1, `${id} ${phase}: on ${on.toFixed(2)}, off ${off.toFixed(2)}`);
      else assert.ok(off >= on); // (the sun does not care about a lantern)
    }
  }
});

test('a room without lamps follows the time of day, whatever its switch says', () => {
  const furniture = [put('bed_cozy', 100, 190)];
  assert.equal(lightState(furniture, false), 'none');
  assert.deepEqual(roomShade(rooms.bedroom, rules, 'night', 'none'), rooms.bedroom.lighting.overlay.night);
});

test('lamps shine only when on; the arcade always; a TV only while it plays', () => {
  const furniture = [put('floor_lamp', 50, 180), put('arcade_cabinet', 400, 184), put('tv_retro', 300, 180)];
  const count = (state) => lightSources(rooms.playroom, rules, 'night', state, furniture).length;
  assert.equal(count('on'), 2);
  assert.equal(count('off'), 1);
  furniture[2].active = true;
  assert.equal(count('off'), 2);
});

test('light is strongest at the lamp and ends at its reach', () => {
  const s = [{ x: 0, y: 0, reach: 50, amount: 0.9 }];
  assert.ok(lightAt(0, 0, s, rules.steps) > lightAt(30, 0, s, rules.steps));
  assert.equal(lightAt(60, 0, s, rules.steps), 0);
});
