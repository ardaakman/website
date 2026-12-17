// Game homepage: boot, routing between rooms, the player, and every interaction.
import { initialMode } from './mode.js';

// Loading screen: the bar moves one step per part loaded (9 modules, the blog list, the sprites).
const LOAD_STEPS = 11;
const LOAD_MIN_MS = 700; // long enough to read, so it never just flickers
const LOAD_GIVE_UP_MS = 15000;
const POSTS_TIMEOUT_MS = 4000;
let gameShown = false; // set once the first room is ready
const loadStart = performance.now();
let loaded = 0;
function loadStep(value) {
  loaded += 1;
  const fill = document.getElementById('loading-fill');
  if (fill) fill.style.width = `${Math.min(100, Math.round((loaded / LOAD_STEPS) * 10) * 10)}%`;
  return value;
}
// Starts the fade-out once; resolves when the fade starts, so play can wait until the game shows.
let loadingGone = null;
function hideLoading() {
  gameShown = true;
  const el = document.getElementById('loading');
  if (!el) return Promise.resolve();
  loadingGone ??= new Promise((res) => {
    const left = Math.max(0, LOAD_MIN_MS - (performance.now() - loadStart));
    setTimeout(() => {
      el.classList.add('done');
      setTimeout(() => { el.hidden = true; }, 500);
      res();
    }, left);
  });
  return loadingGone;
}

const mode = initialMode({
  saved: localStorage.getItem('mode'),
  touch: matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches,
  width: innerWidth,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
});

if (mode === 'simple') {
  location.replace(`/simple.html${location.hash}`);
} else {
  // Show the page (with the loading screen on top) right away.
  document.body.classList.add('ready');
  // The simple mode button works even while the game is still loading.
  // Replace, not push: the two modes are one page, so Back leaves the site instead of bouncing.
  document.getElementById('mode-toggle').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.setItem('mode', 'simple');
    location.replace(`/simple.html${location.hash}`);
  });
  // If any part of the game fails to load, or loading takes too long, show the simple page
  // instead of a blank page or an endless loading screen.
  const toSimple = () => { if (!gameShown) location.replace('/simple.html'); };
  setTimeout(toSimple, LOAD_GIVE_UP_MS);
  addEventListener('error', toSimple);
  addEventListener('unhandledrejection', toSimple);
  boot().catch(toSimple);
}

async function boot() {
  const [{ default: kaplay }, pixels, sprites, world, rooms, { content }, panel, scenery, critterLib] = await Promise.all([
    import('../vendor/kaplay.mjs'),
    import('./pixels.js'),
    import('./sprites.js'),
    import('./world.js'),
    import('./rooms.js'),
    import('./content.js'),
    import('./panel.js'),
    import('./scenery.js'),
    import('./critters.js'),
  ].map((p) => p.then(loadStep)));
  const { stripFrames, parsePixelMap } = pixels;
  const { SPRITES, PALETTE } = sprites;
  const { THINGS, W, H, GROUND_Y, CEILING_Y, SPAWN, triggerFor, createGate, canMove, overlaps, strikeBox } = world;
  const EDGE = 6; // how far the side walls stand inside the room
  const { makeCritter, stepCritter, hitCritter, CRITTER } = critterLib;
  const { parseRoute, hashFor, roomLayout, groundSegments, SOCIALS_EDGE } = rooms;
  const { openPanel, closePanel, isPanelOpen, wirePanel } = panel;
  const { addCave, addAtmosphere, archMap, doorMap, DOOR_OPENING } = scenery;

  const canvas = document.getElementById('game');
  const fade = document.getElementById('fade');
  const hint = document.getElementById('hint');
  const title = document.getElementById('title');

  wirePanel();

  // ---------- canvas size: largest whole-number scale that fits ----------
  let scale = 1;
  function fit() {
    scale = Math.max(1, Math.floor(Math.min(innerWidth / W, innerHeight / H)));
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
  }

  const k = kaplay({
    canvas, width: W, height: H, scale: 1, pixelDensity: 1, crisp: true,
    background: [15, 47, 46], global: false, debug: false, focus: true, maxFPS: 60,
  });
  fit();
  addEventListener('resize', fit);

  // ---------- sprites from pixel maps ----------
  function toCanvas({ w, h, data }) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
    return c;
  }
  for (const [name, s] of Object.entries(SPRITES)) {
    k.loadSprite(name, toCanvas(stripFrames(s.frames, PALETTE)), { sliceX: s.frames.length, anims: s.anims || {} });
  }
  const arch = archMap();
  k.loadSprite('arch', toCanvas(parsePixelMap(arch, PALETTE)));
  k.loadSprite('stumpdoor', toCanvas(parsePixelMap(doorMap(), PALETTE)));

  // ---------- shared state ----------
  const state = { panelOpen: false, transitioning: false };
  const linkGate = createGate(800, () => performance.now());
  const G = (window.__game = { ready: false, moving: true, room: 'hub', player: { x: 0, y: 0 }, things: [], critters: [] });
  let prevRoom = null;
  let posts = [];
  try {
    const r = await fetch('/blog/posts.json', { cache: 'no-cache', signal: AbortSignal.timeout(POSTS_TIMEOUT_MS) });
    const list = r.ok ? await r.json() : [];
    if (Array.isArray(list)) posts = list.filter((p) => p && typeof p.title === 'string' && typeof p.url === 'string');
  } catch { /* no posts file: the blog room shows its empty engraving */ }
  loadStep();

  const col = (h) => k.Color.fromHex(h);
  const ABOUT_TITLES = ['what i do', "where i've been", 'what i like', 'reach out'];

  function setFade(on) {
    fade.classList.toggle('on', on);
    return new Promise((res) => setTimeout(res, on ? 460 : 10));
  }

  // Change the address; the hashchange handler does the room change.
  function goRoom(room) {
    if (parseRoute(location.hash) === room) return;
    location.hash = hashFor(room);
  }

  // Each scene gets a token; a route change bumps it at once, so callbacks still running in the
  // old scene (a passage animation, a fade to a post) see they are stale and do nothing.
  let sceneToken = 0;

  // An address that names no room shows the hub, so say so in the address bar too.
  function tidyHash() {
    const room = parseRoute(location.hash);
    if (location.hash !== hashFor(room) && !(room === 'hub' && location.hash === '')) {
      history.replaceState(null, '', hashFor(room));
    }
    return room;
  }

  async function route() {
    const room = tidyHash();
    if (room === G.room && G.ready) return;
    sceneToken += 1;
    G.ready = false;
    state.transitioning = true;
    closePanel();
    await setFade(true);
    prevRoom = G.room;
    k.go('world', { room });
  }

  // ---------- the scene ----------
  k.scene('world', ({ room }) => {
    const token = ++sceneToken;
    const live = () => token === sceneToken;
    G.room = room;
    G.moving = true;
    state.transitioning = true;
    state.panelOpen = false;
    title.textContent = room === 'hub' ? 'arda akman' : `arda akman · ${room}`;

    // Things in this room. In a room, the first thing is the way back to the hub.
    let width = W;
    let things;
    if (room === 'hub') {
      things = THINGS.map((t) => ({ ...t }));
    } else {
      const items = room === 'about' ? content.bio : room === 'projects' ? content.projects : room === 'socials' ? content.links : posts;
      const layout = roomLayout(room, items);
      width = layout.width;
      let n = 0;
      things = layout.things.map((t) => ('item' in t ? { ...t, index: n++ } : { ...t }));
    }
    G.things = things;
    const lift = things.find((t) => t.kind === 'lift');

    // In the socials room the walkway ends at SOCIALS_EDGE; left of it is open air where the moth waits.
    const gaps = lift ? [[lift.x, lift.x + lift.w]] : room === 'socials' ? [[-20, SOCIALS_EDGE]] : [];
    addCave(k, { width, seed: room, gaps, treetop: room === 'socials' });
    addAtmosphere(k, { width, seed: room });

    // Solid floor and side walls.
    const solid = (x, y, w, h) => k.add([k.rect(w, h), k.pos(x, y), k.area(), k.body({ isStatic: true }), k.opacity(0)]);
    // One unbroken floor. The lift shaft is only drawn: whoever rides the lift is a stand-in with
    // no physics, so the floor needs no hole, and a single piece has no seams to snag on.
    if (room !== 'socials') {
      solid(-20, GROUND_Y, width + 40, 40);
    } else {
      solid(SOCIALS_EDGE, GROUND_Y, width - SOCIALS_EDGE + 20, 40);
      solid(SOCIALS_EDGE - 4, 0, 4, H); // railing at the walkway edge
      k.add([k.z(-3), {
        draw() {
          k.drawRect({ pos: k.vec2(SOCIALS_EDGE - 2, GROUND_Y - 12), width: 2, height: 18, color: col('#6e4527') });
          k.drawRect({ pos: k.vec2(SOCIALS_EDGE - 2, GROUND_Y - 12), width: 1, height: 18, color: col('#a8703f') });
          k.drawRect({ pos: k.vec2(SOCIALS_EDGE - 3, GROUND_Y - 13), width: 4, height: 2, color: col('#d39a5c') });
        },
      }]);
    }
    G.width = width;
    // Walls stand a few pixels inside the room, so the whole character stays on screen.
    solid(-12 + EDGE, 0, 12, H);
    solid(width - EDGE, 0, 12, H);
    solid(-20, CEILING_Y - 22, width + 40, 12);

    // ---------- things: drawing and per-thing objects ----------
    const objs = {};
    for (const t of things) {
      const cx = t.x + t.w / 2;
      if (t.kind === 'stone' || t.kind === 'stele') {
        const glow = { level: 0 };
        objs[t.id] = { glow };
        k.add([k.z(-8), {
          draw() {
            const pulse = 0.5 + 0.5 * Math.sin(k.time() * 2 + t.x);
            k.drawCircle({ pos: k.vec2(cx, t.y + 9), radius: 16 + glow.level * 6, color: col('#ffe9a8'), opacity: 0.05 + 0.04 * pulse + glow.level * 0.12 });
          },
        }]);
        const s = k.add([k.sprite('tablet', { frame: 0 }), k.pos(cx, GROUND_Y), k.anchor('bot'), k.z(-6)]);
        k.loop(0.9, () => { s.frame = s.frame ? 0 : 1; });
      } else if (t.kind === 'crystal') {
        const glyph = `glyph-${t.link}`;
        const c = k.add([k.sprite('crystal'), k.pos(cx, CEILING_Y - 10), k.anchor('top'), k.rotate(0), k.scale(1), k.z(-4)]);
        const chainLen = t.y - (CEILING_Y - 10);
        c.pos.y = t.y;
        k.add([k.z(-5), {
          draw() {
            if (c.hidden) return;
            k.drawLine({ p1: k.vec2(cx, CEILING_Y - 9), p2: k.vec2(cx + Math.sin(c.angle * Math.PI / 180) * -chainLen, t.y), width: 1, color: col('#3f9a4c') });
            k.drawCircle({ pos: k.vec2(cx, t.y + 9), radius: 9 + Math.sin(k.time() * 3 + t.x) * 1.5, color: col('#ff9fcf'), opacity: 0.16 });
          },
        }]);
        c.onUpdate(() => { c.angle = Math.sin(k.time() * 1.3 + t.x) * 4; });
        objs[t.id] = { sprite: c, glyph };
      } else if (t.kind === 'lift') {
        const l = { y: t.y };
        objs[t.id] = l;
        k.add([k.z(-3), {
          draw() {
            for (const dx of [3, t.w - 4]) {
              for (let y = CEILING_Y - 8; y < l.y; y += 3) k.drawRect({ pos: k.vec2(t.x + dx, y), width: 1, height: 2, color: col('#a8703f') });
            }
            k.drawRect({ pos: k.vec2(t.x, l.y), width: t.w, height: 4, color: col('#a8703f') });
            k.drawRect({ pos: k.vec2(t.x, l.y), width: t.w, height: 1, color: col('#d39a5c') });
            k.drawRect({ pos: k.vec2(t.x + t.w / 2 - 2, l.y + 1), width: 4, height: 2, color: col('#ffe066'), opacity: 0.6 + 0.4 * Math.sin(k.time() * 4) });
          },
        }]);
      } else if (t.kind === 'gate') {
        const g = { open: 0 };
        objs[t.id] = g;
        k.add([k.sprite('arch'), k.pos(t.x, t.y), k.z(-7)]);
        k.add([k.z(-6), {
          draw() {
            // Warm light inside the opening, and bars that rise as the gate opens.
            k.drawRect({ pos: k.vec2(t.x + 6, t.y + 6), width: 18, height: t.h - 6, color: col('#fff3b0'), opacity: 0.06 + g.open * 0.18 });
            const barH = (t.h - 6) * (1 - g.open * 0.85);
            for (let bx = t.x + 7; bx < t.x + 24; bx += 4) {
              k.drawRect({ pos: k.vec2(bx, t.y + 6), width: 1, height: barH, color: col('#a8703f') });
              k.drawRect({ pos: k.vec2(bx - 1, t.y + 5 + barH), width: 3, height: 1, color: col('#6e4527') });
            }
          },
        }]);
      } else if (t.kind === 'door') {
        const g = { open: 0 };
        objs[t.id] = g;
        k.add([k.sprite('stumpdoor'), k.pos(t.x, t.y), k.z(-7)]);
        k.add([k.z(-6), {
          draw() {
            const o = DOOR_OPENING;
            k.drawRect({ pos: k.vec2(t.x + o.x, t.y + o.top), width: o.w, height: t.h - o.top, color: col('#fff3b0'), opacity: g.open * 0.16 });
            // The leaf swings on its left hinge: its columns squeeze toward the hinge as it opens.
            const cols = Math.max(1, Math.round(o.w * (1 - g.open * 0.8)));
            for (let i = 0; i < cols; i++) {
              const lx = o.x + Math.floor((i * o.w) / cols);
              const dx = lx + 0.5 - 15;
              const top = Math.ceil(o.cy - Math.sqrt(Math.max(0, o.r * o.r - dx * dx)));
              const c = i === 0 || i === cols - 1 ? '#6e4527' : i % 4 === 0 ? '#b07a48' : i % 4 === 2 ? '#e6b070' : '#d39a5c';
              k.drawRect({ pos: k.vec2(t.x + o.x + i, t.y + top), width: 1, height: t.h - top, color: col(c) });
            }
            k.drawRect({ pos: k.vec2(t.x + o.x + cols - 3, t.y + 26), width: 2, height: 2, color: col('#e0b060') });
          },
        }]);
      } else if (t.kind === 'moth') {
        // A big friendly moth hovering in place. While it carries someone, `busy` stops the hover.
        const home = t.to === 'hub' ? k.vec2(30, GROUND_Y - 26) : k.vec2(t.x + t.w / 2, GROUND_Y - 26);
        const m = { pos: home.clone(), home, busy: false, back: null };
        objs[t.id] = m;
        G.moth = m;
        k.add([k.z(9), {
          draw() {
            const tt = k.time();
            if (!m.busy) m.pos = m.home.add(Math.sin(tt * 0.9) * 3, Math.sin(tt * 2.1) * 2);
            const frame = Math.floor(tt * (m.busy ? 14 : 6)) % 4;
            const at = k.vec2(Math.round(m.pos.x), Math.round(m.pos.y));
            k.drawCircle({ pos: at, radius: 14, color: col('#efe4ff'), opacity: 0.1 + 0.04 * Math.sin(tt * 3) });
            k.drawSprite({ sprite: 'moth', frame, pos: at, anchor: 'center' });
          },
        }]);
      } else if (t.kind === 'bench') {
        k.add([k.sprite('bench'), k.pos(t.x, t.y), k.z(-6)]);
        objs[t.id] = {};
      } else if (t.kind === 'shrine') {
        k.add([k.z(-6), {
          draw() {
            const bob = Math.sin(k.time() * 1.8 + t.x) * 2;
            k.drawRect({ pos: k.vec2(cx - 9, GROUND_Y - 12), width: 18, height: 12, color: col('#647a66') });
            k.drawRect({ pos: k.vec2(cx - 11, GROUND_Y - 14), width: 22, height: 3, color: col('#7fd16a') });
            k.drawRect({ pos: k.vec2(cx - 9, GROUND_Y - 12), width: 1, height: 12, color: col('#8fa38a') });
            k.drawCircle({ pos: k.vec2(cx, GROUND_Y - 26 + bob), radius: 12, color: col('#ffe9a8'), opacity: 0.14 });
            k.drawCircle({ pos: k.vec2(cx, GROUND_Y - 26 + bob), radius: 4, color: col('#ffcf6b') });
            k.drawCircle({ pos: k.vec2(cx - 1, GROUND_Y - 27 + bob), radius: 2, color: col('#fff6d6') });
          },
        }]);
        objs[t.id] = {};
      } else if (t.kind === 'engraving') {
        // A wooden notice board on two posts, with nothing pinned to it yet.
        k.add([k.z(-6), {
          draw() {
            const top = t.y - 4;
            const bh = 26;
            for (const px of [t.x + 6, t.x + t.w - 9]) {
              k.drawRect({ pos: k.vec2(px, top + bh), width: 3, height: GROUND_Y - top - bh, color: col('#6e4527') });
              k.drawRect({ pos: k.vec2(px, top + bh), width: 1, height: GROUND_Y - top - bh, color: col('#a8703f') });
            }
            k.drawRect({ pos: k.vec2(t.x, top), width: t.w, height: bh, color: col('#6e4527') });
            k.drawRect({ pos: k.vec2(t.x + 1, top + 1), width: t.w - 2, height: bh - 2, color: col('#a8703f') });
            k.drawRect({ pos: k.vec2(t.x + 4, top + 4), width: t.w - 8, height: bh - 8, color: col('#f6e6b8') });
            for (let i = 0; i < 3; i++) {
              k.drawRect({ pos: k.vec2(t.x + 8, top + 8 + i * 4), width: t.w - 16 - (i % 2) * 12, height: 1, color: col('#d8c597') });
            }
            k.drawRect({ pos: k.vec2(t.x - 2, top - 2), width: t.w + 4, height: 2, color: col('#d39a5c') });
            for (let x = t.x - 2; x < t.x + t.w + 2; x += 4) {
              k.drawRect({ pos: k.vec2(x, top - 4 + (x % 3)), width: 3, height: 2, color: col(x % 8 ? '#3f9a4c' : '#7fd16a') });
            }
            k.drawRect({ pos: k.vec2(t.x + t.w - 8, top - 6), width: 3, height: 3, color: col('#ff8fb8') });
            k.drawRect({ pos: k.vec2(t.x + t.w - 7, top - 5), width: 1, height: 1, color: col('#ffe066') });
          },
        }]);
        objs[t.id] = {};
      }
    }

    // Lanterns swinging on ropes.
    const lanterns = room === 'hub' ? [84, 210, 290] : Array.from({ length: Math.ceil(width / 140) }, (_, i) => 70 + i * 140);
    for (const lx of lanterns) {
      const len = 22 + (lx % 17);
      const l = k.add([k.sprite('lantern'), k.pos(lx, CEILING_Y - 9), k.anchor('top'), k.rotate(0), k.z(-9)]);
      const phase = lx * 0.1;
      l.onUpdate(() => {
        l.angle = Math.sin(k.time() * 1.1 + phase) * 7;
        if (Math.random() < 0.06) l.frame = l.frame ? 0 : 1;
      });
      k.add([k.z(-9), {
        draw() {
          const a = (l.angle * Math.PI) / 180;
          const end = k.vec2(lx - Math.sin(a) * len, CEILING_Y - 9 + Math.cos(a) * len);
          k.drawLine({ p1: k.vec2(lx, CEILING_Y - 9), p2: end, width: 1, color: col('#6e4527') });
          l.pos = end;
          const fl = 1 + Math.sin(k.time() * 13 + phase) * 0.08 + (l.frame ? -0.1 : 0);
          k.drawCircle({ pos: end.add(0, 5), radius: 14 * fl, color: col('#f2c46b'), opacity: 0.07 });
          k.drawCircle({ pos: end.add(0, 5), radius: 6 * fl, color: col('#f2c46b'), opacity: 0.1 });
        },
      }]);
    }

    // ---------- garden bugs ----------
    const critters = [];
    groundSegments(room, width).forEach(([a, b], si) => {
      const n = Math.max(1, Math.round((b - a) / 160));
      for (let i = 0; i < n; i++) {
        critters.push(makeCritter({ id: `bug-${si}-${i}`, x: a + Math.random() * (b - a), minX: a, maxX: b }));
      }
    });
    G.critters = critters;
    k.add([k.z(8), {
      update() {
        for (const c of critters) {
          const wasDead = c.dead;
          stepCritter(c, k.dt());
          if (wasDead && !c.dead) puff(k.vec2(c.x, GROUND_Y - 3), 6, { c: '#7fd16a', up: 10 });
        }
      },
      draw() {
        for (const c of critters) {
          if (c.dead) continue;
          const flinching = c.flinchFor > 0;
          const frame = flinching && Math.floor(k.time() * 24) % 2 === 0 ? 2 : Math.floor(k.time() * 6 + c.x * 0.1) % 2;
          const hop = flinching ? -Math.sin((c.flinchFor / CRITTER.flinch) * Math.PI) * 3 : 0;
          k.drawSprite({ sprite: 'bug', frame, pos: k.vec2(Math.round(c.x), GROUND_Y + Math.round(hop)), anchor: 'bot', flipX: c.dir < 0 });
        }
      },
    }]);

    // ---------- the player ----------
    // In a room you arrive through its way out; in the hub, through the entrance of the room you left.
    const entry = room === 'hub' ? things.find((t) => t.to === prevRoom) : things.find((t) => t.to === 'hub');
    const spawn = entry ? { x: entry.x + entry.w / 2 + 16, y: GROUND_Y } : { x: SPAWN.x, y: GROUND_Y };
    const player = k.add([
      k.sprite('player', { anim: 'idle' }),
      k.pos(spawn.x, spawn.y),
      k.anchor('bot'),
      k.area({ scale: k.vec2(0.66, 0.88) }),
      k.body({ jumpForce: 230 }),
      k.scale(1),
      k.opacity(1),
      k.z(10),
    ]);
    k.setGravity(640);
    const SPEED = 82;
    let facing = 1;
    let strikeT = 0;
    let strikeCooldown = 0;
    let sitting = false;

    const color = (h) => k.color(col(h));
    function puff(pos, n, { spread = 30, up = 12, life = 0.45, c = '#9bc48a' } = {}) {
      for (let i = 0; i < n; i++) {
        const vel = k.vec2((Math.random() - 0.5) * spread * 2, -Math.random() * up);
        k.add([k.rect(1, 1), k.pos(pos), color(c), k.opacity(0.9), k.lifespan(life, { fade: life * 0.6 }), k.z(11), {
          update() { this.pos = this.pos.add(vel.scale(k.dt())); vel.y += 20 * k.dt(); },
        }]);
      }
    }
    function shards(pos) {
      for (let i = 0; i < 14; i++) {
        const vel = k.vec2((Math.random() - 0.5) * 140, -40 - Math.random() * 90);
        const size = Math.random() < 0.3 ? 2 : 1;
        k.add([k.rect(size, size), k.pos(pos), color(['#ff9fcf', '#c0508f', '#ffd6ea'][i % 3]), k.opacity(1),
          k.lifespan(0.9, { fade: 0.4 }), k.z(12), {
            update() { this.pos = this.pos.add(vel.scale(k.dt())); vel.y += 300 * k.dt(); },
          }]);
      }
    }
    function ring(pos, c = '#fff3c4') {
      const r = { v: 2, o: 0.8 };
      const o = k.add([k.z(9), { draw() { k.drawCircle({ pos, radius: r.v, fill: false, outline: { width: 1, color: col(c) }, opacity: r.o }); } }]);
      k.tween(0, 1, 0.8, (p) => { r.v = 2 + p * 26; r.o = 0.8 * (1 - p); }, k.easings.easeOutQuad).onEnd(() => o.destroy());
    }

    player.onGround(() => {
      if (player.hidden) return;
      player.scale = k.vec2(1.3, 0.72);
      k.tween(player.scale, k.vec2(1, 1), 0.18, (v) => { player.scale = v; }, k.easings.easeOutBack);
      puff(player.pos.add(0, -1), 6);
    });

    // ---------- passages: the same animation going in and coming out ----------
    // While moving through a passage, the real player is hidden and paused, and a stand-in
    // with no physics is animated. At the end the player takes the stand-in's place.
    const tween = (from, to, secs, fn, ease = k.easings.easeInOutQuad) => new Promise((res) => k.tween(from, to, secs, fn, ease).onEnd(res));
    const wait = (secs) => new Promise((res) => k.wait(secs, res));
    const HANG = 21; // from the moth's middle down to the feet of whoever hangs from it
    function standIn(x, y, anim, opacity = 1) {
      player.hidden = true;
      player.paused = true;
      return k.add([k.sprite('player', { anim, flipX: player.flipX }), k.pos(x, y), k.anchor('bot'), k.opacity(opacity), k.z(-6.5)]);
    }

    async function arrive(t) {
      const o = objs[t.id];
      const cx = t.x + t.w / 2;
      let p;
      if (t.kind === 'door' || t.kind === 'gate') {
        p = standIn(cx, GROUND_Y, 'idle', 0);
        await tween(0, 1, 0.3, (v) => { o.open = v; });
        p.play('walk');
        tween(0, 1, 0.2, (v) => { p.opacity = v; });
        await tween(cx, cx + 16, 0.35, (v) => { p.pos.x = v; }, k.easings.linear);
        p.play('idle');
        o.anim = k.tween(1, 0, 0.3, (v) => { o.open = v; }, k.easings.easeInOutQuad);
      } else if (t.kind === 'lift') {
        // Up from the shaft in the hub, down from the canopy in the blog room.
        const from = room === 'hub' ? GROUND_Y + 34 : CEILING_Y - 16;
        p = standIn(cx, from, 'idle');
        p.z = 10;
        await tween(from, GROUND_Y, 0.9, (v) => { o.y = v; p.pos.y = v; }, k.easings.easeOutQuad);
        k.shake(1);
      } else if (t.kind === 'moth') {
        // The moth brings you: down from the canopy in the hub, up from below in the socials room.
        const m = o;
        m.busy = true;
        const startX = room === 'hub' ? m.home.x : m.home.x - 8;
        m.pos = k.vec2(startX, room === 'hub' ? CEILING_Y - 30 : H + 30);
        p = standIn(startX, m.pos.y + HANG, 'hang');
        p.z = 8.5; // behind the moth, so its body covers the hands
        const ride = p.onUpdate(() => { p.pos = m.pos.add(0, HANG); });
        if (room !== 'hub') await tween(m.pos.clone(), k.vec2(startX, GROUND_Y - 44), 0.7, (v) => { m.pos = v; }, k.easings.easeOutQuad);
        const drop = k.vec2(room === 'hub' ? m.home.x + 18 : SOCIALS_EDGE + 12, GROUND_Y - HANG);
        await tween(m.pos.clone(), drop, room === 'hub' ? 1.1 : 0.5, (v) => { m.pos = v; }, k.easings.easeOutQuad);
        ride.cancel();
        p.pos = k.vec2(drop.x, GROUND_Y);
        p.play('idle');
        m.back = k.tween(m.pos.clone(), m.home, 0.6, (v) => { m.pos = v; }, k.easings.easeInOutQuad);
        m.back.onEnd(() => { m.busy = false; m.back = null; });
      }
      player.pos = k.vec2(p.pos.x, GROUND_Y);
      player.vel = k.vec2(0, 0);
      p.destroy();
      player.hidden = false;
      player.paused = false;
    }

    async function leave(t) {
      state.transitioning = true;
      G.moving = true;
      const o = objs[t.id];
      const cx = t.x + t.w / 2;
      const p = standIn(player.pos.x, player.pos.y, 'walk');
      if (t.kind === 'door' || t.kind === 'gate') {
        p.flipX = cx < p.pos.x;
        if (t.kind === 'gate') k.shake(1);
        o.anim?.cancel();
        tween(o.open, 1, 0.4, (v) => { o.open = v; });
        await tween(p.pos.x, cx, 0.3, (v) => { p.pos.x = v; }, k.easings.linear);
        p.play('idle');
        await tween(1, 0, 0.25, (v) => { p.opacity = v; });
      } else if (t.kind === 'lift') {
        p.z = 10;
        p.play('idle');
        p.pos.x = cx;
        const to = room === 'hub' ? GROUND_Y + 34 : CEILING_Y - 24;
        tween(GROUND_Y, to, 0.9, (v) => { o.y = v; p.pos.y = v; }, k.easings.easeInQuad);
        await wait(0.5);
      } else if (t.kind === 'moth') {
        const m = o;
        // It may still be flying home from dropping you off: stop that, it is needed now.
        m.back?.cancel();
        m.back = null;
        m.busy = true;
        p.z = 8.5;
        p.play('idle');
        await tween(m.pos.clone(), k.vec2(p.pos.x, p.pos.y - HANG), 0.4, (v) => { m.pos = v; }, k.easings.easeOutQuad);
        p.play('hang');
        p.onUpdate(() => { p.pos = m.pos.add(0, HANG); });
        if (room === 'hub') {
          // Up through the canopy.
          tween(m.pos.clone(), k.vec2(m.pos.x - 10, CEILING_Y - 40), 1.1, (v) => { m.pos = v; }, k.easings.easeInQuad);
          await wait(0.7);
        } else {
          // Out over the open air, then down out of sight.
          await tween(m.pos.clone(), k.vec2(m.home.x - 8, m.pos.y - 6), 0.35, (v) => { m.pos = v; });
          tween(m.pos.clone(), k.vec2(m.home.x - 8, H + 40), 0.8, (v) => { m.pos = v; }, k.easings.easeInQuad);
          await wait(0.5);
        }
      }
      if (live()) goRoom(t.to);
    }

    const near = () => {
      let best = null;
      let bestD = Infinity;
      for (const t of things) {
        if (t.kind === 'engraving' && Math.abs(player.pos.x - (t.x + t.w / 2)) < 30) return t;
        const pad = t.kind === 'crystal' ? 8 : 4;
        if (player.pos.x < t.x - pad || player.pos.x > t.x + t.w + pad) continue;
        if (t.kind === 'crystal' && objs[t.id].sprite.hidden) continue;
        const d = Math.abs(player.pos.x - (t.x + t.w / 2));
        if (d < bestD) { bestD = d; best = t; }
      }
      return best;
    };
    const hintFor = (t) => {
      if (t.to) return `${triggerFor(t, 'up') ? '↑' : '↓'} ${t.to === 'hub' ? 'back' : t.to}`;
      if (t.kind === 'crystal') return `x  ${t.link}`;
      if (t.kind === 'stone') return `↑ ${ABOUT_TITLES[t.index] ?? 'read'}`;
      if (t.kind === 'shrine') return `↑ ${t.item.name}`;
      if (t.kind === 'stele') return `↑ ${t.item.title}`;
      if (t.kind === 'engraving') return 'nothing written here yet';
      if (t.kind === 'bench') return sitting ? '← → get up' : '↑ rest';
      return '';
    };
    const hintTop = (t) => {
      if (t.kind === 'crystal') return t.y + t.h + 26;
      if (t.kind === 'engraving') return t.y - 12;
      if (t.kind === 'lift') return GROUND_Y - 24;
      if (t.kind === 'moth') return GROUND_Y - 42;
      if (t.kind === 'bench' && sitting) return t.y - 22; // above the sitting traveller's head
      return t.y - 4;
    };

    function show(opts) {
      state.panelOpen = true;
      openPanel({ ...opts, onClose: () => { state.panelOpen = false; canvas.focus(); } });
    }

    function interact(event) {
      if (!canMove(state)) return;
      if (sitting && event === 'up') return;
      const t = near();
      if (!t) return;
      const action = triggerFor(t, event);
      if (!action) return;
      const o = objs[t.id];
      if (action === 'travel') {
        if (!player.isGrounded()) return;
        leave(t);
      } else if (action === 'read') {
        if (!player.isGrounded()) return;
        k.tween(0, 1, 0.3, (v) => { o.glow.level = v; });
        show({ title: ABOUT_TITLES[t.index] ?? '', html: `<p>${t.item}</p>` });
        k.wait(0.6, () => k.tween(1, 0, 0.6, (v) => { o.glow.level = v; }));
      } else if (action === 'hello') {
        if (!player.isGrounded()) return;
        sitting = true;
        player.gravityScale = 0;
        player.vel = k.vec2(0, 0);
        player.pos = k.vec2(t.x + t.w / 2, t.y + 4);
        player.play('sit');
        ring(k.vec2(t.x + t.w / 2, GROUND_Y - 8));
        k.wait(0.25, () => ring(k.vec2(t.x + t.w / 2, GROUND_Y - 8), '#ff8fb8'));
        show({
          title: 'rest',
          html: `<p>${content.hello.text}</p><p class="links"><a href="${content.hello.url}" target="_blank" rel="noopener">${content.hello.label} ↗</a></p>`,
        });
      } else if (action === 'project') {
        const p = t.item;
        show({
          title: p.name,
          html: `<p>${p.blurb}</p><p class="links"><a href="${p.url}" target="_blank" rel="noopener">visit ↗</a><a href="${p.source}" target="_blank" rel="noopener">source ↗</a></p>`,
        });
      } else if (action === 'post') {
        state.transitioning = true;
        setFade(true).then(() => { if (live()) location.href = t.item.url; });
      }
    }

    function strike() {
      if (!canMove(state) || sitting || strikeCooldown > 0) return;
      strikeT = 0.18;
      strikeCooldown = 0.28;
      const s = k.add([
        k.sprite('slash', { anim: 'swing', flipX: facing < 0 }),
        k.pos(player.pos.add(facing * 3, -9)),
        k.anchor(facing > 0 ? 'left' : 'right'),
        k.opacity(0.95), k.lifespan(0.16, { fade: 0.06 }), k.z(12),
      ]);
      s.onUpdate(() => { s.pos = player.pos.add(facing * 3, -9); });
      // Hit box in front of the character, from a little above the head down to the ground.
      const box = strikeBox(player.pos, facing, player.isGrounded());
      for (const t of things) {
        if (t.kind !== 'crystal') continue;
        const o = objs[t.id];
        if (o.sprite.hidden) continue;
        if (!overlaps(box, t)) continue;
        if (!linkGate(t.link)) continue;
        breakCrystal(t, o);
        break;
      }
      for (const c of critters) {
        if (c.dead || !overlaps(box, { x: c.x - 4, y: GROUND_Y - 6, w: 8, h: 6 })) continue;
        if (!hitCritter(c, facing)) continue;
        const at = k.vec2(c.x, GROUND_Y - 3);
        puff(at, 4, { c: '#ffffff', spread: 20, up: 14 });
        k.debug.timeScale = 0.1;
        setTimeout(() => { k.debug.timeScale = 1; }, 40);
        if (c.dead) {
          // Pop: a burst of petals and a ring.
          puff(at, 10, { c: '#ff8fb8', spread: 40, up: 30, life: 0.7 });
          puff(at, 6, { c: '#4aa3c8', spread: 30, up: 20 });
          ring(at, '#ff8fb8');
          k.shake(1);
        }
      }
    }

    function breakCrystal(t, o) {
      const c = o.sprite;
      c.hidden = true;
      const center = k.vec2(t.x + t.w / 2, t.y + 9);
      shards(center);
      ring(center);
      k.shake(2);
      k.debug.timeScale = 0.05;
      setTimeout(() => { k.debug.timeScale = 1; }, 60);
      const g = k.add([k.sprite(o.glyph), k.pos(center), k.anchor('center'), k.opacity(1), k.z(13)]);
      k.tween(center.y, center.y - 18, 0.9, (v) => { g.pos.y = v; }, k.easings.easeOutQuad);
      k.wait(0.5, () => k.tween(1, 0, 0.4, (v) => { g.opacity = v; }).onEnd(() => g.destroy()));
      const link = content.links.find((l) => l.id === t.link);
      window.open(link.url, '_blank', 'noopener');
      k.wait(1.6, () => {
        c.hidden = false;
        c.scale = k.vec2(0, 0);
        k.tween(0, 1, 0.5, (v) => { c.scale = k.vec2(v, v); }, k.easings.easeOutBack);
      });
    }

    k.onKeyPress('space', () => {
      if (!canMove(state)) return;
      if (sitting) return;
      if (player.isGrounded()) {
        player.jump();
        puff(player.pos.add(0, -1), 4, { up: 4 });
      }
    });
    k.onKeyRelease('space', () => {
      if (player.vel.y < 0) player.vel.y *= 0.5;
    });
    k.onKeyPress('x', strike);
    k.onKeyPress('up', () => interact('up'));
    k.onKeyPress('down', () => interact('down'));

    k.onUpdate(() => {
      const dt = k.dt();
      strikeT = Math.max(0, strikeT - dt);
      strikeCooldown = Math.max(0, strikeCooldown - dt);
      const movable = canMove(state);
      let dir = 0;
      if (movable) {
        if (k.isKeyDown('left') || k.isKeyDown('a')) dir -= 1;
        if (k.isKeyDown('right') || k.isKeyDown('d')) dir += 1;
      }
      if (sitting && dir !== 0) { sitting = false; player.gravityScale = 1; }
      if (!sitting && !player.paused) player.move(dir * SPEED, 0);
      if (dir !== 0) {
        if (dir !== facing && player.isGrounded()) puff(player.pos.add(-dir * 3, -1), 3, { spread: 10, up: 6 });
        facing = dir;
      }
      player.flipX = facing < 0;

      if (player.pos.y > H + 40) { player.pos = k.vec2(spawn.x, GROUND_Y - 20); player.vel = k.vec2(0, 0); }

      const anim = sitting ? 'sit'
        : strikeT > 0 ? 'strike'
          : !player.isGrounded() ? (player.vel.y < 0 ? 'jump' : 'fall')
            : dir !== 0 ? 'walk' : 'idle';
      if (player.getCurAnim()?.name !== anim) player.play(anim);

      // Camera follows in wide rooms.
      const camX = width > W ? Math.min(Math.max(player.pos.x, W / 2), width - W / 2) : W / 2;
      k.setCamPos(Math.round(camX), H / 2);

      // Hint text above the nearest thing.
      const t = !state.transitioning && !state.panelOpen ? near() : null;
      if (t) {
        const rect = canvas.getBoundingClientRect();
        const stage = canvas.parentElement.getBoundingClientRect();
        // Over the thing itself; the moth hovers out over the open air, off its exit box.
        const hx = t.kind === 'moth' ? objs[t.id].home.x : t.x + t.w / 2;
        hint.style.left = `${rect.left - stage.left + (hx - (camX - W / 2)) * scale}px`;
        G.hint = { x: hx, text: hintFor(t) };
        hint.style.top = `${rect.top - stage.top + hintTop(t) * scale}px`;
        hint.textContent = hintFor(t);
        hint.classList.add('on');
      } else {
        hint.classList.remove('on');
        G.hint = null;
      }

      G.player.x = player.pos.x;
      G.player.y = player.pos.y;
    });

    G.ready = true;
    G.built = true;
    const shown = hideLoading();
    setFade(false);
    canvas.focus();
    const done = () => {
      if (!live()) return;
      state.transitioning = false;
      G.moving = false;
    };
    // Nothing moves, and the arrival waits, until the loading screen starts to fade.
    shown.then(() => {
      if (!live()) return;
      if (entry) arrive(entry).then(done);
      else done();
    });
  });

  // ---------- global keys and focus ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isPanelOpen()) closePanel();
      return;
    }
    // Keep game keys working after a click elsewhere.
    if (!isPanelOpen() && document.activeElement !== canvas && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'x'].includes(e.key)) {
      canvas.focus();
    }
  });
  document.getElementById('stage').addEventListener('mousedown', () => setTimeout(() => canvas.focus()));

  // Kaplay hears keys only on the canvas. When the page loses focus (for example a crystal
  // opened a new tab), the key-up goes elsewhere; release every game key so none stays held.
  const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'x', 'a', 'd'];
  const releaseKeys = () => {
    for (const key of GAME_KEYS) canvas.dispatchEvent(new KeyboardEvent('keyup', { key }));
  };
  addEventListener('blur', releaseKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseKeys(); });

  addEventListener('hashchange', route);
  // Coming back with the back button from a blog post: clear the fade and rebuild the room.
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    G.ready = false;
    state.transitioning = false;
    k.go('world', { room: parseRoute(location.hash) });
  });

  k.onLoad(() => {
    loadStep();
    G.room = null;
    k.go('world', { room: tidyHash() });
  });
}
