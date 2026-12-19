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

test('blog pages wear the game skin exactly where the game runs, picked as the home page does', async () => {
  const { initialMode } = await import('../site/game/mode.js');
  for (const file of ['site/blog/how-do-models-vote.html', 'site/blog/index.html']) {
    const html = readFileSync(file, 'utf8');
    assert.match(html, /<link rel="stylesheet" href="\/game\/blog-fun\.css" \/>/, file);
    assert.match(html, /<a class="fun-back" href="\/#\/blog">/, file);
    assert.doesNotMatch(html, /simple mode|fun mode/, `${file}: no mode switch`);
    const script = html.match(/<script id="mode-skin">([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script, `${file}: a mode script in the head`);
    for (const saved of [null, 'game', 'simple']) {
      for (const touch of [false, true]) {
        for (const width of [500, 1280]) {
          for (const reducedMotion of [false, true]) {
            const classes = new Set();
            const env = {
              localStorage: { getItem: () => saved },
              matchMedia: (q) => ({ matches: q.includes('reduce') ? reducedMotion : touch }),
              innerWidth: width,
              document: { documentElement: { classList: { add: (c) => classes.add(c) } } },
            };
            new Function(...Object.keys(env), script)(...Object.values(env));
            const want = initialMode({ saved, touch, width, reducedMotion }) === 'game';
            assert.equal(classes.has('fun'), want, `${file} ${JSON.stringify({ saved, touch, width, reducedMotion })}`);
          }
        }
      }
    }
  }
});
