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
 *   blurb: One teaser line (optional; the blog room's characters say it)
 *   ---
 *   Markdown body...
 *
 * The output slug is the markdown filename without the .md extension.
 * Write posts locally, run `npm run build`, commit, and push.
 *
 * It also fills the marked parts of site/index.html: the bio, projects, interests and links from
 * site/game/content.js (the garden reads the same file), and the list of posts.
 */

const fs = require('fs');
const path = require('path');
const { content } = require('./site/game/content.js');
const { SPRITES, PALETTE } = require('./site/game/sprites.js');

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

// A sprite's first frame as inline SVG, so the page shows the same art as the garden.
function spriteSvg(name) {
  const rows = SPRITES[name].frames[0];
  const rects = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let n = 1;
      while (row[x + n] === row[x]) n++;
      if (PALETTE[row[x]]) rects.push(`<path fill="${PALETTE[row[x]]}" d="M${x} ${y}h${n}v1h-${n}z"/>`);
      x += n;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${rows[0].length} ${rows.length}" aria-hidden="true">${rects.join('')}</svg>`;
}
const ICON = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(spriteSvg('player'))}" />`;

const HEAD = `  ${ICON}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,600;1,6..72,400&family=Jersey+15&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/theme.css" />`;

const BACK_SCRIPT = `  <script>
    // Back to the garden's blog room, beside the one who holds this post: the link or esc.
    const backToGarden = () => {
      try { sessionStorage.setItem('return-post', location.pathname); } catch (e) { /* storage blocked */ }
      location.href = '/#/blog';
    };
    document.querySelector('.garden-back').addEventListener('click', (e) => { e.preventDefault(); backToGarden(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') backToGarden(); });
  </script>`;

const away = 'target="_blank" rel="noopener"';

// The name and the links at the top of every page.
function topBar(current) {
  const here = (id) => (id === current ? ' aria-current="page"' : '');
  return `<a class="name" href="/">arda akman</a>
      <nav aria-label="Site">
        <a href="/"${here('home')}>home</a>
        <a href="/#bio">about</a>
        <a href="/#work">projects</a>
        <a href="/blog/"${here('blog')}>blog</a>
        <a href="/#interests">interests</a>
        ${content.links.map((l) => `<a href="${l.url}" ${away}>${l.label}</a>`).join('\n        ')}
      </nav>`;
}

function siteHeader() {
  return `    <header class="top">
      ${topBar('blog')}
    </header>`;
}

// ---------- the home page ----------

// Which animal minds which link: the same ones as in the garden's socials room.
const MINDER = { github: 'snail', linkedin: 'hedgehog', twitter: 'owl' };

function homeParts(posts) {
  const [what, been, , reach] = content.bio;
  const part = (id, title, body) => `<section class="part" id="${id}">
        <h2>${title}</h2>
        <div>${body}</div>
      </section>`;
  const inner = (url) => (url.startsWith('/') ? '' : ` ${away}`);
  const projects = content.projects.map((p) => `<li>
          <h3><a href="${p.url}" ${away}>${p.name}</a></h3>
          <p>${p.blurb} <a href="${p.source}" ${away}>source</a></p>
        </li>`).join('');
  const writing = posts.map((p) => `<li>
          <div class="row"><h3><a href="${escapeAttr(p.url)}">${escapeHtml(p.title)}</a></h3>${p.date ? `<time datetime="${escapeAttr(p.date)}">${escapeHtml(formatDate(p.date))}</time>` : ''}</div>
          ${p.blurb ? `<p>${escapeHtml(p.blurb)}</p>` : ''}
        </li>`).join('');
  const interests = content.interests.map((i) => `<li class="with-icon">
          <div class="niche">${spriteSvg(`find-${i.icon}`)}</div>
          <div><h3>${i.name}</h3><p>${i.text}${i.url ? ` <a href="${i.url}"${inner(i.url)}>${i.label}</a>` : ''}</p></div>
        </li>`).join('');
  const links = content.links.map((l) => `<a href="${l.url}" ${away}>${spriteSvg(`creature-${MINDER[l.id]}`)}${l.label}</a>`).join('');
  return {
    icon: ICON,
    nav: topBar('home'),
    hello: `<h1>hi, i'm arda.</h1>
        <p>${what}</p>`,
    parts: [
      part('bio', 'about', `<p>${been}</p>`),
      part('work', 'projects', `<ul>${projects}</ul>`),
      ...(posts.length ? [part('writing', 'blog', `<ul>${writing}</ul>`)] : []),
      part('interests', 'interests', `<ul>${interests}</ul>`),
      part('hello', 'say hello', `<p>${reach}</p><div class="links walk">${links}</div>`),
    ].join('\n      '),
  };
}

function fillHome(html, posts) {
  for (const [name, text] of Object.entries(homeParts(posts))) {
    const mark = new RegExp(`(<!-- build:${name} -->)[\\s\\S]*?(<!-- /build:${name} -->)`);
    if (!mark.test(html)) throw new Error(`site/index.html has no build:${name} mark`);
    html = html.replace(mark, (_, a, b) => a + text + b);
  }
  return html;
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
${HEAD}
</head>
<body class="blog">
  <div class="wrap">
${siteHeader()}
    <main>
      <p><a class="garden-back" href="/#/blog">esc: back to the garden</a></p>
      <article>
        ${crumbs(post.segments, post.slug)}
        <h1>${escapeHtml(post.title)}</h1>
        ${post.dateLabel ? `<p class="post-date">${escapeHtml(post.dateLabel)}</p>` : ''}
        ${post.html}
      </article>
    </main>
  </div>
${BACK_SCRIPT}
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
      )}"><span class="fs-name">..</span></a></li>`
    );
  }
  for (const dir of node.dirs) {
    const label = dir.count === 1 ? '1 post' : `${dir.count} posts`;
    rows.push(
      `<li class="fs-item fs-dir"><a href="${escapeAttr(dirUrl(dir.segments))}"><span class="fs-name">${escapeHtml(dir.name)}/</span></a><span class="fs-meta">${label}</span></li>`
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
${HEAD}
</head>
<body class="blog">
  <div class="wrap">
${siteHeader()}
    <main>
      <p><a class="garden-back" href="/#/blog">esc: back to the garden</a></p>
      ${isRoot ? '' : crumbs(node.segments.slice(0, -1), node.name)}
      <h1>${escapeHtml(title)}</h1>
      ${isRoot ? '<p class="lede">Notes on backend systems, infra, and whatever I find interesting.</p>' : ''}
      ${body}
    </main>
  </div>
${BACK_SCRIPT}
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
        blurb: meta.blurb || '',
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
    ...(p.blurb ? { blurb: p.blurb } : {}), // a teaser line, for the blog room's characters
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
  const posts = flattenPosts(tree).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  fs.writeFileSync(path.join(OUT_DIR, 'posts.json'), JSON.stringify(posts, null, 2) + '\n');
  const home = path.join(ROOT, 'site', 'index.html');
  fs.writeFileSync(home, fillHome(fs.readFileSync(home, 'utf8'), posts));
  console.log(`Built ${tree.count} post(s) -> site/blog/`);
}

build();
