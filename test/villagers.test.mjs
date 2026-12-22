import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeVillager, stepVillager, VILLAGER } from '../site/game/villagers.js';

// A repeatable stand-in for Math.random.
const seq = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('a villager roams the whole room, from one end to the other, and never leaves it', () => {
  const rnd = seq();
  const v = makeVillager(100, { minX: 40, maxX: 300 }, rnd);
  let lo = v.x;
  let hi = v.x;
  for (let i = 0; i < 60 * 240; i++) {
    stepVillager(v, 1 / 60, 9999, rnd);
    assert.ok(v.x >= 40 && v.x <= 300, `x ${v.x}`);
    lo = Math.min(lo, v.x);
    hi = Math.max(hi, v.x);
  }
  assert.ok(lo < 80 && hi > 260, `walked from ${lo} to ${hi}`);
});

test('a slow walker is slow', () => {
  const rnd = seq();
  const v = makeVillager(100, { minX: 0, maxX: 1000, speed: 5 }, rnd);
  v.pause = 0;
  const x0 = v.x;
  for (let i = 0; i < 60; i++) stepVillager(v, 1 / 60, 9999, rnd);
  assert.ok(Math.abs(v.x - x0) <= 5.01);
  assert.equal(VILLAGER.speed > 5, true);
});

test('a villager stops and turns to face you when you come near', () => {
  const rnd = seq();
  const v = makeVillager(100, { minX: 0, maxX: 300 }, rnd);
  v.pause = 0;
  v.dir = 1;
  stepVillager(v, 1 / 60, 70, rnd);
  assert.equal(v.walking, false);
  assert.equal(v.dir, -1);
  const x = v.x;
  for (let i = 0; i < 120; i++) stepVillager(v, 1 / 60, 70, rnd);
  assert.equal(v.x, x, 'stands still while you are near');
});

test('nobody stops right in front of someone who is standing still', () => {
  const v = makeVillager(100, { minX: 0, maxX: 300 }, () => 0.5);
  const other = { x: 105, walking: false };
  v.pause = 0;
  v.target = v.x;
  stepVillager(v, 1 / 60, 9999, () => 0.9, [v, other]);
  assert.equal(v.pause, 0, 'moves on instead of resting');
  assert.ok(Math.abs(v.target - other.x) > VILLAGER.apart);
});
