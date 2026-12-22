import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

test('the "How do models vote?" post is in the blog, with every chart it shows', () => {
  const md = readFileSync('content/blog/how-do-models-vote.md', 'utf8');
  assert.match(md, /^---\ntitle: How do models vote\?\ndate: 2026-11-02\n(blurb: .+\n)?---/);
  const imgs = [...md.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)].map((m) => m[1]);
  assert.equal(imgs.length, 6, 'the cover and five charts');
  for (const src of imgs) assert.ok(existsSync(`site${src}`), `${src} is in site/`);
  assert.match(md, /x\.com\/arda_akmann\/status\/2117323897792274889/, 'links to the original on X');
});

test('blog pages share the site theme and lead back to the garden', () => {
  for (const file of ['site/blog/how-do-models-vote.html', 'site/blog/index.html']) {
    const html = readFileSync(file, 'utf8');
    assert.match(html, /<link rel="stylesheet" href="\/theme\.css" \/>/, file);
    assert.match(html, /<a class="garden-back" href="\/#\/blog">/, file);
  }
});

test('the home page carries the same words as the garden, and every post', async () => {
  const { content } = await import('../site/game/content.js');
  const html = readFileSync('site/index.html', 'utf8');
  const posts = JSON.parse(readFileSync('site/blog/posts.json', 'utf8'));
  const words = [
    content.bio[0], content.bio[1], content.bio[3],
    ...content.projects.flatMap((p) => [p.name, p.blurb, p.url, p.source]),
    ...content.interests.flatMap((i) => [i.name, i.text]),
    ...content.links.map((l) => l.url), ...posts.flatMap((p) => [p.title, p.url]),
  ];
  for (const w of words) assert.ok(html.includes(w), `not on the home page (run npm run build): ${w}`);
});
