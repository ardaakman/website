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
