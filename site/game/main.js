// Game homepage: boot, routing between rooms, the player, and every interaction.
import { initialMode } from './mode.js';

const mode = initialMode({
  saved: localStorage.getItem('mode'),
  touch: matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches,
  width: innerWidth,
  reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
});

if (mode === 'simple') {
  location.replace('/simple.html');
} else {
  // If any part of the game fails to load, show the simple page instead of a blank one.
  boot().catch(() => location.replace('/simple.html'));
}

async function boot() {
  const [{ default: kaplay }, pixels, sprites, world, rooms, { content }, panel, scenery] = await Promise.all([
    import('../vendor/kaplay.mjs'),
    import('./pixels.js'),
    import('./sprites.js'),
    import('./world.js'),
    import('./rooms.js'),
    import('./content.js'),
    import('./panel.js'),
    import('./scenery.js'),
  ]);
  const { stripFrames, parsePixelMap } = pixels;
  const { SPRITES, PALETTE } = sprites;
  const { THINGS, W, H, GROUND_Y, CEILING_Y, SPAWN, triggerFor, createGate, canMove } = world;
  const { parseRoute, hashFor, roomLayout } = rooms;
  const { openPanel, closePanel, isPanelOpen, wirePanel } = panel;
  const { addCave, addAtmosphere, archMap } = scenery;

  document.body.classList.add('ready');
  const canvas = document.getElementById('game');
  const fade = document.getElementById('fade');
  const hint = document.getElementById('hint');
  const title = document.getElementById('title');

  document.getElementById('mode-toggle').addEventListener('click', () => {
    localStorage.setItem('mode', 'simple');
    location.href = '/simple.html';
  });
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

  // ---------- shared state ----------
  const state = { panelOpen: false, transitioning: false };
  const linkGate = createGate(800, () => performance.now());
  const G = (window.__game = { ready: false, room: 'hub', player: { x: 0, y: 0 }, things: [] });
  let prevRoom = null;
  let posts = [];
  try {
    const r = await fetch('/blog/posts.json', { cache: 'no-cache' });
    if (r.ok) posts = await r.json();
  } catch { /* no posts file: the blog room shows its empty engraving */ }

  const col = (h) => k.Color.fromHex(h);
  const ABOUT_TITLES = ['what i do', "where i've been", 'what i like', 'reach out'];
  const HINTS = {
    tablet: '↑ about',
    lift: '↓ blog',
    gate: '↑ projects',
    bench: '↑ rest',
    door: '↑ back',
  };

  function setFade(on) {
    fade.classList.toggle('on', on);
    return new Promise((res) => setTimeout(res, on ? 460 : 10));
  }

  // Change the address; the hashchange handler does the room change.
  function goRoom(room) {
    if (parseRoute(location.hash) === room) return;
    location.hash = hashFor(room);
  }

  async function route() {
    const room = parseRoute(location.hash);
    if (room === G.room && G.ready) return;
    G.ready = false;
    state.transitioning = true;
    closePanel();
    await setFade(true);
    prevRoom = G.room;
    k.go('world', { room });
  }

  // ---------- the scene ----------
  k.scene('world', ({ room }) => {
    G.room = room;
    state.transitioning = false;
    state.panelOpen = false;
    title.textContent = room === 'hub' ? 'arda akman' : `arda akman · ${room}`;

    // Things in this room.
    let width = W;
    let things;
    if (room === 'hub') {
      things = THINGS.map((t) => ({ ...t }));
    } else {
      const items = room === 'about' ? content.bio : room === 'projects' ? content.projects : posts;
      const layout = roomLayout(room, items);
      width = layout.width;
      things = [{ id: 'door', kind: 'door', x: 6, y: GROUND_Y - 38, w: 30, h: 38 }, ...layout.things.map((t, i) => ({ ...t, index: i }))];
    }
    G.things = things;
    const lift = things.find((t) => t.kind === 'lift');

    addCave(k, { width, seed: room, gaps: lift ? [[lift.x, lift.x + lift.w]] : [] });
    addAtmosphere(k, { width, seed: room });

    // Solid floor, with the lift as its own platform, and side walls.
    const solid = (x, y, w, h) => k.add([k.rect(w, h), k.pos(x, y), k.area(), k.body({ isStatic: true }), k.opacity(0)]);
    let liftBody = null;
    if (lift) {
      solid(-20, GROUND_Y, lift.x + 20, 40);
      solid(lift.x + lift.w, GROUND_Y, width - lift.x - lift.w + 20, 40);
      liftBody = solid(lift.x, GROUND_Y, lift.w, 40);
    } else {
      solid(-20, GROUND_Y, width + 40, 40);
    }
    solid(-12, 0, 12, H);
    solid(width, 0, 12, H);
    solid(-20, CEILING_Y - 22, width + 40, 12);

    // ---------- things: drawing and per-thing objects ----------
    const objs = {};
    for (const t of things) {
      const cx = t.x + t.w / 2;
      if (t.kind === 'tablet' || t.kind === 'stone' || t.kind === 'stele') {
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
      } else if (t.kind === 'gate' || t.kind === 'door') {
        const g = { open: t.kind === 'door' ? 1 : 0 };
        objs[t.id] = g;
        k.add([k.sprite('arch'), k.pos(t.x, t.y), k.z(-7)]);
        k.add([k.z(-6), {
          draw() {
            // Faint light inside the opening, and bars that rise as the gate opens.
            k.drawRect({ pos: k.vec2(t.x + 6, t.y + 6), width: 18, height: t.h - 6, color: col('#fff3b0'), opacity: 0.06 + g.open * 0.18 });
            const barH = (t.h - 6) * (1 - g.open * 0.85);
            for (let bx = t.x + 7; bx < t.x + 24; bx += 4) {
              k.drawRect({ pos: k.vec2(bx, t.y + 6), width: 1, height: barH, color: col('#a8703f') });
              k.drawRect({ pos: k.vec2(bx - 1, t.y + 5 + barH), width: 3, height: 1, color: col('#6e4527') });
            }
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

    // Lanterns swinging on chains.
    const lanterns = room === 'hub' ? [70, 200, 256] : Array.from({ length: Math.ceil(width / 140) }, (_, i) => 70 + i * 140);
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

    // ---------- the player ----------
    let spawn = { x: SPAWN.x, y: SPAWN.y };
    if (room === 'hub' && prevRoom && prevRoom !== 'hub') {
      const from = { about: 'tablet', projects: 'gate', blog: 'lift' }[prevRoom];
      const t = things.find((x) => x.kind === from);
      if (t) spawn = { x: t.x + t.w / 2 + (from === 'lift' ? 0 : 14), y: GROUND_Y - 20 };
    } else if (room !== 'hub') {
      spawn = { x: 44, y: room === 'blog' ? CEILING_Y + 4 : GROUND_Y - 20 };
    }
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
    let lastDir = 0;
    let strikeT = 0;
    let strikeCooldown = 0;
    let sitting = false;
    let leaving = false;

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
      player.scale = k.vec2(1.3, 0.72);
      k.tween(player.scale, k.vec2(1, 1), 0.18, (v) => { player.scale = v; }, k.easings.easeOutBack);
      puff(player.pos.add(0, -1), 6);
    });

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
      if (t.kind === 'crystal') return `x  ${t.link}`;
      if (t.kind === 'stone') return `↑ ${ABOUT_TITLES[t.index] ?? 'read'}`;
      if (t.kind === 'shrine') return `↑ ${t.item.name}`;
      if (t.kind === 'stele') return `↑ ${t.item.title}`;
      if (t.kind === 'engraving') return 'nothing written here yet';
      return HINTS[t.kind];
    };

    function show(opts) {
      state.panelOpen = true;
      openPanel({ ...opts, onClose: () => { state.panelOpen = false; canvas.focus(); } });
    }

    function leaveRoom() {
      if (leaving || room === 'hub') return;
      leaving = true;
      goRoom('hub');
    }

    function interact(event) {
      if (!canMove(state) || leaving) return;
      if (sitting && event === 'up') return;
      const t = near();
      if (!t) return;
      const action = triggerFor(t.kind, event);
      if (!action) return;
      const o = objs[t.id];
      if (action === 'about' || action === 'read') {
        if (!player.isGrounded()) return;
        k.tween(0, 1, 0.3, (v) => { o.glow.level = v; });
        if (action === 'about') {
          state.transitioning = true;
          k.wait(0.35, () => goRoom('about'));
        } else {
          show({ title: ABOUT_TITLES[t.index] ?? '', html: `<p>${t.item}</p>` });
          k.wait(0.6, () => k.tween(1, 0, 0.6, (v) => { o.glow.level = v; }));
        }
      } else if (action === 'projects') {
        if (!player.isGrounded()) return;
        state.transitioning = true;
        k.shake(1);
        k.tween(0, 1, 0.5, (v) => { o.open = v; }, k.easings.easeInOutQuad).onEnd(() => {
          k.tween(1, 0, 0.25, (v) => { player.opacity = v; });
          k.wait(0.2, () => goRoom('projects'));
        });
      } else if (action === 'blog') {
        if (!player.isGrounded()) return;
        state.transitioning = true;
        player.pos.x = t.x + t.w / 2;
        k.tween(o.y, o.y + 34, 0.9, (v) => { o.y = v; liftBody.pos.y = v; player.pos.y = v; player.vel = k.vec2(0, 0); }, k.easings.easeInQuad);
        k.wait(0.5, () => goRoom('blog'));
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
        setFade(true).then(() => { location.href = t.item.url; });
      } else if (action === 'leave') {
        leaveRoom();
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
      // Hit box in front of the character, reaching a little upward.
      const top = player.pos.y - 16;
      const x0 = facing > 0 ? player.pos.x - 4 : player.pos.x - 18;
      const box = { x: x0, y: top - 14, w: 22, h: 28 };
      for (const t of things) {
        if (t.kind !== 'crystal') continue;
        const o = objs[t.id];
        if (o.sprite.hidden) continue;
        const hit = box.x < t.x + t.w && box.x + box.w > t.x && box.y < t.y + t.h && box.y + box.h > t.y;
        if (!hit) continue;
        if (!linkGate(t.link)) continue;
        breakCrystal(t, o);
        break;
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
      const movable = canMove(state) && !leaving;
      let dir = 0;
      if (movable) {
        if (k.isKeyDown('left') || k.isKeyDown('a')) dir -= 1;
        if (k.isKeyDown('right') || k.isKeyDown('d')) dir += 1;
      }
      if (sitting && dir !== 0) { sitting = false; player.gravityScale = 1; }
      if (!sitting) player.move(dir * SPEED, 0);
      if (dir !== 0) {
        if (dir !== facing && player.isGrounded()) puff(player.pos.add(-dir * 3, -1), 3, { spread: 10, up: 6 });
        facing = dir;
      }
      lastDir = dir;
      player.flipX = facing < 0;

      if (room !== 'hub' && player.pos.x <= 3 && dir < 0) leaveRoom();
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
        const top = t.kind === 'crystal' ? t.y + t.h + 26 : t.kind === 'engraving' ? t.y - 12 : t.kind === 'lift' ? GROUND_Y - 24 : t.y - 4;
        hint.style.left = `${rect.left - stage.left + (t.x + t.w / 2 - (camX - W / 2)) * scale}px`;
        hint.style.top = `${rect.top - stage.top + top * scale}px`;
        hint.textContent = hintFor(t);
        hint.classList.add('on');
      } else {
        hint.classList.remove('on');
      }

      G.player.x = player.pos.x;
      G.player.y = player.pos.y;
    });

    G.ready = true;
    setFade(false);
    canvas.focus();
  });

  // ---------- global keys and focus ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isPanelOpen()) closePanel();
      else if (G.room !== 'hub' && !state.transitioning) goRoom('hub');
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
    G.room = null;
    k.go('world', { room: parseRoute(location.hash) });
  });
}
