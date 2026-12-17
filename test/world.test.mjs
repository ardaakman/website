import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THINGS, triggerFor, createGate, canMove, GROUND_Y, W, H } from '../site/game/world.js';
import { content } from '../site/game/content.js';

test('each thing answers only its own action', () => {
  assert.equal(triggerFor('tablet', 'up'), 'about');
  assert.equal(triggerFor('lift', 'down'), 'blog');
  assert.equal(triggerFor('lift', 'up'), null);
  assert.equal(triggerFor('gate', 'up'), 'projects');
  assert.equal(triggerFor('crystal', 'strike'), 'link');
  assert.equal(triggerFor('crystal', 'up'), null);
  assert.equal(triggerFor('bench', 'up'), 'hello');
  assert.equal(triggerFor('tablet', 'strike'), null);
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

test('hub things sit inside the screen, in order, without overlap', () => {
  assert.equal(W, 320); assert.equal(H, 180); assert.equal(GROUND_Y, 148);
  const order = THINGS.map((t) => t.kind);
  assert.deepEqual(order, ['tablet', 'crystal', 'crystal', 'crystal', 'lift', 'gate', 'bench']);
  for (const t of THINGS) {
    assert.ok(t.x >= 0 && t.x + t.w <= W && t.y >= 0 && t.y + t.h <= H, t.id);
  }
  for (let i = 1; i < THINGS.length; i++) {
    assert.ok(THINGS[i].x >= THINGS[i - 1].x + THINGS[i - 1].w, `${THINGS[i].id} overlaps`);
  }
});

test('crystals hold the three links from the old page', () => {
  const ids = THINGS.filter((t) => t.kind === 'crystal').map((t) => t.link);
  assert.deepEqual(ids, ['github', 'linkedin', 'twitter']);
  assert.deepEqual(content.links.map((l) => l.url), [
    'https://github.com/ardaakman',
    'https://www.linkedin.com/in/arda-akman/',
    'https://x.com/arda_akmann',
  ]);
});

test('content keeps the bio and projects from the old page', () => {
  assert.equal(content.bio[0], 'I build backend systems, infrastructure, and developer tooling.');
  assert.equal(content.bio.length, 4);
  assert.equal(content.projects[0].url, 'https://sf-court-map.netlify.app');
});
