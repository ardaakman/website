import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCritter, stepCritter, hitCritter, CRITTER } from '../site/game/critters.js';

const fresh = () => makeCritter({ id: 'c', x: 100, minX: 50, maxX: 150 });

test('a strike takes one point of health and knocks the critter away from the striker', () => {
  const c = fresh();
  assert.equal(c.hp, CRITTER.hp);
  assert.equal(hitCritter(c, 1), true);
  assert.equal(c.hp, CRITTER.hp - 1);
  assert.ok(c.vx > 0, 'knocked to the right by a strike from the left');
  const d = fresh();
  hitCritter(d, -1);
  assert.ok(d.vx < 0);
});

test('a critter cannot be hit again while it is still flinching', () => {
  const c = fresh();
  hitCritter(c, 1);
  assert.equal(hitCritter(c, 1), false);
  assert.equal(c.hp, CRITTER.hp - 1);
  stepCritter(c, CRITTER.flinch + 0.01, () => 0.5);
  assert.equal(hitCritter(c, 1), true);
});

test('enough hits pop the critter, and it comes back with full health later', () => {
  const c = fresh();
  for (let i = 0; i < CRITTER.hp; i++) {
    assert.equal(hitCritter(c, 1), true);
    if (i < CRITTER.hp - 1) stepCritter(c, CRITTER.flinch + 0.01, () => 0.5);
  }
  assert.equal(c.dead, true);
  assert.equal(hitCritter(c, 1), false, 'a popped critter cannot be hit');
  stepCritter(c, CRITTER.respawn - 0.1, () => 0.5);
  assert.equal(c.dead, true);
  stepCritter(c, 0.2, () => 0.25);
  assert.equal(c.dead, false);
  assert.equal(c.hp, CRITTER.hp);
  assert.equal(c.x, 75, 'respawns at a random spot inside its ground segment');
});

test('a critter wanders inside its segment and turns at the ends, even when knocked', () => {
  const c = fresh();
  for (let i = 0; i < 2000; i++) {
    if (i % 97 === 0) { hitCritter(c, i % 2 ? 1 : -1); }
    stepCritter(c, 1 / 60, () => 0.5);
    assert.ok(c.x >= c.minX && c.x <= c.maxX, `x ${c.x} left its segment`);
  }
  const d = fresh();
  d.x = 149; d.dir = 1;
  stepCritter(d, 0.5, () => 0.5);
  assert.equal(d.dir, -1);
});
