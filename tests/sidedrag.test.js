import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SideDrag } from '../src/minigames/SideDrag.js';

function setup(petX = 240) {
  const bus = new EventEmitter();
  const on = new Map();
  const input = {
    on: (e, fn, ctx) => { const f = fn.bind(ctx); on.set(`${e}:${fn.name}`, f); bus.on(e, f); },
    off: (e, fn) => { bus.off(e, on.get(`${e}:${fn.name}`)); },
  };
  const drag = new SideDrag({ input }, { getX: () => petX, min: 24, max: 456 });
  const send = (type, x, wasTouch = true) => bus.emit(`pointer${type}`, { x, wasTouch, isDown: type !== 'up' });
  return { drag, send, bus };
}

test('a finger drags the pet along from anywhere', () => {
  const { drag, send } = setup();
  send('down', 60);
  assert.equal(drag.target, null); // touching alone does not move the pet under the finger
  send('move', 62); // a wobble
  assert.equal(drag.target, null);
  send('move', 100);
  assert.equal(drag.target, 240 + 40 * 1.25);
  send('up', 100);
  assert.equal(drag.target, 290);
});

test('a tap sends the pet to that spot', () => {
  const { drag, send } = setup();
  send('down', 400);
  send('up', 401);
  assert.equal(drag.target, 401);
});

test('dragging past the edge and back turns round at once', () => {
  const { drag, send } = setup(440);
  send('down', 200);
  send('move', 300);
  assert.equal(drag.target, 456);
  send('move', 280);
  assert.equal(drag.target, 456 - 20 * 1.25);
});

test('a mouse still points at the place to go', () => {
  const { drag, send } = setup();
  send('down', 100, false);
  assert.equal(drag.target, 100);
  send('move', 10, false);
  assert.equal(drag.target, 24);
  send('up', 10, false);
  assert.equal(drag.target, 24);
});

test('destroy stops listening', () => {
  const { drag, bus } = setup();
  drag.destroy();
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointerupoutside']) assert.equal(bus.listenerCount(e), 0);
});
