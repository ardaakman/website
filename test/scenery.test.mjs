import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archMap, gateOpeningTop } from '../site/game/scenery.js';

test('every gate bar stays inside the arch opening, clear of the stone frame', () => {
  const rows = archMap();
  for (let x = 5; x <= 24; x++) {
    const top = gateOpeningTop(x);
    for (let y = top; y < rows.length - 1; y++) assert.equal(rows[y][x], 'k', `column ${x}, row ${y} is stone`);
    assert.notEqual(rows[top - 1][x], 'k', `column ${x} starts too low: row ${top - 1} is open`);
  }
});

test('the blog room is a moonlit garden, not a copy of the hub', async () => {
  const { caveTheme } = await import('../site/game/scenery.js');
  const hub = caveTheme('hub');
  const blog = caveTheme('blog');
  for (const key of ['sky', 'grass', 'far', 'canopyLeaf']) assert.notDeepEqual(blog[key], hub[key], key);
  assert.deepEqual(caveTheme('about').grass, hub.grass, 'the other rooms keep the garden colours');
});

test('the island sea is one piece: the near water starts the colour the far sea ends', async () => {
  const { seaColor, WATER_LINE } = await import('../site/game/secrets.js');
  assert.equal(seaColor(WATER_LINE - 1), seaColor(WATER_LINE));
});
