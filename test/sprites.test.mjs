import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPRITES, PALETTE } from '../site/game/sprites.js';
import { CREATURES, PEOPLE } from '../site/game/rooms.js';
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
    // A row of face between the glasses and the beard, so the eyes do not sit on the beard.
    assert.ok(/SSSS/.test(f[eyes + 1] ?? ''), `frame ${i}: cheeks under the glasses`);
    assert.ok(/HHHH/.test(f[eyes + 2] ?? '') || /HHHH/.test(f[eyes + 3] ?? ''), `frame ${i}: a beard below the cheeks`);
  }
  assert.ok(PALETTE.w, 'a lens colour');
});

test('each creature has a sprite with two idle frames, and stands on its feet', () => {
  for (const c of CREATURES) {
    const s = SPRITES[`creature-${c}`];
    assert.ok(s, c);
    assert.equal(s.frames.length, 2, c);
    for (const f of s.frames) {
      assert.ok(f.every((r) => r.length === f[0].length), `${c}: rows of one width`);
      assert.ok(/[^.]/.test(f.at(-1)), `${c}: feet on the bottom row`);
    }
  }
  assert.equal(SPRITES.tablet, undefined, 'no more sign tablets');
});

test('each person is traveller-sized, with idle and walk frames, and no glasses or beard', () => {
  for (const p of PEOPLE) {
    const s = SPRITES[`person-${p}`];
    assert.ok(s, p);
    assert.equal(s.frames.length, 6, `${p}: two idle and four walk frames`);
    assert.deepEqual(Object.keys(s.anims).sort(), ['idle', 'walk'], p);
    for (const f of s.frames) {
      assert.equal(f.length, 16, p);
      assert.ok(f.every((r) => r.length === 12), p);
      assert.ok(!f.join('').includes('w'), `${p}: no glasses`);
    }
  }
  // Each looks different from the others.
  const looks = PEOPLE.map((p) => SPRITES[`person-${p}`].frames[0].join(''));
  assert.equal(new Set(looks).size, PEOPLE.length);
});

test('each current interest has a picture for its find in the burrow', async () => {
  const { content } = await import('../site/game/content.js');
  for (const i of content.interests) assert.ok(SPRITES[`find-${i.icon}`], `${i.name}: find-${i.icon}`);
});

test('each room has its own kind of bug, and the blog room has a wolf', async () => {
  const { critterSprite } = await import('../site/game/critters.js');
  const rooms = ['hub', 'about', 'projects', 'blog', 'socials', 'island'];
  const names = rooms.map(critterSprite);
  assert.equal(new Set(names).size, rooms.length, names.join(' '));
  for (const n of names) assert.ok(SPRITES[n], n);
  assert.equal(critterSprite('island'), 'crab');
  assert.equal(SPRITES.wolf.frames.length, 2);
});

test('the wolf looks like a real wolf, but friendly: dark eye, tail up, long legs', () => {
  for (const f of SPRITES.wolf.frames) {
    const all = f.join('');
    assert.ok(!all.includes('Z') && !all.includes('G'), 'no glowing amber eye, no anime shine');
    assert.ok(all.includes('e'), 'a dark eye');
    const tailTop = f.findIndex((r) => /[^.]/.test(r.slice(0, 3)));
    const backTop = f.findIndex((r) => /k{6}/.test(r.slice(4, 12)));
    assert.ok(tailTop < backTop, 'the tail is held up, above the back');
    const legRows = f.filter((r, y) => y > backTop && !/[sWl]{4}/.test(r)).length;
    assert.ok(legRows >= 3, `real wolf legs: ${legRows} rows`);
    const head = f.findIndex((r) => r.includes('e'));
    assert.ok(head < backTop, 'the head is held up above the back');
  }
});
