import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialMode } from '../site/game/mode.js';

const desk = { saved: null, touch: false, width: 1280, reducedMotion: false };

test('desktop with nothing saved starts in the game', () => {
  assert.equal(initialMode(desk), 'game');
});
test('touch devices start in simple mode', () => {
  assert.equal(initialMode({ ...desk, touch: true }), 'simple');
});
test('narrow screens start in simple mode', () => {
  assert.equal(initialMode({ ...desk, width: 699 }), 'simple');
});
test('reduced motion starts in simple mode', () => {
  assert.equal(initialMode({ ...desk, reducedMotion: true }), 'simple');
});
test('a saved game choice wins even on a phone', () => {
  assert.equal(initialMode({ saved: 'game', touch: true, width: 390, reducedMotion: true }), 'game');
});
test('a saved simple choice wins on desktop', () => {
  assert.equal(initialMode({ ...desk, saved: 'simple' }), 'simple');
});
test('a junk saved value is ignored', () => {
  assert.equal(initialMode({ ...desk, saved: 'banana' }), 'game');
});
