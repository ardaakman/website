import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Z, laneFor, laneZ } from '../site/game/layers.js';
import { TILE, paintSky, paintLeaves, paintSoil, paintGlow } from '../site/game/paint.js';

const inOrder = (...names) => names.slice(1).forEach((n, i) => assert.ok(Z[names[i]] < Z[n], `${names[i]} is behind ${n}`));

test('depth runs from the sky to the leaves nearest you', () => {
  inOrder('sky', 'far', 'mid', 'floor', 'prop', 'people', 'player', 'grassNear', 'foreground');
});
test('ropes and vines hang from behind the canopy, and so does whoever rides up through it', () => {
  inOrder('hanging', 'canopy');
  inOrder('lift', 'canopy');
  inOrder('carried', 'moth', 'canopy');
});
test('someone in a doorway is in front of the frame and behind the door', () => inOrder('prop', 'rider', 'propFront'));
test('the bush covers the walker', () => inOrder('player', 'bushFront'));
test('mist stays behind the ground and everyone on it', () => inOrder('mistBack', 'floor', 'people'));

test('people side by side in the list walk on different lanes; the lower lane is in front', () => {
  for (let i = 0; i < 6; i++) assert.notEqual(laneFor(i), laneFor(i + 1));
  assert.ok(laneZ(2) > laneZ(1) && laneZ(1) > laneZ(0));
  assert.ok(laneZ(2) + 1 < Z.critter);
});

test('painted strips are one tile wide, and leaves wrap round its edge', () => {
  const tones = ['#000000', '#444444', '#888888', '#ffffff'];
  const s = paintLeaves(20, [{ x: 0, y: 10, r: 6 }], tones);
  assert.deepEqual([s.w, s.h], [TILE, 20]);
  const alpha = (x) => s.data[(10 * TILE + x) * 4 + 3];
  assert.equal(alpha(2), 255);
  assert.equal(alpha(TILE - 2), 255);
  assert.equal(alpha(100), 0);
  assert.equal(paintSoil(32, tones, ['#00ff00'], '#777777', 'x').w, TILE);
});
test('the sky starts and ends on its own colours, and light fades out', () => {
  const s = paintSky(8, 50, ['#102030', '#a0b0c0']);
  assert.deepEqual([...s.data.slice(0, 3)], [16, 32, 48]);
  assert.deepEqual([...s.data.slice(-4, -1)], [160, 176, 192]);
  const g = paintGlow(48);
  assert.equal(g.data[3], 0);
  assert.ok(g.data[(24 * 48 + 24) * 4 + 3] > 200);
});
test('whoever climbs into the pit goes down between its opening and the sand in front', () => inOrder('floor', 'critter', 'hole', 'player', 'holeFront', 'foreground'));
