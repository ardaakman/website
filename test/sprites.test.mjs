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

test('the traveller wears glasses and a beard in every frame', () => {
  for (const [i, f] of SPRITES.player.frames.entries()) {
    const face = f.join('\n');
    assert.ok(/kwek/.test(face), `frame ${i}: a lens with an eye behind it`);
    const eyes = f.findIndex((r) => r.includes('wek'));
    assert.ok(/HHHH/.test(f[eyes + 2] ?? '') || /HHHH/.test(f[eyes + 1] ?? ''), `frame ${i}: a beard under the glasses`);
  }
  assert.ok(PALETTE.w, 'a lens colour');
});
