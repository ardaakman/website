import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, mkdtempSync, copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseRoute, roomLayout, hashFor } from '../site/game/rooms.js';

test('parseRoute maps hashes to rooms and anything else to the hub', () => {
  assert.equal(parseRoute('#/projects'), 'projects');
  assert.equal(parseRoute('#/about'), 'about');
  assert.equal(parseRoute('#/blog'), 'blog');
  assert.equal(parseRoute('#/nope'), 'hub');
  assert.equal(parseRoute(''), 'hub');
  assert.equal(hashFor('about'), '#/about');
  assert.equal(hashFor('hub'), '#/');
});

test('roomLayout makes one thing per item and widens with the count', () => {
  const l = roomLayout('projects', [{}, {}, {}]);
  assert.equal(l.things.length, 3);
  assert.equal(l.width, 320);
  assert.equal(roomLayout('projects', new Array(8).fill({})).width, 64 + 72 * 8);
  assert.ok(l.things.every((t) => t.kind === 'shrine'));
});

test('an empty blog room shows an engraving', () => {
  const l = roomLayout('blog', []);
  assert.equal(l.things.length, 1);
  assert.equal(l.things[0].kind, 'engraving');
});

test('build-blog writes posts.json with one entry per post', () => {
  // Build in a temp copy so the real site/blog and content/blog are never touched.
  const dir = mkdtempSync(join(tmpdir(), 'blog-'));
  copyFileSync('build-blog.js', join(dir, 'build-blog.js'));
  mkdirSync(join(dir, 'content', 'blog', 'notes'), { recursive: true });
  writeFileSync(join(dir, 'content', 'blog', 'a.md'), '---\ntitle: A\n---\nhi\n');
  writeFileSync(join(dir, 'content', 'blog', 'notes', 'b.md'), '---\ntitle: B\ndate: 2026-12-01\n---\nhi\n');
  execFileSync('node', [join(dir, 'build-blog.js')]);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'site', 'blog', 'posts.json'), 'utf8')), [
    { title: 'B', date: '2026-12-01', url: '/blog/notes/b.html' },
    { title: 'A', date: '', url: '/blog/a.html' },
  ]);
});
