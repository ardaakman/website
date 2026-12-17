import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPRITES, PALETTE } from '../site/game/sprites.js';
import { stripFrames } from '../site/game/pixels.js';

for (const [name, s] of Object.entries(SPRITES)) {
  test(`sprite ${name} parses with equal-size frames`, () => {
    const strip = stripFrames(s.frames, PALETTE);
    assert.equal(strip.w, s.frames[0][0].length * s.frames.length);
  });
}

test('player frames are 12 x 16', () => {
  for (const f of SPRITES.player.frames) {
    assert.equal(f.length, 16);
    assert.ok(f.every((r) => r.length === 12));
  }
});
