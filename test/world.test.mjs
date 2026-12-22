import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THINGS, PASSAGES, triggerFor, createGate, canMove, overlaps, strikeBox, GROUND_Y, W, H } from '../site/game/world.js';
import { content } from '../site/game/content.js';

test('each thing answers only its own action', () => {
  const to = (kind, room) => ({ kind, to: room });
  assert.equal(triggerFor(to('door', 'about'), 'up'), 'travel');
  assert.equal(triggerFor(to('gate', 'projects'), 'up'), 'travel');
  assert.equal(triggerFor(to('lift', 'blog'), 'down'), 'travel');
  assert.equal(triggerFor(to('lift', 'blog'), 'up'), null);
  assert.equal(triggerFor(to('moth', 'socials'), 'up'), 'travel');
  assert.equal(triggerFor(to('moth', 'socials'), 'down'), null);
  assert.equal(triggerFor({ kind: 'linksign' }, 'up'), 'link');
  assert.equal(triggerFor({ kind: 'linksign' }, 'strike'), null);
  assert.equal(triggerFor({ kind: 'bush' }, 'up'), null);
  assert.equal(triggerFor({ kind: 'bench' }, 'up'), 'hello');
  assert.equal(triggerFor({ kind: 'stone' }, 'up'), 'read');
  assert.equal(triggerFor(to('door', 'about'), 'strike'), null);
});

test('you leave a room the way you came in: the lift goes back up, the moth flies back down', () => {
  const back = (kind) => ({ kind, to: 'hub', back: true });
  assert.equal(triggerFor(back('lift'), 'up'), 'travel');
  assert.equal(triggerFor(back('lift'), 'down'), null);
  assert.equal(triggerFor(back('moth'), 'down'), 'travel');
  assert.equal(triggerFor(back('moth'), 'up'), null);
  assert.equal(triggerFor(back('door'), 'up'), 'travel');
  assert.equal(triggerFor(back('gate'), 'up'), 'travel');
  assert.equal(triggerFor({ kind: 'boat', to: 'hub', back: true }, 'land'), 'travel');
});

test('gate lets a key through once per cooldown', () => {
  let t = 0;
  const gate = createGate(800, () => t);
  assert.equal(gate('github'), true);
  t = 300; assert.equal(gate('github'), false);
  assert.equal(gate('twitter'), true);
  t = 900; assert.equal(gate('github'), true);
});

test('the character cannot move while a panel is open or during a transition', () => {
  assert.equal(canMove({ panelOpen: true, transitioning: false }), false);
  assert.equal(canMove({ panelOpen: false, transitioning: true }), false);
  assert.equal(canMove({ panelOpen: false, transitioning: false }), true);
});

test('the hub holds one entrance per room, inside the screen, in order, without overlap', () => {
  assert.equal(W, 320); assert.equal(H, 180); assert.equal(GROUND_Y, 148);
  const ways = THINGS.filter((t) => t.to);
  assert.deepEqual(ways.map((t) => t.kind), ['door', 'moth', 'lift', 'gate', 'boat']);
  assert.deepEqual(ways.map((t) => t.to), ['about', 'socials', 'blog', 'projects', 'island']);
  for (const t of ways) {
    assert.equal(PASSAGES[t.to], t.kind, t.id);
    assert.ok(t.x >= 0 && t.y >= 0 && t.y + t.h <= H, t.id);
    if (t.kind !== 'boat') assert.ok(t.x + t.w <= W, `${t.id} is on the first screen`);
  }
  for (let i = 1; i < THINGS.length; i++) {
    assert.ok(THINGS[i].x >= THINGS[i - 1].x + THINGS[i - 1].w, `${THINGS[i].id} overlaps`);
  }
});

test('content keeps the three links from the old page', () => {
  assert.deepEqual(content.links.map((l) => l.url), [
    'https://github.com/ardaakman',
    'https://www.linkedin.com/in/arda-akman/',
    'https://x.com/arda_akmann',
  ]);
});

test('content has the four parts of the bio, and the projects', () => {
  assert.equal(content.bio[0], 'I work on infrastructure, backend systems, and harness engineering.');
  assert.equal(content.bio.length, 4);
  assert.match(content.bio[1], /Delve/);
  assert.match(content.bio[1], /interned at .*Sigma Computing/);
  assert.doesNotMatch(JSON.stringify(content), /Thunder/);
  assert.equal(content.projects[0].url, 'https://sf-court-map.netlify.app');
});

test('overlaps is true only when two boxes share area', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  assert.equal(overlaps(a, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(overlaps(a, { x: 10, y: 0, w: 5, h: 5 }), false);
  assert.equal(overlaps(a, { x: -5, y: 9, w: 6, h: 6 }), true);
  assert.equal(overlaps(a, { x: 0, y: 11, w: 10, h: 10 }), false);
});

test('a strike reaches bugs on the ground from the ground and from a low jump', () => {
  const bug = { x: 106, y: GROUND_Y - 6, w: 8, h: 6 };
  assert.equal(overlaps(strikeBox({ x: 100, y: GROUND_Y }, 1, true), bug), true);
  assert.equal(overlaps(strikeBox({ x: 100, y: GROUND_Y - 14 }, 1, false), bug), true);
  assert.equal(overlaps(strikeBox({ x: 100, y: GROUND_Y }, -1, true), bug), false, 'facing away');
  // Crystals hang above: a jump strike reaches them, a ground strike does not.
  const crystal = { x: 104, y: 86, w: 10, h: 18 };
  assert.equal(overlaps(strikeBox({ x: 100, y: GROUND_Y }, 1, true), crystal), false);
  assert.equal(overlaps(strikeBox({ x: 100, y: GROUND_Y - 30 }, 1, false), crystal), true);
});

test('a click does what the key does, for everything that answers a key', async () => {
  const { clickFor } = await import('../site/game/world.js');
  assert.equal(clickFor({ kind: 'door', to: 'about' }), 'travel');
  assert.equal(clickFor({ kind: 'stele' }), 'post');
  assert.equal(clickFor({ kind: 'bush' }), null);
});
