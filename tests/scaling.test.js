import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScale } from '../src/config/scaling.js';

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

test('small screens fill the space instead of shrinking to a tiny integer size', () => {
  const s = computeScale(375, 812, 2); // phone portrait
  assert.equal(s, 375 / 480);
});
