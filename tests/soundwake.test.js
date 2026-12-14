import test from 'node:test';
import assert from 'node:assert/strict';
import { keepSoundAwake, playLikeMedia } from '../src/systems/soundWake.js';

/** A page, and Phaser's sound manager as far as waking up is concerned. */
function setup({ state = 'running', locked = false, touch = true, allowed = true } = {}) {
  const win = new EventTarget(), doc = new EventTarget();
  doc.hidden = false;
  const page = { allowed };
  const context = {
    state, resumes: 0, currentTime: 1,
    resume() { context.resumes++; if (!page.allowed) return Promise.reject(new Error('no tap')); context.state = 'running'; return Promise.resolve(); },
    suspend() { context.state = 'suspended'; return Promise.resolve(); },
  };
  const sound = { context, locked, unlocked: false, gameLostFocus: false, pauseOnBlur: true };
  keepSoundAwake(sound, { touch, win, doc });
  return { win, doc, context, sound, page };
}
const tick = () => new Promise((r) => setTimeout(r));

test('a tap brings the sound back after a phone paused it', async () => {
  for (const state of ['suspended', 'interrupted']) {
    const s = setup();
    s.sound.gameLostFocus = true; // blurred, and no focus event ever came
    s.context.state = state;
    s.win.dispatchEvent(new Event('touchend'));
    await tick();
    assert.equal(s.context.state, 'running');
    assert.equal(s.sound.gameLostFocus, false);
  }
});

test('the first tap unlocks, also when an earlier try was refused', async () => {
  const s = setup({ state: 'suspended', locked: true, allowed: false });
  s.win.dispatchEvent(new Event('pointerup'));
  await tick();
  assert.equal(s.sound.unlocked, false);
  s.page.allowed = true;
  s.win.dispatchEvent(new Event('pointerup'));
  await tick();
  assert.equal(s.sound.unlocked, true);
});

test('silent while the game is hidden, back when it returns', async () => {
  const s = setup();
  s.doc.hidden = true;
  s.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(s.context.state, 'suspended');
  s.win.dispatchEvent(new Event('focus')); // still hidden
  await tick();
  assert.equal(s.context.state, 'suspended');
  s.doc.hidden = false;
  s.doc.dispatchEvent(new Event('visibilitychange'));
  await tick();
  assert.equal(s.context.state, 'running');
});

test('only computers go silent when another window is in front; running sound is left alone', () => {
  assert.equal(setup({ touch: true }).sound.pauseOnBlur, false);
  const pc = setup({ touch: false });
  assert.equal(pc.sound.pauseOnBlur, true);
  pc.win.dispatchEvent(new Event('click'));
  assert.equal(pc.context.resumes, 0);
});

test('a sound clock that stands still is restarted by tapping', async () => {
  const s = setup();
  const tap = () => s.win.dispatchEvent(new Event('touchend'));
  tap();
  await new Promise((r) => setTimeout(r, 550));
  s.context.currentTime = 2; // it runs: nothing to do
  tap();
  assert.equal(s.context.resumes, 0);
  await new Promise((r) => setTimeout(r, 550));
  tap();
  assert.equal(s.context.resumes, 1);
  assert.equal(s.context.state, 'running');
});

test('iPhones hear the game in silent mode, unless every volume is off', () => {
  const nav = { audioSession: { type: 'auto' } };
  playLikeMedia(true, nav);
  assert.equal(nav.audioSession.type, 'playback');
  playLikeMedia(false, nav);
  assert.equal(nav.audioSession.type, 'ambient');
  playLikeMedia(true, {}); // other browsers
});
