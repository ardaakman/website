# arda akman — personal site

A static site, no framework. The home page is plain HTML with a pixel-art garden you can walk around in;
everything in the garden is also written on the page.

- Words: `site/game/content.js` (bio, projects, interests, links) and `content/blog/*.md` (posts).
- `npm run build` writes the blog pages and fills the marked parts of `site/index.html` from those.
- `npm run dev` serves `site/` locally. `npm run poster` retakes the garden's still pictures.
- `npm test` runs the unit tests, `npm run smoke` the browser tests.
- Look: `site/theme.css` for every page, `site/game/scenery.js` for the garden's palettes,
  `site/game/layers.js` for what is drawn in front of what.
