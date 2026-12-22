import { NICHE_SHELF } from '../site/game/rooms.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseRoute, roomLayout, hashFor, groundSegments, SOCIALS_EDGE, CREATURES, PEOPLE } from '../site/game/rooms.js';
import { THINGS } from '../site/game/world.js';
import { content } from '../site/game/content.js';

test('parseRoute maps hashes to rooms and anything else to the hub', () => {
  assert.equal(parseRoute('#/projects'), 'projects');
  assert.equal(parseRoute('#/about'), 'about');
  assert.equal(parseRoute('#/blog'), 'blog');
  assert.equal(parseRoute('#/socials'), 'socials');
  assert.equal(parseRoute('#/nope'), 'hub');
  assert.equal(parseRoute(''), 'hub');
  assert.equal(hashFor('about'), '#/about');
  assert.equal(hashFor('hub'), '#/');
});

test('roomLayout makes one thing per item and widens with the count', () => {
  const l = roomLayout('projects', [{}, {}, {}]);
  assert.equal(l.width, 320);
  assert.equal(roomLayout('projects', new Array(8).fill({})).width, 64 + 72 * 8);
  assert.equal(l.things.filter((t) => t.kind === 'shrine').length, 3);
});

test('every room has one way out, the same kind as the hub entrance that leads in', () => {
  for (const room of ['about', 'projects', 'blog', 'socials']) {
    for (const items of [[], [{}, {}]]) {
      const exits = roomLayout(room, items).things.filter((t) => t.to === 'hub');
      assert.equal(exits.length, 1, room);
      assert.equal(exits[0].kind, THINGS.find((t) => t.to === room).kind, room);
    }
  }
});

test('the socials room holds a creature per link, standing on the walkway, and the bench', () => {
  const l = roomLayout('socials', content.links);
  const signs = l.things.filter((t) => t.kind === 'linksign');
  assert.deepEqual(signs.map((t) => t.link), ['github', 'linkedin', 'twitter']);
  assert.equal(l.things.some((t) => t.kind === 'crystal'), false);
  const exit = l.things.find((t) => t.to === 'hub');
  const bench = l.things.find((t) => t.kind === 'bench');
  let prev = exit.x + exit.w;
  for (const s of signs) {
    assert.equal(s.y + s.h, 148, `${s.link} stands on the ground`);
    assert.ok(s.x >= SOCIALS_EDGE && s.x >= prev + 8, `${s.link} on the walkway, apart from the last thing`);
    prev = s.x + s.w;
  }
  assert.ok(prev + 8 <= bench.x, 'the last sign is apart from the bench');
  assert.equal(l.things.filter((t) => t.kind === 'bench').length, 1);
  assert.equal(l.width, 320);
});

test('an empty blog room shows an engraving', () => {
  const l = roomLayout('blog', []);
  assert.deepEqual(l.things.map((t) => t.kind), ['lift', 'engraving']);
});

test('build-blog writes posts.json with one entry per post', () => {
  // Build in a temp copy so the real site/blog and content/blog are never touched.
  const dir = mkdtempSync(join(tmpdir(), 'blog-'));
  copyFileSync('build-blog.js', join(dir, 'build-blog.js'));
  mkdirSync(join(dir, 'site', 'game'), { recursive: true });
  // The builder also fills the home page, from the garden's words and sprites.
  for (const f of ['site/index.html', 'site/game/content.js', 'site/game/sprites.js']) copyFileSync(f, join(dir, f));
  mkdirSync(join(dir, 'content', 'blog', 'notes'), { recursive: true });
  writeFileSync(join(dir, 'content', 'blog', 'a.md'), '---\ntitle: A\n---\nhi\n');
  writeFileSync(join(dir, 'content', 'blog', 'notes', 'b.md'), '---\ntitle: B\ndate: 2026-12-01\nblurb: A teaser.\n---\nhi\n');
  execFileSync('node', [join(dir, 'build-blog.js')]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'site', 'blog', 'posts.json'), 'utf8')), [
    { title: 'B', date: '2026-12-01', url: '/blog/notes/b.html', blurb: 'A teaser.' },
    { title: 'A', date: '', url: '/blog/a.html' },
  ]);
  const home = readFileSync(join(dir, 'site', 'index.html'), 'utf8');
  assert.match(home, /<a href="\/blog\/notes\/b\.html">B<\/a>/);
  assert.match(home, /A teaser\./);
  assert.doesNotMatch(home, /How do models vote\?<\/a>/, 'posts that are gone leave the page');
});

test('in the socials room the moth waits at the walkway edge, where the player can reach it', () => {
  const exit = roomLayout('socials', content.links).things.find((t) => t.to === 'hub');
  assert.equal(exit.kind, 'moth');
  // The walkway starts at x 40 and the player is about 8 px wide, so the exit's middle must be past 44.
  assert.ok(exit.x + exit.w / 2 >= 44, `exit middle ${exit.x + exit.w / 2}`);
  assert.deepEqual(SOCIALS_EDGE, 40);
});

test('ground segments for each room avoid the lift shaft and the open air in the treetops', () => {
  const hub = groundSegments('hub', 540);
  assert.ok(hub.length >= 1);
  for (const [a, b] of hub) assert.ok(b <= 160 || a >= 190, `${a}-${b} crosses the lift shaft`);
  for (const [a] of groundSegments('socials', 320)) assert.ok(a >= SOCIALS_EDGE);
  for (const [a] of groundSegments('blog', 320)) assert.ok(a >= 38);
  for (const [a, b] of groundSegments('about', 600)) assert.ok(a >= 0 && b <= 600 && b - a >= 40);
});

// ---------- the pond at the hub's right end, and the secret island by boat ----------
import { POND, ISLAND, ROOMS, HUB_WIDTH } from '../site/game/rooms.js';
import { triggerFor, GROUND_Y } from '../site/game/world.js';

test('the island has an address; the pond is part of the hub, not a room', () => {
  assert.equal(parseRoute('#/island'), 'island');
  assert.equal(parseRoute('#/pond'), 'hub');
  assert.ok(!ROOMS.includes('pond'));
});

test('the hub runs on past one screen to the pond, the bush marking the way with no signpost', () => {
  assert.ok(HUB_WIDTH > 480, `hub width ${HUB_WIDTH}`);
  const gate = THINGS.find((t) => t.to === 'projects');
  const bush = THINGS.find((t) => t.kind === 'bush');
  assert.equal(THINGS.some((t) => t.kind === 'sign'), false);
  assert.ok(bush.x > gate.x + gate.w + 8 && bush.x < 320, 'the bush starts on the first screen, past the gate');
  assert.ok(POND.jettyStart > 320, 'the pond is off the first screen');
});

test('a running jump from the jetty lands on the boat to the island; walking off the end splashes in', () => {
  const boat = THINGS.find((x) => x.to === 'island');
  assert.equal(boat.kind, 'boat');
  assert.equal(triggerFor(boat, 'land'), 'travel');
  // Walking off the end at full speed drops below the deck before reaching the boat.
  const gap = boat.x - POND.jettyEnd;
  assert.ok(gap >= 22 && gap <= 28, `gap ${gap}`);
  assert.ok(boat.x + boat.w <= HUB_WIDTH - 6, 'the whole boat is inside the hub');
  assert.ok(HUB_WIDTH - 6 - (boat.x + boat.w) < 8, 'no water past the boat wide enough to fall into');
  assert.ok(boat.y > GROUND_Y, 'the deck sits a little below the jetty');
});

test('the island is left by the same boat, waiting off the shore', () => {
  const l = roomLayout('island', []);
  const boat = l.things.find((x) => x.to === 'hub');
  assert.equal(boat.kind, 'boat');
  assert.equal(triggerFor(boat, 'land'), 'travel');
  const gap = ISLAND.shoreX - (boat.x + boat.w);
  assert.ok(gap >= 22 && gap <= 28, `gap ${gap}`);
});

test('critters stay on dry land', () => {
  for (const [, b] of groundSegments('hub', HUB_WIDTH)) assert.ok(b <= POND.jettyStart, `${b}`);
  for (const [a, b] of groundSegments('island', 320)) assert.ok(a >= ISLAND.shoreX + 4 && b <= 312, `${a}-${b}`);
});

test('the bush stands before the jetty, across the edge where the view pans', async () => {
  const { SCREEN_SWITCH } = await import('../site/game/movement.js');
  const bush = THINGS.find((t) => t.kind === 'bush');
  assert.ok(bush, 'a bush in the hub');
  assert.ok(bush.x + bush.w <= POND.jettyStart, 'the bush is before the jetty');
  assert.ok(bush.x < SCREEN_SWITCH.right && SCREEN_SWITCH.right < bush.x + bush.w, 'you are in the bush when the view pans');
  assert.ok(bush.x + bush.w > 320, 'it runs off the first screen');
});

test('people roam the about and blog rooms; animals hold the links in the socials room', () => {
  const rooms = [['about', [{}, {}, {}, {}, {}], 'person', PEOPLE], ['blog', [{}, {}, {}], 'person', PEOPLE], ['socials', content.links, 'creature', CREATURES]];
  for (const [room, items, field, names] of rooms) {
    const talkers = roomLayout(room, items).things.filter((t) => ['stone', 'stele', 'linksign'].includes(t.kind));
    assert.equal(talkers.length, items.length, room);
    for (const [i, t] of talkers.entries()) {
      assert.ok(names.includes(t[field]), `${room} ${i}: ${t[field]}`);
      assert.equal(t[field === 'person' ? 'creature' : 'person'], undefined, `${room} ${i}: one or the other`);
      if (i) assert.notEqual(t[field], talkers[i - 1][field], `${room} ${i}: not the same as the one before`);
    }
  }
});

test('back from a blog post, you stand beside the creature that holds it', async () => {
  const { returnSpot } = await import('../site/game/rooms.js');
  const posts = [{ title: 'A', url: '/blog/a.html' }, { title: 'B', url: '/blog/notes/b.html' }];
  const { things } = roomLayout('blog', posts);
  const b = things.find((t) => t.item?.url === '/blog/notes/b.html');
  const spot = returnSpot(things, '/blog/notes/b.html');
  assert.ok(spot.x < b.x + b.w / 2 && spot.x > b.x - 24, `beside it: ${spot.x}`);
  assert.equal(spot.facing, 1, 'facing it');
  // Hosts may drop ".html" from the address.
  assert.deepEqual(returnSpot(things, '/blog/notes/b'), spot);
  assert.deepEqual(returnSpot(things, '/blog/notes/b/'), spot);
  assert.equal(returnSpot(things, '/blog/gone.html'), null);
  assert.equal(returnSpot(things, null), null);
});

test('the island has a hole by a shovel, not a chest; down into it goes to the burrow', () => {
  const l = roomLayout('island', []);
  assert.equal(l.things.some((x) => x.kind === 'chest'), false);
  const hole = l.things.find((x) => x.kind === 'hole');
  assert.equal(hole.to, 'burrow');
  assert.ok(hole.x > ISLAND.shoreX + 20 && hole.x + hole.w < 312, `on the sand: ${hole.x}`);
  assert.equal(triggerFor(hole, 'down'), 'travel');
  assert.equal(triggerFor(hole, 'up'), null);
});

test('the burrow is left up through the same hole, and holds one find per current interest', () => {
  assert.equal(parseRoute('#/burrow'), 'burrow');
  assert.ok(content.interests.length >= 3);
  const l = roomLayout('burrow', content.interests);
  const exits = l.things.filter((x) => x.to);
  assert.equal(exits.length, 1);
  assert.equal(exits[0].kind, 'hole');
  assert.equal(exits[0].to, 'island');
  assert.equal(exits[0].back, true);
  assert.equal(triggerFor(exits[0], 'up'), 'travel');
  const finds = l.things.filter((x) => x.kind === 'interest');
  assert.deepEqual(finds.map((f) => f.item.name), content.interests.map((i) => i.name));
  for (const f of finds) {
    assert.equal(triggerFor(f, 'up'), 'interest');
    assert.equal(f.y + f.h, GROUND_Y - NICHE_SHELF, `${f.item.name} sits on a shelf in a niche in the wall, not on the floor`);
    assert.ok(f.x > exits[0].x + exits[0].w, `${f.item.name} is clear of the way out`);
  }
  assert.deepEqual(groundSegments('burrow', l.width), [], 'no bugs underground');
});

test('crabs keep off the hole and its shovel', () => {
  const hole = roomLayout('island', []).things.find((x) => x.kind === 'hole');
  for (const [a, b] of groundSegments('island', 320)) assert.ok(b <= hole.x - 4 || a >= hole.x + hole.w + 26, `${a}-${b}`);
});

test('up at the wolf starts a chat', () => {
  assert.equal(triggerFor({ kind: 'wolf' }, 'up'), 'chat');
});
