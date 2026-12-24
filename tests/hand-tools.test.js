import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heldAt, flickSpeed, flick, lob, stepBall, scrubAmount } from '../src/systems/HandTools.js';
import activities from '../src/data/activities.json' with { type: 'json' };
import furniture from '../src/data/furniture.json' with { type: 'json' };

const FLOOR = { x1: 18, y1: 178, x2: 462, y2: 258 };
const BALL = activities.fetch.toys.toy_ball;
const roll = (ball, spec = BALL, blocked) => {
  let ms = 0;
  while (!ball.resting && ms < 20000) { stepBall(ball, 16, FLOOR, spec, blocked); ms += 16; }
  return { ball, ms };
};

test('a held toy hangs over the floor, also in front of the wall', () => {
  assert.deepEqual(heldAt(100, 200, FLOOR), { x: 100, y: 214, z: 14 });
  const high = heldAt(100, 80, FLOOR);
  assert.equal(high.y, FLOOR.y1);
  assert.equal(high.y - high.z, 80);
  assert.equal(heldAt(-50, 200, FLOOR).x, FLOOR.x1);
});

test('a flick has the speed of the hand; a hand that stopped has none', () => {
  const trail = [0, 20, 40, 60].map((t) => ({ x: 100 + t, y: 200 - t * 2, t }));
  assert.deepEqual(flickSpeed(trail, 65), { vx: 1, vy: -2 });
  assert.deepEqual(flickSpeed(trail, 400), { vx: 0, vy: 0 });
  assert.deepEqual(flickSpeed([], 0), { vx: 0, vy: 0 });
  // only the last moment counts, not the slow start
  assert.equal(flickSpeed([{ x: 0, y: 0, t: 0 }, { x: 5, y: 0, t: 1000 }, { x: 105, y: 0, t: 1050 }], 1050).vx, 2);
});

test('thrown toys go the way of the flick, bounce, and come to rest on the floor', () => {
  const right = roll(flick(heldAt(100, 230, FLOOR), { vx: 0.6, vy: -0.6 }));
  assert.ok(right.ball.x > 180, `far enough: ${right.ball.x}`);
  assert.ok(right.ball.bounces >= 2);
  assert.ok(right.ms < 6000, `${right.ms}`);
  assert.equal(right.ball.z, 0);
  const left = roll(flick(heldAt(300, 230, FLOOR), { vx: -0.6, vy: -0.6 }));
  assert.ok(left.ball.x < 220);
  for (const v of [{ vx: 9, vy: -9 }, { vx: -9, vy: 9 }, { vx: 0, vy: -9 }]) {
    const { ball } = roll(flick(heldAt(240, 200, FLOOR), v));
    assert.ok(ball.x >= FLOOR.x1 && ball.x <= FLOOR.x2 && ball.y >= FLOOR.y1 && ball.y <= FLOOR.y2);
  }
});

test('a lob comes down where it was aimed', () => {
  for (const to of [{ x: 400, y: 190 }, { x: 60, y: 250 }, { x: 242, y: 240 }]) {
    const ball = lob({ x: 240, y: 256, z: 6 }, to);
    while (!ball.bounces) stepBall(ball, 4, FLOOR, BALL);
    assert.ok(Math.hypot(ball.x - to.x, ball.y - to.y) < 6, `${ball.x},${ball.y}`);
  }
});

test('walls send a toy back, and it never stays on furniture', () => {
  const ball = flick(heldAt(440, 220, FLOOR), { vx: 2, vy: -0.5 });
  let hit = false;
  while (!ball.resting) { stepBall(ball, 16, FLOOR, BALL); hit ||= !!ball.wall; }
  assert.ok(hit && ball.x < FLOOR.x2 - 20);
  const table = (x, y) => x > 180 && x < 320 && y < 215;
  const off = roll(lob({ x: 240, y: 256, z: 6 }, { x: 250, y: 190 }), BALL, table).ball;
  assert.ok(!table(off.x, off.y), `${off.x},${off.y}`);
});

test('a print goes after rubbing over it a few times, not by passing beside it', () => {
  const print = { x: 100, y: 200 };
  assert.equal(scrubAmount(print, { x: 60, y: 230 }, { x: 140, y: 230 }), 0);
  assert.equal(scrubAmount(print, { x: 100, y: 200 }, { x: 100, y: 200 }), 0);
  const pass = scrubAmount(print, { x: 60, y: 202 }, { x: 140, y: 202 });
  assert.ok(pass > 0.4 && pass < 1, `one pass is not enough: ${pass}`);
  let left = 1, moves = 0;
  while (left > 0) { left -= scrubAmount(print, { x: 96 + (moves % 2) * 8, y: 200 }, { x: 104 - (moves % 2) * 8, y: 200 }); moves += 1; }
  assert.ok(moves >= 4 && moves <= 10, `${moves} short rubs`);
});

test('every loose toy says how it flies', () => {
  for (const [id, def] of Object.entries(furniture)) {
    if (!def.movable) continue;
    const t = activities.fetch.toys[id];
    assert.ok(t && t.bounce > 0 && t.bounce < 1 && t.friction > 0, id);
  }
});
