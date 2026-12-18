import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waveLevel } from '../site/game/audio.js';

test('waves are loud on the island, grow as you near the pond, and are silent elsewhere', () => {
  assert.equal(waveLevel('island', 200, 420), 1);
  assert.equal(waveLevel('about', 200, 420), 0);
  assert.equal(waveLevel('hub', 67, 420), 0);
  assert.ok(waveLevel('hub', 300, 420) > 0 && waveLevel('hub', 300, 420) < 1);
  assert.equal(waveLevel('hub', 440, 420), 1);
  assert.ok(waveLevel('hub', 380, 420) > waveLevel('hub', 320, 420));
});
