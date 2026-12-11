import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnimationStateMachine } from '../src/systems/AnimationStateMachine.js';

const ALL = ['idle', 'blink', 'walk', 'happy', 'sleep', 'look', 'sad'];
function make(available = ALL) {
  const played = [];
  const fsm = new AnimationStateMachine({ play: (n, loop) => played.push(`${n}${loop ? '' : '!'}`) }, available, {
    blinkMin: 100, blinkMax: 100, random: () => 0,
  });
  return { fsm, played };
}

test('base states loop and one-shots return to the current base', async () => {
  const { fsm, played } = make();
  fsm.set('idle');
  const p = fsm.trigger('happy');
  assert.equal(fsm.state, 'happy');
  fsm.handleComplete('happy');
  assert.equal(await p, true);
  assert.equal(fsm.state, 'idle');
  assert.deepEqual(played, ['idle', 'happy!', 'idle']);
});

test('setting a base interrupts a one-shot (movement never waits)', async () => {
  const { fsm } = make();
  fsm.set('idle');
  const p = fsm.trigger('look');
  fsm.set('walk');
  assert.equal(await p, false);
  assert.equal(fsm.state, 'walk');
  fsm.handleComplete('look'); // stale completion is ignored
  assert.equal(fsm.state, 'walk');
});

test('priorities: happy beats look, blink never interrupts', async () => {
  const { fsm } = make();
  fsm.set('idle');
  const happy = fsm.trigger('happy');
  assert.equal(await fsm.trigger('look'), false);
  assert.equal(await fsm.trigger('blink'), false);
  assert.equal(fsm.state, 'happy');
  const look = fsm.trigger('look');
  fsm.trigger('happy'); // equal/higher priority interrupts
  assert.equal(await look, false);
  fsm.handleComplete('happy');
  assert.equal(fsm.state, 'idle');
  void happy;
});

test('sleep only ends through set(); blink only happens while idle', async () => {
  const { fsm, played } = make();
  fsm.set('sleep');
  assert.equal(await fsm.trigger('happy'), false);
  fsm.update(1000);
  assert.equal(fsm.state, 'sleep');
  fsm.set('idle');
  fsm.update(150);
  assert.equal(fsm.state, 'blink');
  fsm.handleComplete('blink');
  assert.equal(fsm.state, 'idle');
  assert.ok(played.includes('blink!'));
});

test('missing clips fall back or are skipped', async () => {
  const { fsm, played } = make(['idle', 'walk']);
  fsm.set('sad');
  assert.equal(played.at(-1), 'idle'); // sad -> idle fallback
  fsm.set('idle');
  assert.equal(await fsm.trigger('happy'), true); // skipped, counts as done
  assert.throws(() => fsm.set('happy'), /looping/);
  assert.throws(() => fsm.trigger('walk'), /one-shot/);
});
