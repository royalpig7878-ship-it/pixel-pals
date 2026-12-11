import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeScale } from '../src/config/scaling.js';

test('desktop windows snap to whole device-pixel multiples', () => {
  assert.equal(computeScale(1920, 1080, 1), 4);
  assert.equal(computeScale(1280, 720, 1.25) * 1.25, 3); // 125% Windows scaling
  assert.equal(computeScale(1000, 600, 1), 2);
});

test('small screens fill the space instead of shrinking to a tiny integer size', () => {
  const s = computeScale(375, 812, 2); // phone portrait
  assert.equal(s, 375 / 480);
  const landscape = computeScale(812, 375, 3); // phone landscape: 4.17x device -> 4x
  assert.equal(landscape * 3, 4);
});
