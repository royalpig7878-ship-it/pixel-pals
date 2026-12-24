// Things the player does with their own hand (ADR-53): throwing a toy and mopping the floor.
// Pure functions, so they are unit-tested without Phaser. Distances in game pixels, times in ms.
//
// A thrown toy has a place on the floor (x, y) and a height above it (z):
//   { x, y, z, vx, vy, vz, bounces, age, resting }

const GRAVITY = 0.0011;
const HAND_HEIGHT = 14; // a held toy floats this far above the floor point under it
const STEP = 16;
const LONGEST = 7000; // ms after which a toy lies still, whatever happens
const MAX_SIDE = 0.55, MAX_UP = 0.42;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** A toy held at a point of the room: over the floor under it, or in front of the wall. */
export function heldAt(px, py, bounds) {
  const y = clamp(py + HAND_HEIGHT, bounds.y1, bounds.y2);
  return { x: clamp(px, bounds.x1, bounds.x2), y, z: Math.max(0, y - py) };
}

/**
 * How fast the hand was moving when it let go, from where it has been ([{x, y, t}], oldest first).
 * A hand that stopped before letting go has no speed left.
 */
export function flickSpeed(trail, now, { window = 110, still = 90 } = {}) {
  const last = trail[trail.length - 1];
  if (!last || now - last.t > still) return { vx: 0, vy: 0 };
  const first = trail.find((p) => last.t - p.t <= window);
  const dt = last.t - first.t;
  if (dt < 8) return { vx: 0, vy: 0 };
  return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
}

/** Thrown with a flick: sideways is far, upwards is high (and a little deeper into the room). */
export function flick(held, { vx, vy }) {
  const up = -vy;
  return {
    ...held,
    vx: clamp(vx * 0.42, -MAX_SIDE, MAX_SIDE),
    vy: clamp(vy * 0.06, -0.08, 0.05),
    vz: up > 0 ? clamp(0.12 + up * 0.26, 0, MAX_UP) : 0.06,
    bounces: 0, age: 0, resting: false,
  };
}

/** Thrown in an arc that comes down on a point of the floor. */
export function lob(held, to) {
  const far = Math.hypot(to.x - held.x, to.y - held.y);
  const time = clamp(420 + far * 1.1, 420, 820);
  return {
    ...held,
    vx: (to.x - held.x) / time, vy: (to.y - held.y) / time,
    vz: (GRAVITY * time) / 2 - held.z / time,
    bounces: 0, age: 0, resting: false,
  };
}

/**
 * Move a thrown toy on by dt. Side walls send it back; on top of furniture it hops off towards the
 * front. toy: { bounce, friction }. Changes and returns the ball.
 */
export function stepBall(ball, dt, bounds, { bounce = 0.6, friction = 0.00035 } = {}, blocked = () => false) {
  for (let left = dt; left > 0 && !ball.resting; left -= STEP) {
    const d = Math.min(STEP, left);
    ball.age += d;
    ball.x += ball.vx * d;
    ball.y += ball.vy * d;
    if (ball.x < bounds.x1 || ball.x > bounds.x2) {
      ball.x = clamp(ball.x, bounds.x1, bounds.x2);
      ball.vx *= -0.45;
      ball.wall = true;
    }
    if (ball.y < bounds.y1 || ball.y > bounds.y2) {
      ball.y = clamp(ball.y, bounds.y1, bounds.y2);
      ball.vy = 0;
    }
    if (ball.z > 0 || ball.vz > 0) {
      ball.vz -= GRAVITY * d;
      ball.z += ball.vz * d;
      if (ball.z > 0) continue;
      ball.z = 0;
      ball.bounces += 1;
      const up = -ball.vz * bounce;
      ball.vz = up > 0.06 ? up : 0;
      ball.vx *= 0.8;
      ball.vy *= 0.6;
      if (blocked(ball.x, ball.y)) ball.vy = Math.max(ball.vy, 0.06);
      continue;
    }
    ball.vz = 0;
    const onTop = blocked(ball.x, ball.y);
    if (onTop) ball.vy = Math.max(ball.vy, 0.06);
    const speed = Math.hypot(ball.vx, ball.vy);
    const slower = Math.max(0, speed - friction * d);
    if (speed) { ball.vx *= slower / speed; ball.vy *= slower / speed; }
    if ((slower < 0.008 && !onTop) || ball.age > LONGEST) ball.resting = true;
  }
  if (ball.resting) ball.vx = ball.vy = ball.vz = ball.z = 0;
  return ball;
}

// ------------------------------------------------------------------ mopping
const REACH_X = 14, REACH_Y = 9; // half the size of the wet mop head
const RUB = 46; // pixels of mopping over a print until it is gone

/** How much of a print (0..1) the mop takes away by moving from a to b. */
export function scrubAmount(print, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!len) return 0;
  const t = clamp(((print.x - a.x) * dx + (print.y - a.y) * dy) / (len * len), 0, 1);
  const nx = (print.x - (a.x + dx * t)) / REACH_X, ny = (print.y - (a.y + dy * t)) / REACH_Y;
  if (nx * nx + ny * ny > 1) return 0;
  return Math.min(len, REACH_X * 2) / RUB; // (a wild swing across the room counts as one pass)
}
