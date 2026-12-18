import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBat, stepBat, eyesOpen, BAT } from '../site/game/cave.js';

const seq = (seed = 7) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('a bat hangs at its roost until you walk under it, then flies off and comes back', () => {
  const rnd = seq();
  const b = makeBat(150, 20);
  for (let i = 0; i < 60; i++) stepBat(b, 1 / 60, 20, rnd);
  assert.equal(b.flying, false, 'still hanging while you are far');
  stepBat(b, 1 / 60, 152, rnd);
  assert.equal(b.flying, true, 'startled');
  let moved = 0;
  for (let i = 0; i < 30; i++) { const x = b.x; stepBat(b, 1 / 60, 152, rnd); moved += Math.abs(b.x - x); }
  assert.ok(moved > 5, 'it flies about');
  for (let i = 0; i < 60 * (BAT.flight + 4); i++) stepBat(b, 1 / 60, 20, rnd);
  assert.equal(b.flying, false, 'back at the roost');
  assert.equal(b.x, 150);
  assert.equal(b.y, 20);
});

test('eyes in the dark blink now and then, and shut when you come near', () => {
  const eye = { x: 200, p: 0 };
  const open = Array.from({ length: 400 }, (_, i) => eyesOpen(eye, 20, i * 0.05));
  assert.ok(open.filter(Boolean).length > 300, 'open most of the time');
  assert.ok(open.includes(false), 'but they blink');
  for (let i = 0; i < 100; i++) assert.equal(eyesOpen(eye, 210, i * 0.05), false, 'shy when you are close');
});
