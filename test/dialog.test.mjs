import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeChat, moveChoice, pickChoice } from '../site/game/dialog.js';
import { content } from '../site/game/content.js';

test('up and down move through the choices and wrap round', () => {
  const c = makeChat([{ label: 'a' }, { label: 'b' }, { label: 'c' }]);
  assert.equal(c.sel, 0);
  moveChoice(c, 1);
  assert.equal(c.sel, 1);
  moveChoice(c, -2);
  assert.equal(c.sel, 2);
  moveChoice(c, 1);
  assert.equal(c.sel, 0);
});

test('picking a choice gives its reply and remembers it was asked', () => {
  const c = makeChat([{ label: 'a', reply: 'A' }, { label: 'b', reply: 'B' }]);
  assert.equal(pickChoice(c).reply, 'A');
  assert.equal(pickChoice(c, 1).reply, 'B');
  assert.equal(c.sel, 1);
  assert.deepEqual(c.picked, [0, 1]);
  pickChoice(c, 1);
  assert.deepEqual(c.picked, [0, 1], 'asked once');
});

test('the wolf answers "how you doing, leah?" with a woof and a pet with two', () => {
  const [hi, pet] = content.wolf.choices;
  assert.match(hi.label, /how you doing,? leah\?/i);
  assert.match(hi.reply, />Woof!</);
  assert.equal(pet.label, 'pet');
  assert.match(pet.reply, />Woof woof!</i);
});
