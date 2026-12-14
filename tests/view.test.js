import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { view, chooseView, setView, announceView, followView, keepLayout, onViewChange, tallHome, roomWindow, ROOM_W, ROOM_H, TALL_MIN, TALL_MAX } from '../src/config/view.js';
import { RoomCamera } from '../src/systems/RoomCamera.js';

const WIDE = { w: ROOM_W, h: ROOM_H, tall: false };
const TALL = { w: 270, h: 540, tall: true };
const turn = (next) => { if (setView(next)) announceView(); };
afterEach(() => turn(WIDE));

/** As much of a scene as the camera needs. */
function fakeScene() {
  const off = [];
  const cam = {
    setViewport(x, y, w, h) { this.port = [x, y, w, h]; return this; },
    setScroll(x, y) { this.scroll = [x, y]; return this; },
    setZoom(z) { this.zoom = z; return this; },
    centerOn(x, y) { this.centre = [x, y]; return this; },
  };
  return { cameras: { main: cam }, time: { now: 1 }, events: { once: (_, fn) => off.push(fn) }, shutdown: () => off.forEach((fn) => fn()), cam };
}

test('an upright screen gets the tall view, everything else the room', () => {
  assert.deepEqual(chooseView(390, 780), TALL);
  for (const [w, h] of [[844, 390], [1920, 1080], [800, 800], [1024, 1100], [0, 0]]) assert.deepEqual(chooseView(w, h), WIDE, `${w}x${h}`);
  assert.equal(chooseView(300, 2000).h, TALL_MAX);
  assert.equal(chooseView(768, 1024).h, TALL_MIN); // a tablet
});

test('only a real change of the view is announced', () => {
  let heard = 0;
  const off = onViewChange(() => heard++);
  turn(TALL);
  turn({ ...TALL, h: 545 }); // the browser's bar moved a little
  assert.equal(heard, 1);
  assert.equal(view.h, 540);
  off();
  turn(WIDE);
  assert.equal(heard, 1);
});

test('a scene that is gone is not told any more', () => {
  const s = fakeScene();
  let heard = 0;
  followView(s, () => heard++);
  turn(TALL);
  s.shutdown();
  turn(WIDE);
  assert.equal(heard, 1);
});

test('home upright: room, needs and buttons follow each other and fit on every phone', () => {
  for (let h = TALL_MIN; h <= TALL_MAX; h++) {
    const t = tallHome(h);
    assert.equal(t.bottom, t.roomY + ROOM_H);
    assert.ok(t.needsY >= t.bottom && t.rowsY >= t.needsY + t.needsH, `${h}`);
    if (t.dayH) assert.ok(t.dayY >= t.needsY + t.needsH && t.rowsY >= t.dayY + t.dayH, `${h}`);
    assert.ok(t.rowH >= 30, `${h}: buttons are big enough`);
    assert.ok(t.rowsY + t.rowH * 2 + t.gap <= h, `${h}: both rows fit`);
  }
});

test('a game that started upright keeps its shape when the phone is turned', () => {
  turn(TALL);
  const s = fakeScene();
  const layout = keepLayout(s);
  assert.equal(layout.changed, false);
  turn(WIDE);
  assert.equal(layout.changed, true);
  assert.equal(s.cam.zoom, 0.5);
  assert.deepEqual(s.cam.port, [173, 0, 135, 270]);
  assert.deepEqual(s.cam.centre, [135, 270]);
  layout.release();
  assert.deepEqual([s.cam.zoom, ...s.cam.port], [1, 0, 0, ROOM_W, ROOM_H]);
  s.shutdown();
});

test('the window into the room never moves sideways, and follows the pet upright', () => {
  const s = fakeScene();
  const room = new RoomCamera(s);
  for (let i = 0; i < 200; i++) room.update(16, 470);
  assert.equal(room.x, 0);
  turn(TALL);
  assert.deepEqual(s.cam.port, [0, roomWindow().y, 270, ROOM_H]);
  for (let i = 0; i < 200; i++) room.update(16, 470);
  assert.equal(room.x, ROOM_W - 270); // the far wall
  for (let i = 0; i < 200; i++) room.update(16, 240);
  assert.ok(Math.abs(240 - room.middle) <= 35, 'the pet is near the middle');
  const p = { x: 100, y: 200 };
  assert.deepEqual(room.toScreen(room.toRoom(p)), p);
  s.shutdown();
});

test('a swipe looks around for a while, a tap is still a tap', () => {
  turn(TALL);
  const s = fakeScene();
  const room = new RoomCamera(s);
  const finger = { x: 200, y: 150, isDown: true };
  room.grab(finger, 'sofa');
  finger.x = 203;
  room.pull(finger);
  assert.equal(room.letGo(), 'sofa');
  room.snap(0);
  finger.x = 200;
  room.grab(finger, 'sofa');
  finger.x = 100;
  room.pull(finger);
  assert.equal(room.letGo(), null);
  const there = room.x;
  assert.ok(there > 90);
  room.update(16, 0);
  assert.equal(room.x, there); // stays where the player looks
  s.time.now = 10_000;
  for (let i = 0; i < 200; i++) room.update(16, 0);
  assert.equal(room.x, 0); // and goes back to the pet
  s.shutdown();
});

test('a second finger neither taps nor takes the swipe over', () => {
  turn(TALL);
  const s = fakeScene();
  const room = new RoomCamera(s);
  room.snap(0);
  const first = { x: 200, y: 150, isDown: true }, second = { x: 60, y: 150, isDown: true };
  room.grab(first, 'sofa');
  room.grab(second, 'lamp');
  assert.equal(room.letGo(second), null);
  first.x = 150;
  room.pull(first);
  assert.ok(room.x > 40);
  assert.equal(room.letGo(first), null);
  room.grab(second, 'lamp');
  assert.equal(room.letGo(second), 'lamp');
  s.shutdown();
});
