import test from 'node:test';
import assert from 'node:assert/strict';
import { enterFullscreen, toggleFullscreen, fullscreenSupport, wantsFullscreen, setFrameLimit, INSTALLED, TOUCH } from '../src/config/device.js';

/** Phaser's scale manager, as far as fullscreen is concerned. */
function fakeScene(available = true) {
  const on = new Map();
  const scale = {
    fullscreen: { available }, isFullscreen: false, requests: 0,
    once: (e, fn) => on.set(fn, e), off: (e, fn) => on.delete(fn),
    startFullscreen() { scale.requests++; },
    stopFullscreen() { scale.isFullscreen = false; },
    grant() { scale.isFullscreen = true; for (const fn of [...on.keys()]) { on.delete(fn); fn(); } },
    waiting: () => on.size,
  };
  return { scale };
}

test('fullscreen turns the screen sideways once it is granted', () => {
  let locked = [];
  Object.defineProperty(globalThis, 'screen', { configurable: true, value: { orientation: { lock: (o) => { locked.push(o); return Promise.reject(new Error('no')); } } } });
  const s = fakeScene();
  enterFullscreen(s);
  enterFullscreen(s); // the browser did not answer the first time: no second listener
  assert.equal(s.scale.waiting(), 1);
  assert.deepEqual(locked, []);
  s.scale.grant();
  assert.deepEqual(locked, ['landscape']);
  enterFullscreen(s);
  assert.equal(s.scale.requests, 2); // already full
  toggleFullscreen(s);
  assert.equal(s.scale.isFullscreen, false);
  delete globalThis.screen;
});

test('without fullscreen support nothing is asked', () => {
  assert.equal(INSTALLED, false);
  const s = fakeScene(false);
  assert.equal(fullscreenSupport(s), 'none');
  enterFullscreen(s);
  assert.equal(s.scale.requests, 0);
});

test('the player\'s choice wins over the default', () => {
  assert.equal(wantsFullscreen({ fullscreen: null }), TOUCH);
  assert.equal(wantsFullscreen({ fullscreen: true }), true);
  assert.equal(wantsFullscreen({ fullscreen: false }), false);
});

test('battery saver: two refreshes of a 60 Hz screen are one picture', () => {
  const calls = [];
  const loop = { fpsLimit: 0, running: true, sleep: () => calls.push('sleep'), wake: () => calls.push('wake') };
  setFrameLimit({ loop }, true);
  assert.ok(loop._limitRate < (2 * 1000) / 60 - 1 && loop._limitRate > 1000 / 60 + 1);
  assert.deepEqual(calls, ['sleep', 'wake']);
  setFrameLimit({ loop }, false);
  assert.equal(loop.hasFpsLimit, false);
});
