import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeVillager, stepVillager, VILLAGER } from '../site/game/villagers.js';

// A repeatable stand-in for Math.random.
const seq = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('a villager strolls about its spot and never strays past its range', () => {
  const v = makeVillager(100);
  const rnd = seq();
  let moved = 0;
  for (let i = 0; i < 6000; i++) {
    const x0 = v.x;
    stepVillager(v, 1 / 60, 1000, rnd);
    moved += Math.abs(v.x - x0);
    assert.ok(Math.abs(v.x - 100) <= VILLAGER.range + 0.001, `x ${v.x}`);
  }
  assert.ok(moved > 100, 'it walks');
});

test('a villager stops and turns to face you when you come near', () => {
  const v = makeVillager(100);
  v.pause = 0;
  v.dir = 1;
  stepVillager(v, 1 / 60, 70, seq());
  assert.equal(v.walking, false);
  assert.equal(v.dir, -1);
  const x = v.x;
  for (let i = 0; i < 120; i++) stepVillager(v, 1 / 60, 70, seq());
  assert.equal(v.x, x, 'stands still while you are near');
});
