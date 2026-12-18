import { test } from 'node:test';
import assert from 'node:assert/strict';
import { waveLevel, passageSound, stepSound, voiceFor, createAudio } from '../site/game/audio.js';

test('waves are loud on the island, grow as you near the pond, and are silent elsewhere', () => {
  assert.equal(waveLevel('island', 200, 420), 1);
  assert.equal(waveLevel('about', 200, 420), 0);
  assert.equal(waveLevel('hub', 67, 420), 0);
  assert.ok(waveLevel('hub', 300, 420) > 0 && waveLevel('hub', 300, 420) < 1);
  assert.equal(waveLevel('hub', 440, 420), 1);
  assert.ok(waveLevel('hub', 380, 420) > waveLevel('hub', 320, 420));
});

test('each passage has its own sound, the same going in and coming out', () => {
  assert.equal(passageSound('door'), 'creak');
  assert.equal(passageSound('gate'), 'gate');
  assert.equal(passageSound('lift'), 'clank');
  assert.equal(passageSound('moth'), 'flap');
  assert.equal(passageSound('boat'), 'bell');
  assert.equal(passageSound('hole'), 'dig');
});

test('steps sound like what you walk on: wood on the jetty and boat, sand on the island', () => {
  const at = { pondX: 420, shoreX: 112 };
  assert.equal(stepSound('hub', 100, at), 'step');
  assert.equal(stepSound('hub', 440, at), 'wood');
  assert.equal(stepSound('island', 200, at), 'sand');
  assert.equal(stepSound('island', 60, at), 'wood');
  assert.equal(stepSound('about', 440, at), 'step');
});

test('each creature talks in its own voice', () => {
  assert.equal(voiceFor('owl'), 'hoot');
  assert.equal(voiceFor('frog'), 'ribbit');
  assert.equal(voiceFor('snail'), 'squeak');
  assert.equal(voiceFor('hedgehog'), 'sniff');
  assert.equal(voiceFor('someone else'), 'talk');
});

test('every sound the game asks for exists', () => {
  const names = createAudio().names;
  const asked = [
    'creak', 'gate', 'clank', 'flap', 'bell', 'step', 'rustle', 'wood', 'sand',
    'pop', 'sprout', 'page', 'talk', 'hoot', 'ribbit', 'squeak', 'sniff', 'sit', 'plop', 'thud', 'blip',
  ];
  for (const n of asked) assert.ok(names.includes(n), `missing sound: ${n}`);
});

test('the audio keeps a short list of what it played, for checks', () => {
  const a = createAudio();
  for (let i = 0; i < 60; i++) a.play('step');
  a.play('pop');
  assert.equal(a.played.at(-1), 'pop');
  assert.ok(a.played.length <= 40);
});
