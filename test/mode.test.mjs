import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialMode } from '../site/game/mode.js';

// There is no simple mode button any more: the device alone decides.
const desk = { touch: false, width: 1280 };

test('a desktop gets the game', () => {
  assert.equal(initialMode(desk), 'game');
});
test('touch devices get the plain page, since the game needs a keyboard', () => {
  assert.equal(initialMode({ ...desk, touch: true }), 'simple');
});
test('narrow screens get the plain page', () => {
  assert.equal(initialMode({ ...desk, width: 699 }), 'simple');
});
test('an old saved "simple" choice no longer keeps a desktop out of the game', () => {
  assert.equal(initialMode({ ...desk, saved: 'simple' }), 'game');
});
test('people who ask for less motion still get the game, which then does not shake', () => {
  assert.equal(initialMode({ ...desk, reducedMotion: true }), 'game');
});
