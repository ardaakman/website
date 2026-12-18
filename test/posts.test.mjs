import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

test('the "How do models vote?" post is in the blog, with every chart it shows', () => {
  const md = readFileSync('content/blog/how-do-models-vote.md', 'utf8');
  assert.match(md, /^---\ntitle: How do models vote\?\ndate: 2026-11-02\n---/);
  const imgs = [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.equal(imgs.length, 6, 'the cover and five charts');
  for (const src of imgs) assert.ok(existsSync(`site${src}`), `${src} is in site/`);
  assert.match(md, /x\.com\/arda_akmann\/status\/2117323897792274889/, 'links to the original on X');
});
