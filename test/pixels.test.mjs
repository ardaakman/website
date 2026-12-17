import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePixelMap, stripFrames } from '../site/game/pixels.js';

const pal = { r: '#ff0000' };

test('parsePixelMap turns chars into RGBA and dots into transparent', () => {
  assert.deepEqual(parsePixelMap(['r.'], pal), {
    w: 2, h: 1, data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 0, 0]),
  });
});

test('parsePixelMap treats a char mapped to null as transparent', () => {
  assert.deepEqual([...parsePixelMap(['n'], { n: null }).data], [0, 0, 0, 0]);
});

test('parsePixelMap rejects unknown chars', () => {
  assert.throws(() => parsePixelMap(['rx'], pal), /unknown/);
});

test('parsePixelMap rejects ragged rows', () => {
  assert.throws(() => parsePixelMap(['rr', 'r'], pal), /ragged/);
});

test('stripFrames lays frames side by side', () => {
  const s = stripFrames([['r'], ['.']], pal);
  assert.equal(s.w, 2);
  assert.equal(s.h, 1);
  assert.deepEqual([...s.data], [255, 0, 0, 255, 0, 0, 0, 0]);
});
