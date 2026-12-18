#!/usr/bin/env node
/**
 * Zero-dependency static blog generator.
 *
 * Reads markdown posts from content/blog/ (folders allowed, any depth) and
 * mirrors the directory tree into site/blog/:
 *   - content/blog/foo/bar.md      -> site/blog/foo/bar.html
 *   - every folder (incl. root)    -> an index.html listing its folders + posts
 *
 * The blog pages render as a simple file browser: folders first, then posts,
 * with breadcrumbs for navigation. site/blog/ is wiped and regenerated on
 * every build, so deleting a markdown file or folder removes its pages.
 *
 * Each post starts with simple frontmatter:
 *   ---
 *   title: My Post Title
 *   date: 2026-06-29
 *   ---
 *   Markdown body...
 *
 * The output slug is the markdown filename without the .md extension.
 * Write posts locally, run `npm run build`, commit, and push.
 */

const fs = require('fs');
const path = require('path');
// The game's own mode choice, so a blog page picks fun or simple the same way the home page does.
const { initialMode, NARROW_PX } = require('./site/game/mode.js');

const ROOT = __dirname;
const SRC_DIR = path.join(ROOT, 'content', 'blog');
const OUT_DIR = path.join(ROOT, 'site', 'blog');

// ---------- helpers ----------

function escapeHtml(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}

// Parse `--- ... ---` frontmatter. Returns { meta, body }.
function parseFrontmatter(raw) {
  const meta = {};
  let body = raw;
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(raw);
  if (match) {
    body = raw.slice(match[0].length);
    for (const line of match[1].split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      val = val.replace(/^["']|["']$/g, '');
      meta[key] = val;
    }
  }
  return { meta, body };
}

// Inline formatting: code, bold, italic, links. Operates on already-escaped text.
function renderInline(text) {
  let out = escapeHtml(text);
  // inline code (protect contents from further formatting)
  const codeStash = [];
  out = out.replace(/`([^`]+)`/g, (_, c) => {
    codeStash.push(c);
    return `\u0000CODE${codeStash.length - 1}\u0000`;
  });
  // images ![alt](src)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,
    (_, alt, src) => `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}" />`);
  // links [text](href)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => {
    const ext = /^https?:/.test(href);
    const attrs = ext ? ' target="_blank" rel="noopener"' : '';
    return `<a href="${escapeAttr(href)}"${attrs}>${t}</a>`;
  });
  // bold then italic
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  // restore inline code
  out = out.replace(/\u0000CODE(\d+)\u0000/g,
    (_, i) => `<code>${escapeHtml(codeStash[Number(i)])}</code>`);
  return out;
}

// Minimal block-level markdown -> HTML.
function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const html = [];
  let i = 0;
  let para = [];

  const flushPara = () => {
    if (para.length) {
      html.push(`<p>${renderInline(para.join(' '))}</p>`);
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    // fenced code block
    if (/^```/.test(line)) {
      flushPara();
      const code = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // closing fence
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    // blank line
    if (/^\s*$/.test(line)) {
      flushPara();
      i++;
      continue;
    }

    // heading
    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flushPara();
      const level = h[1].length;
      html.push(`<h${level}>${renderInline(h[2].trim())}</h${level}>`);
      i++;
      continue;
    }

    // horizontal rule
    if (/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line)) {
      flushPara();
      html.push('<hr />');
      i++;
      continue;
    }

    // blockquote
    if (/^>\s?/.test(line)) {
      flushPara();
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      html.push(`<blockquote>${renderInline(quote.join(' '))}</blockquote>`);
      continue;
    }

    // unordered list
    if (/^\s*[-*+]\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i++;
      }
      html.push(`<ul>${items.map((t) => `<li>${renderInline(t)}</li>`).join('')}</ul>`);
      continue;
    }

    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      html.push(`<ol>${items.map((t) => `<li>${renderInline(t)}</li>`).join('')}</ol>`);
      continue;
    }

    // default: paragraph text
    para.push(line.trim());
    i++;
  }
  flushPara();
  return html.join('\n');
}

function formatDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

// ---------- page templates ----------

const HEAD_STYLE = `  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>A</text></svg>" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;500;600&display=swap" rel="stylesheet" />
  <script>
    const theme = localStorage.getItem('theme') || 'light';
    if (theme === 'dark') document.documentElement.classList.add('dark-mode');
  </script>
  <script id="mode-skin">
    // In fun mode the page wears the game's night-garden skin (see /game/blog-fun.css).
    (function () {
      var NARROW_PX = ${NARROW_PX};
      var initialMode = ${initialMode.toString().replace(/\n/g, '\n      ')};
      var saved = null;
      try { saved = localStorage.getItem('mode'); } catch (e) { /* storage blocked */ }
      var mode = initialMode({
        saved: saved,
        touch: matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches,
        width: innerWidth,
        reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      });
      if (mode === 'game') document.documentElement.classList.add('fun');
    })();
  </script>
  <link rel="stylesheet" href="/game/blog-fun.css" />
  <style>
    :root {
      --bg: #ffffff;
      --text: #111111;
      --muted: #5a5a5a;
      --border: #dddddd;
      --code-bg: #f4f4f4;
      --mono: 'IBM Plex Mono', 'SFMono-Regular', Consolas, monospace;
      --serif: 'Newsreader', Georgia, serif;
      --display: 'Cormorant Garamond', Georgia, serif;
    }
    html.dark-mode {
      --bg: #060606;
      --text: #f3f3f3;
      --muted: #9a9a9a;
      --border: #2a2a2a;
      --code-bg: #121212;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html { scroll-behavior: smooth; background: var(--bg); }
    body {
      min-height: 100vh;
      background: var(--bg);
      color: var(--text);
      font-family: var(--serif);
      font-size: 17px;
      line-height: 1.75;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      transition: background-color 0.25s ease, color 0.25s ease;
    }
    a { color: inherit; text-decoration: none; transition: border-color 0.2s ease; }
    ::selection { background: var(--text); color: var(--bg); }

    .container {
      width: min(720px, calc(100% - 48px));
      margin: 0 auto;
      padding: 40px 0 64px;
      animation: fadeIn 0.45s ease-out both;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
      padding-bottom: 22px;
      border-bottom: 1px solid var(--border);
    }
    .site-title {
      font-family: var(--display);
      font-size: 32px;
      font-weight: 500;
      letter-spacing: 0.03em;
    }
    nav { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; }
    .nav-link {
      color: var(--muted);
      font-size: 14px;
      letter-spacing: 0.04em;
      text-transform: lowercase;
      border-bottom: 1px solid transparent;
      padding-bottom: 2px;
    }
    .nav-link:hover, .nav-link.active { color: var(--text); border-bottom-color: currentColor; }

    .theme-toggle {
      width: 34px; height: 34px;
      border: 1px solid var(--border);
      border-radius: 999px;
      background: transparent;
      color: var(--text);
      display: inline-flex; align-items: center; justify-content: center;
      cursor: pointer;
      transition: border-color 0.2s ease, transform 0.2s ease;
    }
    .theme-toggle:hover { border-color: var(--text); transform: translateY(-1px); }
    .theme-toggle svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.5; }
    html.dark-mode .sun-icon { display: block; }
    html.dark-mode .moon-icon { display: none; }
    html:not(.dark-mode) .sun-icon { display: none; }
    html:not(.dark-mode) .moon-icon { display: block; }

    main { padding-top: 44px; }
    h1 { font-family: var(--display); font-size: clamp(36px, 5vw, 46px); font-weight: 500; letter-spacing: -0.01em; line-height: 1.1; margin-bottom: 8px; }
    h2 { font-family: var(--display); font-size: 28px; font-weight: 500; margin: 36px 0 10px; }
    h3 { font-family: var(--display); font-size: 23px; font-weight: 500; margin: 28px 0 8px; }
    .lede { color: var(--muted); font-size: 15px; margin-bottom: 40px; }
    .post-date { color: var(--muted); font-family: var(--mono); font-size: 13px; margin-bottom: 40px; }

    article p { color: var(--muted); margin-bottom: 20px; }
    article ul, article ol { color: var(--muted); padding-left: 24px; margin-bottom: 20px; }
    article li { margin: 6px 0; }
    article a { color: var(--text); border-bottom: 1px solid var(--border); }
    article a:hover { border-bottom-color: currentColor; }
    article strong { color: var(--text); font-weight: 600; }
    article img { max-width: 100%; border-radius: 6px; }
    blockquote { border-left: 2px solid var(--text); padding-left: 18px; color: var(--muted); margin-bottom: 20px; }
    code { font-family: var(--mono); font-size: 0.85em; background: var(--code-bg); padding: 2px 5px; border-radius: 4px; }
    pre { background: var(--code-bg); border-radius: 8px; padding: 16px; overflow-x: auto; margin-bottom: 20px; }
    pre code { background: none; padding: 0; font-size: 13.5px; line-height: 1.6; }
    hr { border: none; border-top: 1px solid var(--border); margin: 32px 0; }

    .crumbs { color: var(--muted); font-family: var(--mono); font-size: 13px; margin-bottom: 32px; }
    .crumbs a { border-bottom: 1px solid transparent; padding-bottom: 1px; }
    .crumbs a:hover { color: var(--text); border-bottom-color: currentColor; }
    .fs-list { list-style: none; font-family: var(--mono); font-size: 15px; }
    .fs-item {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 16px;
      padding: 12px 2px;
      border-bottom: 1px solid var(--border);
    }
    .fs-item a { display: inline-flex; align-items: baseline; gap: 10px; min-width: 0; }
    .fs-item a:hover .fs-name { color: var(--muted); }
    .fs-icon { color: var(--muted); font-size: 13px; flex-shrink: 0; }
    .fs-name { overflow-wrap: anywhere; }
    .fs-dir .fs-name::after { content: '/'; color: var(--muted); }
    .fs-meta { color: var(--muted); font-size: 12.5px; white-space: nowrap; }
    .empty { color: var(--muted); }

    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(12px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (prefers-reduced-motion: reduce) { .container { animation: none; } * { transition: none !important; } }
    @media screen and (max-width: 600px) {
      .site-title { font-size: 26px; }
      h1 { font-size: 32px; }
    }
  </style>`;

const THEME_SCRIPT = `  <script>
    const btn = document.getElementById('theme-toggle');
    btn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.toggle('dark-mode');
      localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
    // Switch between the game skin and the plain page, and remember it, as the home page does.
    const setMode = (m) => {
      try { localStorage.setItem('mode', m); } catch (e) { /* storage blocked */ }
      document.documentElement.classList.toggle('fun', m === 'game');
    };
    document.querySelector('.fun-simple').addEventListener('click', () => setMode('simple'));
    // Back to the game's blog room, beside the one who holds this post: the button or esc.
    const backToGame = () => {
      try { sessionStorage.setItem('return-post', location.pathname); } catch (e) { /* storage blocked */ }
      location.href = '/#/blog';
    };
    document.querySelector('.fun-back').addEventListener('click', (e) => { e.preventDefault(); backToGame(); });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.documentElement.classList.contains('fun')) backToGame();
    });
    document.querySelector('.fun-on').addEventListener('click', () => setMode('game'));
  </script>`;

const TOGGLE_BUTTON = `<button class="theme-toggle" id="theme-toggle" aria-label="Toggle dark mode">
          <svg class="theme-icon sun-icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4"/></svg>
          <svg class="theme-icon moon-icon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>
        </button>`;

function siteHeader() {
  return `    <div class="fun-bar">
      <a class="fun-back" href="/#/blog">esc · back to the garden</a>
      <button class="fun-simple" type="button">simple mode</button>
    </div>
    <header>
      <a href="/" class="site-title">arda akman</a>
      <nav>
        <a class="nav-link active" href="/blog/">blog</a>
        <a class="nav-link" href="https://github.com/ardaakman" target="_blank" rel="noopener">github</a>
        <a class="nav-link" href="https://www.linkedin.com/in/arda-akman/" target="_blank" rel="noopener">linkedin</a>
        <a class="nav-link" href="https://x.com/arda_akmann" target="_blank" rel="noopener">twitter</a>
        ${TOGGLE_BUTTON}
        <button class="fun-on" type="button">fun mode</button>
      </nav>
    </header>`;
}

// '/blog/' URL for a folder given its path segments (['foo', 'bar'] -> /blog/foo/bar/).
function dirUrl(segments) {
  return '/blog/' + segments.map((s) => encodeURIComponent(s) + '/').join('');
}

// "blog / foo / bar" breadcrumb trail; every segment except the last is a link.
function crumbs(segments, current) {
  const parts = [`<a href="${dirUrl([])}">blog</a>`];
  segments.forEach((seg, i) => {
    parts.push(`<a href="${escapeAttr(dirUrl(segments.slice(0, i + 1)))}">${escapeHtml(seg)}</a>`);
  });
  parts.push(escapeHtml(current));
  return `<p class="crumbs">${parts.join(' / ')}</p>`;
}

function postPage(post) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="description" content="${escapeAttr(post.title)}" />
  <title>${escapeHtml(post.title)} — Arda Akman</title>
${HEAD_STYLE}
</head>
<body>
  <div class="container">
${siteHeader()}
    <main>
      <article>
        ${crumbs(post.segments, post.slug)}
        <h1>${escapeHtml(post.title)}</h1>
        ${post.dateLabel ? `<p class="post-date">${escapeHtml(post.dateLabel)}</p>` : ''}
        ${post.html}
      </article>
    </main>
  </div>
${THEME_SCRIPT}
</body>
</html>
`;
}

function dirPage(node) {
  const isRoot = node.segments.length === 0;
  const rows = [];

  if (!isRoot) {
    rows.push(
      `<li class="fs-item fs-dir"><a href="${escapeAttr(
        dirUrl(node.segments.slice(0, -1))
      )}"><span class="fs-icon">&#8617;</span><span class="fs-name">..</span></a></li>`
    );
  }
  for (const dir of node.dirs) {
    const label = dir.count === 1 ? '1 post' : `${dir.count} posts`;
    rows.push(
      `<li class="fs-item fs-dir"><a href="${escapeAttr(dirUrl(dir.segments))}"><span class="fs-icon">&#9656;</span><span class="fs-name">${escapeHtml(
        dir.name
      )}</span></a><span class="fs-meta">${label}</span></li>`
    );
  }
  for (const post of node.posts) {
    rows.push(
      `<li class="fs-item fs-post"><a href="${escapeAttr(
        dirUrl(post.segments) + encodeURIComponent(post.slug) + '.html'
      )}"><span class="fs-name">${escapeHtml(post.title)}</span></a>${
        post.dateLabel ? `<span class="fs-meta">${escapeHtml(post.dateLabel)}</span>` : ''
      }</li>`
    );
  }

  const body = rows.length
    ? `<ul class="fs-list">${rows.join('')}</ul>`
    : `<p class="empty">No posts yet — coming soon.</p>`;
  const title = isRoot ? 'blog' : node.name;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="description" content="Writing by Arda Akman." />
  <title>${escapeHtml(isRoot ? 'Blog' : `${node.name} — Blog`)} — Arda Akman</title>
${HEAD_STYLE}
</head>
<body>
  <div class="container">
${siteHeader()}
    <main>
      ${isRoot ? '' : crumbs(node.segments.slice(0, -1), node.name)}
      <h1>${escapeHtml(title)}</h1>
      ${isRoot ? '<p class="lede">Notes on backend systems, infra, and whatever I find interesting.</p>' : ''}
      ${body}
    </main>
  </div>
${THEME_SCRIPT}
</body>
</html>
`;
}

// ---------- build ----------

// newest first by date, then by slug
function byDate(a, b) {
  if (a.date && b.date) return b.date.localeCompare(a.date);
  if (a.date) return -1;
  if (b.date) return 1;
  return b.slug.localeCompare(a.slug);
}

// Recursively read a content folder into { name, segments, dirs, posts, count }.
// Folders with no markdown anywhere inside are dropped.
function readTree(segments) {
  const abs = path.join(SRC_DIR, ...segments);
  const dirs = [];
  const posts = [];

  for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isDirectory()) {
      const child = readTree([...segments, entry.name]);
      if (child.count > 0) dirs.push(child);
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      const raw = fs.readFileSync(path.join(abs, entry.name), 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      const slug = entry.name.replace(/\.md$/, '');
      posts.push({
        slug,
        segments,
        title: meta.title || slug,
        date: meta.date || '',
        dateLabel: formatDate(meta.date),
        html: renderMarkdown(body),
      });
    }
  }

  dirs.sort((a, b) => a.name.localeCompare(b.name));
  posts.sort(byDate);

  return {
    name: segments.length ? segments[segments.length - 1] : 'blog',
    segments,
    dirs,
    posts,
    count: posts.length + dirs.reduce((n, d) => n + d.count, 0),
  };
}

function writeTree(node) {
  const outDir = path.join(OUT_DIR, ...node.segments);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'index.html'), dirPage(node));
  for (const post of node.posts) {
    fs.writeFileSync(path.join(outDir, `${post.slug}.html`), postPage(post));
  }
  for (const dir of node.dirs) {
    writeTree(dir);
  }
}

function flattenPosts(node) {
  const own = node.posts.map((p) => ({
    title: p.title,
    date: p.date,
    url: '/blog/' + [...p.segments, p.slug + '.html'].map(encodeURIComponent).join('/'),
  }));
  return own.concat(...node.dirs.map(flattenPosts));
}

function build() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });

  const tree = fs.existsSync(SRC_DIR)
    ? readTree([])
    : { name: 'blog', segments: [], dirs: [], posts: [], count: 0 };

  writeTree(tree);
  // Flat post list for the game homepage's blog room, newest first.
  fs.writeFileSync(path.join(OUT_DIR, 'posts.json'), JSON.stringify(flattenPosts(tree).sort((a, b) => (b.date || '').localeCompare(a.date || '')), null, 2) + '\n');
  console.log(`Built ${tree.count} post(s) -> site/blog/`);
}

build();
