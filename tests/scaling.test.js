import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScale } from '../src/config/scaling.js';
import { chooseView } from '../src/config/view.js';

test('desktop windows snap to whole device-pixel multiples', () => {
  assert.equal(computeScale(1920, 1080, 1), 4);
  assert.equal(computeScale(1280, 720, 1.25) * 1.25, 3); // 125% Windows scaling
  assert.equal(computeScale(1000, 600, 1), 2);
});

test('phones held sideways use the full height, whatever the model', () => {
  for (const [w, h, dpr] of [[844, 390, 3], [932, 430, 3], [740, 360, 3], [915, 412, 2.625], [667, 375, 2], [812, 375, 3]]) {
    const s = computeScale(w, h, dpr);
    assert.ok(Math.abs(s * 270 - h) < 0.01, `${w}x${h}`);
    assert.ok(s * 480 <= w, `${w}x${h} fits`);
  }
});

test('phones held upright use the full width, and nearly all of the height', () => {
  for (const [w, h, dpr] of [[390, 797, 3], [430, 880, 3], [390, 664, 3], [360, 800, 3], [375, 553, 2], [320, 568, 2]]) {
    const size = chooseView(w, h);
    const s = computeScale(w, h, dpr, size);
    assert.ok(size.tall, `${w}x${h}`);
    assert.ok(w - s * size.w <= w * 0.01, `${w}x${h} fills the width`);
    assert.ok(s * size.h <= h + 0.01 && s * size.h > h * 0.99, `${w}x${h} fills the height`);
  }
});

test('small windows fill the space instead of shrinking to a tiny integer size', () => {
  assert.equal(computeScale(375, 300, 2, { w: 480, h: 270 }), 375 / 480);
});
