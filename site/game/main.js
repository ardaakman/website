// The garden on the home page: boot, routing between rooms, the player, and every interaction.
// The page around it is plain HTML with the same content, so nothing here is needed to read the site.
const GIVE_UP_MS = 15000;
const POSTS_TIMEOUT_MS = 4000;
const stage = document.getElementById('stage');
const loading = document.getElementById('loading');
import { enterRoom } from './here.js';

// A visit straight to a room starts dark and fades in.
if (document.documentElement.classList.contains('to-room')) document.getElementById('fade').classList.add('on');
let shown = false; // set once the first room is ready

// The still picture stays up until the first room is ready. If the game cannot run, it stays for good.
function showGame() {
  shown = true;
  stage.classList.remove('failed');
  stage.classList.add('live');
  loading.classList.add('done');
  loading.hidden = true;
}
const giveUp = () => {
  if (shown) return;
  stage.classList.add('failed');
  loading.hidden = true;
};
setTimeout(giveUp, GIVE_UP_MS);
addEventListener('error', giveUp);
addEventListener('unhandledrejection', giveUp);
boot().catch(giveUp);

async function boot() {
  const [{ default: kaplay }, pixels, sprites, world, rooms, { content }, panel, scenery, critterLib, movement, secrets, audioLib, villagers, { chatFor }, { Z, laneFor, laneZ }, { paintGlow }] = await Promise.all([
    import('../vendor/kaplay.mjs'),
    import('./pixels.js'),
    import('./sprites.js'),
    import('./world.js'),
    import('./rooms.js'),
    import('./content.js'),
    import('./panel.js'),
    import('./scenery.js'),
    import('./critters.js'),
    import('./movement.js'),
    import('./secrets.js'),
    import('./audio.js'),
    import('./villagers.js'),
    import('./chats.js'),
    import('./layers.js'),
    import('./paint.js'),
  ]);
  const { stripFrames, parsePixelMap } = pixels;
  const { SPRITES, PALETTE } = sprites;
  const { THINGS, W, H, GROUND_Y, CEILING_Y, SPAWN, triggerFor, clickFor, createGate, canMove, overlaps, strikeBox } = world;
  const EDGE = 6; // how far the side walls stand inside the room
  const { makeCritter, stepCritter, hitCritter, CRITTER, critterSprite } = critterLib;
  const { makeVillager, stepVillager, CREATURE_SPEED } = villagers;
  const { parseRoute, hashFor, roomLayout, groundSegments, returnSpot, SOCIALS_EDGE, POND, ISLAND, HUB_WIDTH } = rooms;
  const { MOVE, runSpeed, gravityScale, createJump, tickJump, pressJump, takeJump, followCamera, jumpSpeed } = movement;
  const { addWater, addFish, splashRing, addJetty, drawBoat, addShore, drawPit, drawPitFront, addBurrow, drawBush, drawBubble, WATER_LINE } = secrets;
  const { openPanel, closePanel, isPanelOpen, wirePanel } = panel;
  const { evening, addCave, addAtmosphere, archMap, doorMap, DOOR_OPENING, gateOpeningTop, loadPixels, drawGlow, drawShadow } = scenery;
  const BUSH = evening() ? ['#26384a', '#35514f', '#4d6b4e', '#8a9f55'] : ['#1f5546', '#2d6e4a', '#3f8a4c', '#6cb35a']; // nearer than the garden's own bushes, so brighter

  const canvas = document.getElementById('game');
  const labels = document.getElementById('labels');
  const backLink = document.getElementById('back');
  const fade = document.getElementById('fade');
  const hint = document.getElementById('hint');
  const tipEl = document.getElementById('tip');
  // First visit: teach walking, then jumping, in the world, once.
  const store = (key, value) => { try { if (value === undefined) return localStorage.getItem(key); localStorage.setItem(key, value); } catch { return null; } return value; };
  let tip = store('taught') === '1' ? null : 'walk';
  let tipFrom = null;
  const touch = matchMedia('(pointer: coarse)').matches && matchMedia('(hover: none)').matches; // no keys to teach

  // ---------- sound: off until asked for, then remembered; it starts with the first key press or click ----------
  const sound = audioLib.createAudio({ muted: store('sound') !== 'on' });
  const soundBtn = document.getElementById('sound-toggle');
  const showSound = () => { soundBtn.textContent = sound.on ? 'sound on' : 'sound off'; soundBtn.setAttribute('aria-pressed', String(sound.on)); };
  showSound();
  soundBtn.addEventListener('click', () => {
    sound.start();
    sound.setOn(!sound.on);
    if (sound.on) sound.play('blip');
    store('sound', sound.on ? 'on' : 'off');
    showSound();
    focusGame();
  });
  // Only touching the garden starts the sound; reading the page stays silent.
  stage.addEventListener('keydown', () => sound.start());
  stage.addEventListener('pointerdown', () => sound.start());

  wirePanel();

  // ---------- canvas size: see fit.js ----------
  let scale = 1;
  let shownW = W; // screen pixels of the picture on show; less than the whole of it on a phone
  let pan = 0; // how far the picture is pushed left there, to keep the traveller in sight
  function fit() {
    ({ scale, width: shownW } = window.fitStage());
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
  }

  // The engine swallows Tab and every touch on the canvas. The page needs both: Tab to move on to
  // the next link, touch to scroll.
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    stage.addEventListener(type, (e) => { if (e.target === canvas) e.stopPropagation(); }, { capture: true, passive: true });
  }
  stage.addEventListener('keydown', (e) => { if (e.key === 'Tab') e.stopPropagation(); }, { capture: true });

  const k = kaplay({
    canvas, width: W, height: H, scale: 1, pixelDensity: 1, crisp: true,
    background: [15, 47, 46], global: false, debug: false, focus: false, maxFPS: 60,
  });
  fit();
  addEventListener('resize', fit);

  // ---------- sprites from pixel maps ----------
  for (const [name, sp] of Object.entries(SPRITES)) {
    loadPixels(k, name, stripFrames(sp.frames, PALETTE), { sliceX: sp.frames.length, anims: sp.anims || {} });
  }
  loadPixels(k, 'arch', parsePixelMap(archMap(), PALETTE));
  loadPixels(k, 'stumpdoor', parsePixelMap(doorMap(), PALETTE));
  loadPixels(k, 'glow', paintGlow());
  loadPixels(k, 'glow-big', paintGlow(104));

  // ---------- shared state ----------
  const state = { panelOpen: false, transitioning: false };
  const linkGate = createGate(800, () => performance.now());
  const G = (window.__game = { ready: false, moving: true, room: 'hub', player: { x: 0, y: 0 }, things: [], critters: [], splashes: 0, inBush: false });
  G.sound = sound;
  // People who ask for less motion get no screen shake.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const shake = (n) => { if (!calm) k.shake(n); };
  let prevRoom = null;
  let seat = null; // how far along the boat you stood when it cast off, to stand there on arrival too
  let posts = [];
  try {
    const r = await fetch('/blog/posts.json', { cache: 'no-cache', signal: AbortSignal.timeout(POSTS_TIMEOUT_MS) });
    const list = r.ok ? await r.json() : [];
    if (Array.isArray(list)) posts = list.filter((p) => p && typeof p.title === 'string' && typeof p.url === 'string');
  } catch { /* no posts file: the blog room shows its empty engraving */ }

  const col = (h) => k.Color.fromHex(h);
  const ABOUT_TITLES = ['what i do', "where i've been", 'what i like', 'reach out'];

  // Which post the visitor left the blog room for; read once, when the blog room is built.
  function takeReturnPost() {
    try {
      const url = sessionStorage.getItem('return-post');
      sessionStorage.removeItem('return-post');
      return url;
    } catch { return null; }
  }

  // The garden takes the arrow keys only while most of it is on screen; past it, they scroll the page.
  let inView = true;
  function focusGame() { if (inView && !isPanelOpen()) canvas.focus({ preventScroll: true }); }
  // Out of view, the garden stops: no work, no sound.
  function wake(on) {
    k.debug.paused = !on;
    if (!on) sound.ambience({ waves: 0, birds: 0 });
  }
  new IntersectionObserver((entries) => {
    const e = entries.at(-1); // several can arrive at once: only the newest is true now
    inView = e.intersectionRatio > 0.45;
    if (!inView && document.activeElement === canvas) canvas.blur();
    wake(e.isIntersecting);
  }, { threshold: [0, 0.45, 0.5] }).observe(stage);
  let pointer = null; // what a click does in the room on show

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
  // The page's own section links (#work, #writing) are not rooms: leave those alone.
  const isSection = () => /^#[a-z]/.test(location.hash) && !!document.getElementById(location.hash.slice(1));
  function tidyHash() {
    if (isSection()) return G.room ?? 'hub';
    const room = parseRoute(location.hash);
    if (location.hash !== hashFor(room) && !(room === 'hub' && location.hash === '')) {
      history.replaceState(null, '', hashFor(room));
    }
    return room;
  }

  async function route() {
    const room = tidyHash();
    if (room === G.room && G.ready) return;
    stage.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    wake(true); // the engine changes rooms only while it runs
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
    enterRoom(room);
    backLink.hidden = room === 'hub';

    // Things in this room. In a room, the first thing is the way back to the hub.
    let width = W;
    let things;
    if (room === 'hub') {
      width = HUB_WIDTH;
      things = THINGS.map((t) => ({ ...t }));
    } else {
      const items = { about: content.bio, projects: content.projects, socials: content.links, burrow: content.interests }[room] ?? posts;
      const layout = roomLayout(room, items);
      width = layout.width;
      let n = 0;
      things = layout.things.map((t) => ('item' in t ? { ...t, index: n++ } : { ...t }));
    }
    G.things = things;
    const lift = things.find((t) => t.kind === 'lift');
    const pond = room === 'hub'; // the hub ends in a pond, off the first screen to the right
    const island = room === 'island';
    const burrow = room === 'burrow';

    if (island) {
      addShore(k, { width, seed: room, shoreX: ISLAND.shoreX });
      addWater(k, { x0: -10, x1: ISLAND.shoreX + 2, seed: room, sunset: true });
    } else if (burrow) {
      const roof = things.find((t) => t.kind === 'hole');
      const cave = addBurrow(k, { width, shaftX: roof.x + roof.w / 2, playerX: () => player.pos.x, onStartle: () => sound.play('flap') });
      G.bats = cave.bats;
    } else {
      // In the socials room the walkway ends at SOCIALS_EDGE; left of it is open air where the moth waits.
      const gaps = lift ? [[lift.x, lift.x + lift.w]] : room === 'socials' ? [[-20, SOCIALS_EDGE]] : [];
      addCave(k, { width, seed: room, gaps, open: pond ? [[POND.jettyStart, width + 20]] : [], treetop: room === 'socials' });
    }
    if (pond) {
      addWater(k, { x0: POND.jettyStart, x1: width + 10, seed: room });
      addJetty(k, { x0: POND.jettyStart, x1: POND.jettyEnd });
      addFish(k, { x0: POND.jettyEnd + 4, x1: POND.boatX + 4, onPlop: () => sound.play('plop') });
    }
    if (!burrow) addAtmosphere(k, { width, seed: room, petals: !island, misty: !island });

    // Solid floor and side walls.
    const solid = (x, y, w, h) => k.add([k.rect(w, h), k.pos(x, y), k.area(), k.body({ isStatic: true }), k.opacity(0)]);
    // One unbroken floor. The lift shaft is only drawn: whoever rides the lift is a stand-in with
    // no physics, so the floor needs no hole, and a single piece has no seams to snag on.
    if (pond) {
      solid(-20, GROUND_Y, POND.jettyEnd + 20, 40); // grass and jetty; past it is water
    } else if (island) {
      solid(ISLAND.shoreX, GROUND_Y, width - ISLAND.shoreX + 20, 40);
    } else if (room !== 'socials') {
      solid(-20, GROUND_Y, width + 40, 40);
    } else {
      solid(SOCIALS_EDGE, GROUND_Y, width - SOCIALS_EDGE + 20, 40);
      solid(SOCIALS_EDGE - 4, 0, 4, H); // railing at the walkway edge
      k.add([k.z(Z.prop), {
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
    const wanderers = [];
    for (const t of things) {
      const cx = t.x + t.w / 2;
      if (t.person || t.creature) {
        // Wanderers: people in the about and blog rooms, animals in the socials room. They walk
        // about the whole room, and stop and turn to you when you come near. Their thing moves with
        // them, so the hint and ↑ follow them.
        const home = t.x + t.w / 2;
        let [lo, hi] = groundSegments(room, width).find(([a, b]) => home >= a && home <= b) ?? [home, home];
        // Keep clear of the room's fixed things (the way out, the bench), so ↑ there still works.
        for (const f of things) {
          if (f.person || f.creature) continue;
          if (f.x + f.w <= home) lo = Math.max(lo, f.x + f.w + 2);
          else if (f.x >= home) hi = Math.min(hi, f.x - 2);
        }
        objs[t.id] = makeVillager(home, { minX: lo + 10, maxX: hi - 10, ...(t.creature ? { speed: CREATURE_SPEED[t.creature] } : {}) });
        objs[t.id].lane = laneFor(wanderers.length);
        wanderers.push(objs[t.id]);
      }
      if (t.person) {
        // They hop a little when you talk.
        const v = objs[t.id];
        const who = k.add([k.sprite(`person-${t.person}`, { anim: 'idle' }), k.pos(v.x, GROUND_Y), k.anchor('bot'), k.z(laneZ(v.lane))]);
        k.add([k.z(laneZ(v.lane) - 0.5), { draw() { drawShadow(k, v.x, 11, { lane: v.lane }); } }]);
        who.onUpdate(() => {
          if (!state.transitioning && !state.panelOpen) stepVillager(v, k.dt(), player.pos.x, Math.random, wanderers);
          t.x = v.x - t.w / 2;
          who.pos = k.vec2(Math.round(v.x), GROUND_Y + v.lane - Math.round(Math.sin(v.hop * Math.PI) * 4));
          who.flipX = v.dir < 0;
          const anim = v.walking ? 'walk' : 'idle';
          if (who.getCurAnim()?.name !== anim) who.play(anim);
        });
      } else if (t.creature) {
        // A small animal. It blinks now and then, bobs as it walks (the frog in little hops), and
        // hops when you talk to it. It holds up its link's mark in a speech bubble.
        const o = objs[t.id];
        const sprite = `creature-${t.creature}`;
        const seed = t.x * 0.37;
        const stride = t.creature === 'frog' ? 4 : 1;
        k.add([k.z(laneZ(o.lane)), {
          update() {
            if (!state.transitioning && !state.panelOpen) stepVillager(o, k.dt(), player.pos.x, Math.random, wanderers);
            t.x = o.x - t.w / 2;
          },
          draw() {
            const x = Math.round(o.x);
            const blink = (k.time() + seed) % 3.4 < 0.16 ? 1 : 0;
            const bob = o.walking ? -Math.round(Math.abs(Math.sin(k.time() * 8 + seed)) * stride) : Math.min(0, Math.round(Math.sin(k.time() * 2.4 + seed)));
            const y = GROUND_Y + o.lane - Math.round(Math.sin(o.hop * Math.PI) * 6) + (o.hop ? 0 : bob);
            drawShadow(k, x, 12, { lane: o.lane });
            k.drawSprite({ sprite, frame: blink, pos: k.vec2(x, y), anchor: 'bot', flipX: o.dir < 0 });
            if (t.link) drawBubble(k, t.link, k.vec2(x, y - k.getSprite(sprite).data.height - 3));
          },
        }]);
      } else if (t.kind === 'bush') {
        // Back leaves behind the traveller, front leaves over them.
        const o = { rustle: 0 };
        objs[t.id] = o;
        k.add([k.z(Z.prop), {
          update() { o.rustle = Math.max(0, o.rustle - k.dt() * 2); },
          draw() {
            drawBush(k, t, { rustle: o.rustle, colors: BUSH });
          },
        }]);
        k.add([k.z(Z.bushFront), { draw() { drawBush(k, t, { rustle: o.rustle, front: true, colors: BUSH }); } }]);
      } else if (t.kind === 'lift') {
        const l = { y: t.y };
        objs[t.id] = l;
        k.add([k.z(Z.lift), {
          draw() {
            for (const dx of [3, t.w - 4]) {
              for (let y = CEILING_Y - 8; y < l.y; y += 3) k.drawRect({ pos: k.vec2(t.x + dx, y), width: 1, height: 2, color: col('#6e4527') });
            }
            k.drawRect({ pos: k.vec2(t.x, l.y), width: t.w, height: 4, color: col('#a8703f') });
            k.drawRect({ pos: k.vec2(t.x, l.y), width: t.w, height: 1, color: col('#d39a5c') });
            k.drawRect({ pos: k.vec2(t.x + t.w / 2 - 2, l.y + 1), width: 4, height: 2, color: col('#ffe066'), opacity: 0.6 + 0.4 * Math.sin(k.time() * 4) });
          },
        }]);
      } else if (t.kind === 'gate') {
        const g = { open: 0 };
        objs[t.id] = g;
        k.add([k.sprite('arch'), k.pos(t.x, t.y), k.z(Z.prop)]);
        k.add([k.z(Z.propFront), {
          draw() {
            // Warm light inside the opening, and bars that rise as the gate opens. Each column
            // starts at the opening's own top, so nothing covers the curved stone.
            const bottom = t.y + t.h - 1;
            for (let x = 5; x <= 24; x++) {
              const top = t.y + gateOpeningTop(x);
              k.drawRect({ pos: k.vec2(t.x + x, top), width: 1, height: bottom - top, color: col('#fff3b0'), opacity: 0.06 + g.open * 0.18 });
            }
            for (let x = 7; x <= 23; x += 4) {
              const top = t.y + gateOpeningTop(x);
              const barH = Math.round((bottom - top) * (1 - g.open * 0.85));
              k.drawRect({ pos: k.vec2(t.x + x, top), width: 1, height: barH, color: col('#a8703f') });
              k.drawRect({ pos: k.vec2(t.x + x - 1, top + barH - 1), width: 3, height: 1, color: col('#6e4527') });
            }
          },
        }]);
      } else if (t.kind === 'door') {
        const g = { open: 0 };
        objs[t.id] = g;
        k.add([k.sprite('stumpdoor'), k.pos(t.x, t.y), k.z(Z.prop)]);
        k.add([k.z(Z.propFront), {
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
        // A big friendly luna moth, pale leaf green with gold eyespots, hovering in place. While it carries someone, `busy` stops the hover.
        const home = t.back ? k.vec2(30, GROUND_Y - 26) : k.vec2(t.x + t.w / 2, GROUND_Y - 26);
        const m = { pos: home.clone(), home, busy: false, back: null };
        objs[t.id] = m;
        G.moth = m;
        k.add([k.z(Z.moth), {
          draw() {
            const tt = k.time();
            if (!m.busy) m.pos = m.home.add(Math.sin(tt * 0.9) * 3, Math.sin(tt * 2.1) * 2);
            const frame = Math.floor(tt * (m.busy ? 14 : 6)) % 4;
            const at = k.vec2(Math.round(m.pos.x), Math.round(m.pos.y));
            drawGlow(k, at, 24, '#e6ffd8', 0.5 + 0.1 * Math.sin(tt * 3));
            k.drawSprite({ sprite: 'moth', frame, pos: at, anchor: 'center' });
          },
        }]);
      } else if (t.kind === 'bench' && t.hammock) {
        // A hammock slung between two posts on the island.
        k.add([k.z(Z.prop), {
          draw() {
            for (const px of [t.x - 6, t.x + t.w + 4]) k.drawRect({ pos: k.vec2(px, GROUND_Y - 22), width: 2, height: 22, color: col('#6e4527') });
            const sway = Math.sin(k.time() * 1.2) * 1.5;
            for (let i = 0; i <= t.w + 8; i++) {
              const s = i / (t.w + 8);
              const y = GROUND_Y - 20 + Math.sin(s * Math.PI) * 10 + sway * Math.sin(s * Math.PI);
              k.drawRect({ pos: k.vec2(t.x - 5 + i, Math.round(y)), width: 1, height: 2, color: col(i % 6 < 3 ? '#e9826a' : '#f6f1dc') });
            }
          },
        }]);
        objs[t.id] = {};
      } else if (t.kind === 'bench') {
        k.add([k.sprite('bench'), k.pos(t.x, t.y), k.z(Z.prop)]);
        objs[t.id] = {};
      } else if (t.kind === 'boat') {
        // Moored facing out to sea; `x` moves when it sails, the collider stays at the mooring.
        const rest = room === 'hub' ? 1 : -1;
        const o = { x: t.x, bob: 0, dir: rest, rest, sail: 0 };
        o.body = solid(t.x, t.y, t.w, 4);
        objs[t.id] = o;
        k.add([k.z(Z.boat), {
          update() { o.bob = Math.round(Math.sin(k.time() * 2 + t.x) * 0.8); },
          draw() { drawBoat(k, { x: o.x, y: t.y + o.bob, w: t.w, dir: o.dir, sail: o.sail }); },
        }]);
      } else if (t.kind === 'hole') {
        // On the island, the pit and the shovel; in the burrow, the roof hole is part of the scenery.
        objs[t.id] = {};
        if (!t.back) {
          k.add([k.z(Z.hole), { draw() { drawPit(k, t); } }]); // in front of the crabs
          k.add([k.z(Z.holeFront), { draw() { drawPitFront(k, t); } }]);
        }
      } else if (t.kind === 'interest') {
        // A find in a niche carved in the wall: a dark arched hollow, a stone shelf, a faint glow.
        objs[t.id] = { hop: 0 };
        const o = objs[t.id];
        k.add([k.z(Z.niche), {
          draw() {
            const cx = t.x + t.w / 2;
            const shelf = t.y + t.h;
            const glow = 0.1 + 0.05 * Math.sin(k.time() * 2 + t.x);
            const lift = Math.round(Math.sin(o.hop * Math.PI) * 4);
            k.drawCircle({ pos: k.vec2(cx, shelf - 11), radius: 10, color: col('#050307') });
            k.drawRect({ pos: k.vec2(cx - 10, shelf - 11), width: 20, height: 11, color: col('#050307') });
            drawGlow(k, k.vec2(cx, shelf - 7), 13, '#ffe9a8', glow * 4);
            k.drawSprite({ sprite: `find-${t.item.icon}`, pos: k.vec2(cx, shelf - lift), anchor: 'bot' });
            k.drawRect({ pos: k.vec2(cx - 12, shelf), width: 24, height: 3, color: col('#4a4050') });
            k.drawRect({ pos: k.vec2(cx - 12, shelf), width: 24, height: 1, color: col('#6a6070') });
          },
        }]);
      } else if (t.kind === 'shrine') {
        k.add([k.z(Z.prop), {
          draw() {
            const bob = Math.sin(k.time() * 1.8 + t.x) * 2;
            k.drawRect({ pos: k.vec2(cx - 9, GROUND_Y - 12), width: 18, height: 12, color: col('#647a66') });
            k.drawRect({ pos: k.vec2(cx - 11, GROUND_Y - 14), width: 22, height: 3, color: col('#7fd16a') });
            k.drawRect({ pos: k.vec2(cx - 9, GROUND_Y - 12), width: 1, height: 12, color: col('#8fa38a') });
            drawGlow(k, k.vec2(cx, GROUND_Y - 26 + bob), 20, '#ffe9a8', 0.6);
            k.drawCircle({ pos: k.vec2(cx, GROUND_Y - 26 + bob), radius: 4, color: col('#ffcf6b') });
            k.drawCircle({ pos: k.vec2(cx - 1, GROUND_Y - 27 + bob), radius: 2, color: col('#fff6d6') });
          },
        }]);
        objs[t.id] = {};
      } else if (t.kind === 'engraving') {
        // A wooden notice board on two posts, with nothing pinned to it yet.
        k.add([k.z(Z.prop), {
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
    const lanterns = island || burrow ? [] : room === 'hub' ? [84, 210, 330, 440] : Array.from({ length: Math.ceil(width / 140) }, (_, i) => 70 + i * 140);
    for (const lx of lanterns) {
      const len = 22 + (lx % 17);
      const l = k.add([k.sprite('lantern'), k.pos(lx, CEILING_Y - 9), k.anchor('top'), k.rotate(0), k.z(Z.hanging + 1)]);
      const phase = lx * 0.1;
      l.onUpdate(() => {
        l.angle = Math.sin(k.time() * 1.1 + phase) * 7;
        if (Math.random() < 0.06) l.frame = l.frame ? 0 : 1;
      });
      k.add([k.z(Z.hanging), {
        draw() {
          const a = (l.angle * Math.PI) / 180;
          const end = k.vec2(lx - Math.sin(a) * len, CEILING_Y - 9 + Math.cos(a) * len);
          k.drawLine({ p1: k.vec2(lx, CEILING_Y - 9), p2: end, width: 1, color: col('#6e4527') });
          l.pos = end;
          const fl = 1 + Math.sin(k.time() * 13 + phase) * 0.08 + (l.frame ? -0.1 : 0);
          drawGlow(k, end.add(0, 5), 24 * fl, '#ffcf6b', 0.55);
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

    // A wolf roams the moonlit blog room. It stops and looks at you when you come close, and up
    // at it starts a chat. It is a thing too, so `near` finds it; its place follows the wolf.
    G.wolf = null;
    if (room === 'blog') {
      const wolf = makeVillager(Math.round(width * 0.6), { minX: 50, maxX: width - 20, speed: 20 });
      const spot = { id: 'wolf', kind: 'wolf', x: wolf.x - 11, y: GROUND_Y - 13, w: 22, h: 13, chat: content.wolf };
      things.push(spot);
      objs[spot.id] = wolf;
      G.wolf = wolf;
      k.add([k.z(laneZ(2) + 1), {
        update() {
          if (!state.transitioning && !state.panelOpen) stepVillager(wolf, k.dt(), player.pos.x);
          spot.x = wolf.x - spot.w / 2;
        },
        draw() {
          const frame = wolf.walking ? Math.floor(k.time() * 8) % 2 : 0;
          const hop = Math.round(Math.sin(wolf.hop * Math.PI) * 4);
          drawShadow(k, wolf.x, 18, { lane: 2, height: hop });
          k.drawSprite({ sprite: 'wolf', frame, pos: k.vec2(Math.round(wolf.x), GROUND_Y + 2 - hop), anchor: 'bot', flipX: wolf.dir < 0 });
        },
      }]);
    }
    k.add([k.z(Z.critter), {
      update() {
        for (const c of critters) {
          const wasDead = c.dead;
          stepCritter(c, k.dt());
          if (wasDead && !c.dead) { puff(k.vec2(c.x, GROUND_Y - 3), 6, { c: '#7fd16a', up: 10 }); sound.play('sprout'); }
        }
      },
      draw() {
        for (const c of critters) {
          if (c.dead) continue;
          const flinching = c.flinchFor > 0;
          const frame = flinching && Math.floor(k.time() * 24) % 2 === 0 ? 2 : Math.floor(k.time() * 6 + c.x * 0.1) % 2;
          const hop = flinching ? -Math.sin((c.flinchFor / CRITTER.flinch) * Math.PI) * 3 : 0;
          drawShadow(k, c.x, 7, { lane: 3 });
          k.drawSprite({ sprite: critterSprite(room), frame, pos: k.vec2(Math.round(c.x), GROUND_Y + 3 + Math.round(hop)), anchor: 'bot', flipX: c.dir < 0 });
        }
      },
    }]);

    // ---------- the player ----------
    // In a room you arrive through its way out; in the hub, through the entrance of the room you left.
    // Back from the island you arrive by boat at the pond.
    // Back from a blog post (its back button, esc, or the browser's back), you stand beside the
    // one who holds that post, with no ride in.
    const back = room === 'blog' ? returnSpot(things, takeReturnPost()) : null;
    const entry = back ? null : things.find((t) => t.to === prevRoom) ?? things.find((t) => t.back);
    const spawnX = back ? back.x : entry ? entry.x + entry.w / 2 + 16 : SPAWN.x;
    const spawn = { x: Math.min(Math.max(spawnX, EDGE + 8), width - EDGE - 8), y: GROUND_Y };
    const player = k.add([
      k.sprite('player', { anim: 'idle' }),
      k.pos(spawn.x, spawn.y),
      k.anchor('bot'),
      k.area({ scale: k.vec2(0.66, 0.88) }),
      k.body({ jumpForce: MOVE.jumpV }),
      k.scale(1),
      k.opacity(1),
      k.z(Z.player),
    ]);
    k.setGravity(MOVE.gravity);
    k.add([k.z(Z.player - 1), {
      draw() {
        if (player.hidden || sitting || (pond && player.pos.x > POND.jettyEnd)) return;
        drawShadow(k, player.pos.x, 11, { height: GROUND_Y - player.pos.y });
      },
    }]);
    let vx = 0; // sideways speed, eased by movement.js
    const jump = createJump(); // coyote time and the jump buffer
    const cam = { x: W / 2, f: W / 2, ahead: 0 };
    followCamera(cam, { x: spawn.x, facing: 1, width, dt: 10, screens: room === 'hub' }); // start where the traveller is
    G.cam = cam.x;
    k.setCamPos(cam.x, H / 2);
    let stepT = 0;
    let bushT = 0; // time since the last rustle while pushing through the bush
    let facing = back?.facing ?? 1;
    let strikeT = 0;
    let strikeCooldown = 0;
    let sitting = false;
    let auto = null; // where a click sent the traveller: { x } or { t }, a thing to use on arrival

    const color = (h) => k.color(col(h));
    function puff(pos, n, { spread = 30, up = 12, life = 0.45, c = '#9bc48a' } = {}) {
      for (let i = 0; i < n; i++) {
        const vel = k.vec2((Math.random() - 0.5) * spread * 2, -Math.random() * up);
        k.add([k.rect(1, 1), k.pos(pos), color(c), k.opacity(0.9), k.lifespan(life, { fade: life * 0.6 }), k.z(Z.effect), {
          update() { this.pos = this.pos.add(vel.scale(k.dt())); vel.y += 20 * k.dt(); },
        }]);
      }
    }
    function ring(pos, c = '#fff3c4') {
      const r = { v: 2, o: 0.8 };
      const o = k.add([k.z(Z.effect), { draw() { k.drawCircle({ pos, radius: r.v, fill: false, outline: { width: 1, color: col(c) }, opacity: r.o }); } }]);
      k.tween(0, 1, 0.8, (p) => { r.v = 2 + p * 26; r.o = 0.8 * (1 - p); }, k.easings.easeOutQuad).onEnd(() => o.destroy());
    }

    player.onGround(() => {
      if (player.hidden) return;
      player.scale = k.vec2(1.3, 0.72);
      k.tween(player.scale, k.vec2(1, 1), 0.18, (v) => { player.scale = v; }, k.easings.easeOutBack);
      puff(player.pos.add(0, -1), 6);
      sound.play('land');
      // Landing on a boat's deck sets sail.
      const plat = player.curPlatform();
      const boat = things.find((t) => t.kind === 'boat' && objs[t.id].body === plat);
      if (boat && canMove(state) && triggerFor(boat, 'land') === 'travel') leave(boat);
    });

    function doJump() {
      if (tip === 'jump') { tip = null; store('taught', '1'); }
      player.jump(jumpSpeed(jumpHeld()));
      player.scale = k.vec2(0.8, 1.2);
      k.tween(player.scale, k.vec2(1, 1), 0.12, (v) => { player.scale = v; }, k.easings.easeOutQuad);
      puff(player.pos.add(0, -1), 3, { up: 4 });
      sound.play('jump');
    }
    const JUMP_KEYS = ['space', 'z', 'k'];
    const jumpHeld = () => !!auto?.leap || JUMP_KEYS.some((key) => k.isKeyDown(key)) || k.isKeyDown('up') || k.isKeyDown('w');

    // Falling in the water is harmless: a splash, and you climb back out where it is dry.
    async function splash() {
      state.transitioning = true;
      G.moving = true;
      G.splashes += 1;
      sound.play('splash');
      const at = k.vec2(player.pos.x, WATER_LINE);
      splashRing(k, at);
      puff(at, 14, { c: '#e6fbf7', spread: 30, up: 46, life: 0.6 });
      player.hidden = true;
      player.paused = true;
      await wait(0.6);
      if (!live()) return;
      const dry = pond ? POND.jettyEnd - 12 : ISLAND.shoreX + 12;
      player.pos = k.vec2(dry, GROUND_Y - 12);
      player.vel = k.vec2(0, 0);
      vx = 0;
      facing = pond ? 1 : -1;
      player.hidden = false;
      player.paused = false;
      puff(player.pos.add(0, -10), 6, { c: '#7fd0d6', up: 4 });
      await wait(0.4);
      if (!live()) return;
      state.transitioning = false;
      G.player.x = player.pos.x;
      G.player.y = player.pos.y;
      G.moving = false;
    }

    // ---------- passages: the same animation going in and coming out ----------
    // While moving through a passage, the real player is hidden and paused, and a stand-in
    // with no physics is animated. At the end the player takes the stand-in's place.
    const tween = (from, to, secs, fn, ease = k.easings.easeInOutQuad) => new Promise((res) => k.tween(from, to, secs, fn, ease).onEnd(res));
    const wait = (secs) => new Promise((res) => k.wait(secs, res));
    const HANG = 21; // from the moth's middle down to the feet of whoever hangs from it
    function standIn(x, y, anim, opacity = 1) {
      player.hidden = true;
      player.paused = true;
      return k.add([k.sprite('player', { anim, flipX: player.flipX }), k.pos(x, y), k.anchor('bot'), k.opacity(opacity), k.z(Z.rider)]);
    }

    async function arrive(t) {
      sound.play(audioLib.passageSound(t.kind));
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
        p.z = Z.player;
        await tween(from, GROUND_Y, 0.9, (v) => { o.y = v; p.pos.y = v; }, k.easings.easeOutQuad);
        shake(1);
        sound.play('thud');
      } else if (t.kind === 'moth') {
        // The moth brings you: down from the canopy in the hub, up from below in the socials room.
        const m = o;
        m.busy = true;
        const startX = room === 'hub' ? m.home.x : m.home.x - 8;
        m.pos = k.vec2(startX, room === 'hub' ? CEILING_Y - 30 : H + 30);
        p = standIn(startX, m.pos.y + HANG, 'hang');
        p.z = Z.carried; // behind the moth, so its body covers the hands
        const ride = p.onUpdate(() => { p.pos = m.pos.add(0, HANG); });
        if (room !== 'hub') await tween(m.pos.clone(), k.vec2(startX, GROUND_Y - 44), 0.7, (v) => { m.pos = v; }, k.easings.easeOutQuad);
        const drop = k.vec2(room === 'hub' ? m.home.x + 18 : SOCIALS_EDGE + 12, GROUND_Y - HANG);
        await tween(m.pos.clone(), drop, room === 'hub' ? 1.1 : 0.5, (v) => { m.pos = v; }, k.easings.easeOutQuad);
        ride.cancel();
        p.pos = k.vec2(drop.x, GROUND_Y);
        p.play('idle');
        m.back = k.tween(m.pos.clone(), m.home, 0.6, (v) => { m.pos = v; }, k.easings.easeInOutQuad);
        m.back.onEnd(() => { m.busy = false; m.back = null; });
      } else if (t.kind === 'boat') {
        // The boat sails in with you aboard, then you hop ashore.
        const inPond = room === 'hub';
        o.dir = inPond ? -1 : 1;
        o.sail = 1;
        o.x = inPond ? width + 40 : -t.w - 50;
        p = standIn(o.x + (seat ?? t.w / 2), t.y, 'idle');
        p.z = Z.player;
        p.flipX = inPond;
        const at = seat ?? t.w / 2;
        seat = null;
        G.stoodAt = at;
        const ride = p.onUpdate(() => { p.pos = k.vec2(o.x + at, t.y + o.bob); });
        await tween(o.x, t.x, 1.4, (v) => { o.x = v; }, k.easings.easeOutQuad);
        shake(1);
        sound.play('thud');
        k.tween(1, 0, 0.6, (v) => { o.sail = v; });
        ride.cancel();
        const shore = inPond ? POND.jettyEnd - 14 : ISLAND.shoreX + 14;
        const from = p.pos.clone();
        p.play('jump');
        await tween(0, 1, 0.45, (s) => { p.pos = k.vec2(from.x + (shore - from.x) * s, from.y + (GROUND_Y - from.y) * s - Math.sin(s * Math.PI) * 16); }, k.easings.linear);
        p.play('idle');
        puff(k.vec2(shore, GROUND_Y - 1), 5);
        o.dir = o.rest; // with the sail down, it swings round to face out again
        facing = inPond ? -1 : 1;
      } else if (t.kind === 'hole') {
        const cx = t.x + t.w / 2;
        if (t.back) {
          // Into the burrow: you drop through the roof hole and land in the sand under it.
          p = standIn(cx, CEILING_Y - 40, 'fall');
          await tween(CEILING_Y - 40, GROUND_Y, 0.6, (v) => { p.pos.y = v; }, k.easings.easeInQuad);
          sound.play('land');
          shake(1);
          puff(k.vec2(cx, GROUND_Y - 1), 10, { c: '#e8c98a', spread: 34, up: 16 });
          p.play('idle');
        } else {
          // Back on the island: you spring up out of the hole and land beside it.
          p = standIn(cx, GROUND_Y + 28, 'jump');
          p.z = Z.player; // between the pit and the sand in front of it
          puff(k.vec2(cx, GROUND_Y - 1), 10, { c: '#e8c98a', spread: 30, up: 22 });
          await tween(GROUND_Y + 28, GROUND_Y - 8, 0.28, (v) => { p.pos.y = v; }, k.easings.easeOutQuad); // straight up until clear of the rim
          await tween(0, 1, 0.35, (s) => { p.pos = k.vec2(cx - s * 18, GROUND_Y - 8 + s * 8 - Math.sin(s * Math.PI) * 14); }, k.easings.linear);
          p.play('idle');
          puff(k.vec2(cx - 18, GROUND_Y - 1), 4, { c: '#e8c98a' });
          facing = 1;
        }
      }
      player.pos = k.vec2(p.pos.x, GROUND_Y);
      player.vel = k.vec2(0, 0);
      p.destroy();
      player.hidden = false;
      player.paused = false;
    }

    async function leave(t) {
      state.transitioning = true;
      sound.play(audioLib.passageSound(t.kind));
      G.moving = true;
      const o = objs[t.id];
      const cx = t.x + t.w / 2;
      const p = standIn(player.pos.x, player.pos.y, 'walk');
      if (t.kind === 'door' || t.kind === 'gate') {
        p.flipX = cx < p.pos.x;
        if (t.kind === 'gate') shake(1);
        o.anim?.cancel();
        tween(o.open, 1, 0.4, (v) => { o.open = v; });
        await tween(p.pos.x, cx, 0.3, (v) => { p.pos.x = v; }, k.easings.linear);
        p.play('idle');
        await tween(1, 0, 0.25, (v) => { p.opacity = v; });
      } else if (t.kind === 'lift') {
        p.z = Z.player;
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
        p.z = Z.carried;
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
      } else if (t.kind === 'boat') {
        // Cast off: the sail fills and the boat carries you away.
        const inPond = room === 'hub';
        p.play('idle');
        p.z = Z.player;
        const off = p.pos.x - o.x;
        seat = off;
        G.castOffAt = off;
        o.dir = inPond ? 1 : -1;
        p.onUpdate(() => { p.pos = k.vec2(o.x + off, t.y + o.bob); });
        shake(1);
        tween(0, 1, 0.5, (v) => { o.sail = v; });
        tween(o.x, inPond ? width + 50 : -t.w - 70, 1.7, (v) => { o.x = v; }, k.easings.easeInQuad);
        await wait(1.2);
      } else if (t.kind === 'hole') {
        const cx = t.x + t.w / 2;
        if (t.back) {
          // Out of the burrow: a big jump up through the roof hole, into the light.
          p.pos.x = cx;
          p.play('jump');
          puff(k.vec2(cx, GROUND_Y - 1), 6, { c: '#e8c98a' });
          await tween(GROUND_Y, -24, 0.55, (v) => { p.pos.y = v; }, k.easings.easeOutQuad);
        } else {
          // Into the pit: a hop over it, then down behind its near rim in a spray of sand.
          p.z = Z.player;
          p.play('jump');
          const from = p.pos.clone();
          await tween(0, 1, 0.3, (s) => { p.pos = k.vec2(from.x + (cx - from.x) * s, GROUND_Y + s * 4 - Math.sin(s * Math.PI) * 14); }, k.easings.linear);
          p.play('fall');
          puff(k.vec2(cx, GROUND_Y - 1), 12, { c: '#e8c98a', spread: 30, up: 26 });
          await tween(GROUND_Y + 4, GROUND_Y + 28, 0.35, (v) => { p.pos.y = v; }, k.easings.easeInQuad);
        }
      }
      if (live()) goRoom(t.to);
    }

    // Put a label over a spot in the garden, kept inside the picture.
    function place(el, x, y, camX) {
      const half = el.offsetWidth / 2 + 6;
      const left = (x - (camX - W / 2)) * scale - pan;
      el.style.left = `${Math.max(half, Math.min(shownW - half, left))}px`;
      el.style.top = `${y * scale}px`;
    }
    labels.replaceChildren();
    const named = room !== 'hub' ? [] : things.filter((t) => t.to && t.kind !== 'boat').map((t) => {
      const el = document.createElement('a');
      el.href = hashFor(t.to);
      el.textContent = t.to;
      labels.append(el);
      return { el, t };
    });

    const near = () => {
      let best = null;
      let bestD = Infinity;
      for (const t of things) {
        if (t.kind === 'engraving' && Math.abs(player.pos.x - (t.x + t.w / 2)) < 30) return t;
        // A boat's hint shows from well back on the jetty or shore, where you stand to jump.
        if (t.kind === 'boat') {
          const dry = t.back ? ISLAND.shoreX : POND.jettyEnd;
          const reach = t.back ? player.pos.x <= dry + 50 && player.pos.x >= t.x : player.pos.x >= dry - 50 && player.pos.x <= t.x + t.w;
          if (reach) return t;
          continue;
        }
        if (t.kind === 'bush') continue;
        const pad = t.person || t.creature || t.kind === 'wolf' ? 8 : 4; // wanderers move, so they are a little easier to reach
        if (player.pos.x < t.x - pad || player.pos.x > t.x + t.w + pad) continue;
        // Where the wolf stands over someone with something to read, they answer first.
        const d = Math.abs(player.pos.x - (t.x + t.w / 2)) + (t.kind === 'wolf' ? 8 : 0);
        if (d < bestD) { bestD = d; best = t; }
      }
      return best;
    };
    const hintFor = (t) => {
      if (t.kind === 'boat') return `jump aboard · ${t.back ? 'back' : t.to}`;
      if (t.kind === 'hole') return t.back ? '↑ climb out' : '↓ climb in';
      if (t.to) return `${triggerFor(t, 'up') ? '↑' : '↓'} ${t.back ? 'back' : t.to}`;
      if (t.kind === 'interest') return `↑ ${t.item.name}`;
      if (t.kind === 'wolf') return '↑ say hi';
      if (t.kind === 'bench' && t.hammock && !sitting) return '↑ nap';
      if (t.kind === 'linksign') return `↑ ${t.link}`;
      if (t.kind === 'stone') return `↑ ${ABOUT_TITLES[t.index] ?? 'read'}`;
      if (t.kind === 'shrine') return `↑ ${t.item.name}`;
      if (t.kind === 'stele') return `↑ ${t.item.title}`;
      if (t.kind === 'engraving') return 'nothing written here yet';
      if (t.kind === 'bench') return sitting ? '← → get up' : '↑ rest';
      return '';
    };
    const hintTop = (t) => {
      if (t.kind === 'linksign') return GROUND_Y - 31; // over the speech bubble
      if (t.creature) return GROUND_Y - 18; // just over the creature's head
      if (t.person) return GROUND_Y - 22; // just over the person's head
      if (t.kind === 'engraving') return t.y - 12;
      if (t.kind === 'lift') return GROUND_Y - 24;
      if (t.kind === 'moth') return GROUND_Y - 42;
      if (t.kind === 'boat') return t.y - 36;
      if (t.kind === 'hole') return t.back ? GROUND_Y - 30 : GROUND_Y - 26;
      if (t.kind === 'interest') return t.y - 22;
      if (t.kind === 'wolf') return GROUND_Y - 24;
      if (t.kind === 'bench' && t.hammock) return GROUND_Y - 26;
      if (t.kind === 'bench' && sitting) return t.y - 22; // above the sitting traveller's head
      return t.y - 4;
    };

    function show(opts) {
      state.panelOpen = true;
      sound.play('page');
      openPanel({ ...opts, onClose: () => { state.panelOpen = false; focusGame(); } });
    }

    function interact(event) {
      if (!canMove(state)) return;
      if (sitting && event === 'up') return;
      const t = near();
      const action = t ? triggerFor(t, event) : null;
      if (action) { use(t, action); return; }
      // Many people press up to jump. When up opens nothing, it jumps.
      if (event === 'up' && !sitting) pressJump(jump);
    }

    function use(t, action) {
      // Every character (people, the socials animals, the wolf) opens a chat instead.
      const chat = chatFor(t, room);
      if (chat) {
        if (!player.isGrounded()) return;
        openChat(t, objs[t.id], chat);
        return;
      }
      const o = objs[t.id];
      if (action === 'travel') {
        if (!player.isGrounded()) return;
        leave(t);
      } else if (action === 'read') {
        if (!player.isGrounded()) return;
        talk(t, o);
        show({ title: ABOUT_TITLES[t.index] ?? '', html: `<p>${t.item}</p>` });
      } else if (action === 'hello') {
        if (!player.isGrounded()) return;
        sitting = true;
        player.gravityScale = 0;
        player.vel = k.vec2(0, 0);
        player.pos = k.vec2(t.x + t.w / 2, t.y + 4);
        player.play('sit');
        sound.play('sit');
        ring(k.vec2(t.x + t.w / 2, GROUND_Y - 8));
        k.wait(0.25, () => ring(k.vec2(t.x + t.w / 2, GROUND_Y - 8), '#ff8fb8'));
        show({
          ...(t.hammock ? { title: 'nap', html: `<p>${content.hammock.text}</p>` } : {
            title: 'rest',
            html: `<p>${content.hello.text}</p><p class="links"><a href="${content.hello.url}" target="_blank" rel="noopener">${content.hello.label} ↗</a></p>`,
          }),
        });
      } else if (action === 'link') {
        if (!linkGate(t.link)) return;
        openLink(t, o);
      } else if (action === 'project') {
        const p = t.item;
        show({
          title: p.name,
          html: `<p>${p.blurb}</p><p class="links"><a href="${p.url}" target="_blank" rel="noopener">visit ↗</a><a href="${p.source}" target="_blank" rel="noopener">source ↗</a></p>`,
        });
      } else if (action === 'interest') {
        // A current interest: the find bobs up, and its note opens.
        const i = t.item;
        sound.play('chime');
        k.tween(0, 1, 0.35, (v) => { o.hop = v; }).onEnd(() => { o.hop = 0; });
        const link = i.url ? `<p class="links"><a href="${i.url}"${i.url.startsWith('/') ? '' : ' target="_blank" rel="noopener"'}>${i.label} ↗</a></p>` : '';
        show({ title: i.name, html: `<p>${i.text}</p>${link}` });
      } else if (action === 'post') {
        goToPost(t, o);
      }
    }

    // A chat with a character: they speak (and hop) when it opens and at each answer. Choices
    // that act close the box and do it: read the post, or follow the link.
    function openChat(t, o, c) {
      const wolf = t.kind === 'wolf';
      const speak = () => {
        sound.play(wolf ? 'woof' : audioLib.voiceFor(t.creature ?? t.person));
        k.tween(0, 1, 0.35, (v) => { o.hop = v; }).onEnd(() => { o.hop = 0; });
      };
      speak();
      show({
        title: c.title,
        html: c.intro,
        choices: c.choices,
        onChoice: (ch) => {
          if (ch.act === 'post') { closePanel(); goToPost(t, o); return; }
          if (ch.act === 'link') { closePanel(); if (linkGate(t.link)) openLink(t, o); return; }
          speak();
          if (wolf && ch.id === 'pet') {
            k.wait(0.22, speak);
            puff(k.vec2(o.x, GROUND_Y - 14), 6, { c: '#ff8fb8', up: 26, spread: 16, life: 0.8 });
          }
        },
      });
    }

    function goToPost(t, o) {
      try { sessionStorage.setItem('return-post', t.item.url); } catch { /* storage blocked */ }
      talk(t, o);
      sound.play('page');
      state.transitioning = true;
      setFade(true).then(() => { if (live()) location.href = t.item.url; });
    }

    function strike() {
      if (!canMove(state) || sitting || strikeCooldown > 0) return;
      strikeT = 0.18;
      strikeCooldown = 0.28;
      sound.play('strike');
      const s = k.add([
        k.sprite('slash', { anim: 'swing', flipX: facing < 0 }),
        k.pos(player.pos.add(facing * 3, -9)),
        k.anchor(facing > 0 ? 'left' : 'right'),
        k.opacity(0.95), k.lifespan(0.16, { fade: 0.06 }), k.z(Z.effect),
      ]);
      s.onUpdate(() => { s.pos = player.pos.add(facing * 3, -9); });
      // Hit box in front of the character, from a little above the head down to the ground.
      const box = strikeBox(player.pos, facing, player.isGrounded());
      for (const c of critters) {
        if (c.dead || !overlaps(box, { x: c.x - 4, y: GROUND_Y - 6, w: 8, h: 6 })) continue;
        if (!hitCritter(c, facing)) continue;
        sound.play('hit');
        const at = k.vec2(c.x, GROUND_Y - 3);
        puff(at, 4, { c: '#ffffff', spread: 20, up: 14 });
        k.debug.timeScale = 0.1;
        setTimeout(() => { k.debug.timeScale = 1; }, 40);
        if (c.dead) {
          // Pop: a burst of petals and a ring.
          sound.play('pop');
          puff(at, 10, { c: '#ff8fb8', spread: 40, up: 30, life: 0.7 });
          puff(at, 6, { c: '#4aa3c8', spread: 30, up: 20 });
          ring(at, '#ff8fb8');
          shake(1);
        }
      }
    }

    // A creature hops and speaks in its own voice.
    function talk(t, o) {
      sound.play(audioLib.voiceFor(t.creature ?? t.person));
      k.tween(0, 1, 0.35, (v) => { o.hop = v; }).onEnd(() => { o.hop = 0; });
    }

    // A creature in the socials room hops, its mark floats up in a ring of sparkles, and the link opens in a new tab.
    function openLink(t, o) {
      const center = k.vec2(t.x + t.w / 2, GROUND_Y - 24);
      talk(t, o);
      ring(center);
      puff(center, 8, { c: '#ffe9a8', spread: 26, up: 18 });
      const g = k.add([k.sprite(`glyph-${t.link}`), k.pos(center), k.anchor('center'), k.opacity(1), k.z(Z.effect)]);
      k.tween(center.y, center.y - 18, 0.9, (v) => { g.pos.y = v; }, k.easings.easeOutQuad);
      k.wait(0.5, () => k.tween(1, 0, 0.4, (v) => { g.opacity = v; }).onEnd(() => g.destroy()));
      sound.play('chime');
      const link = content.links.find((l) => l.id === t.link);
      window.open(link.url, '_blank', 'noopener');
    }

    // ---------- mouse and touch: click somewhere to walk there, click a thing to use it ----------
    const at = (e) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) / scale + cam.x - W / 2, y: (e.clientY - rect.top) / scale };
    };
    const thingAt = ({ x, y }) => {
      const pad = 6;
      const top = (t) => Math.min(t.y, GROUND_Y - 24);
      const hits = things.filter((t) => clickFor(t) && x > t.x - pad && x < t.x + t.w + pad && y > top(t) - pad && y < GROUND_Y + 14);
      return hits.sort((a, b) => Math.abs(a.x + a.w / 2 - x) - Math.abs(b.x + b.w / 2 - x))[0] ?? null;
    };
    pointer = {
      click(e) {
        if (!canMove(state)) return;
        const p = at(e);
        const t = thingAt(p);
        auto = t ? { t, stuck: 0 } : { x: p.x, stuck: 0 };
      },
      move(e) { canvas.style.cursor = canMove(state) && thingAt(at(e)) ? 'pointer' : ''; },
    };
    // The way to walk for `auto` this frame: -1, 0 or 1. Uses the thing on arrival.
    function autoDir(dt) {
      const { t } = auto;
      const d = (t ? t.x + t.w / 2 : auto.x) - player.pos.x;
      if (t?.kind === 'boat') {
        // A running jump off the end of the jetty, or off the shore.
        const edge = t.back ? player.pos.x < ISLAND.shoreX + 8 : player.pos.x > POND.jettyEnd - 8;
        if (edge && !auto.leap) { auto.leap = true; pressJump(jump); }
        return Math.abs(d) < 2 ? 0 : Math.sign(d);
      }
      auto.stuck = Math.abs(vx) < 5 ? auto.stuck + dt : 0;
      if (Math.abs(d) > 3 && auto.stuck < 0.3) return Math.sign(d);
      auto = null;
      if (t && Math.abs(d) < 16 && !sitting) use(t, clickFor(t));
      return 0;
    }

    // Jump keys: remembered for a moment, so a press just before landing still counts.
    k.onKeyPress(JUMP_KEYS, () => {
      if (!canMove(state) || sitting) return;
      pressJump(jump);
    });
    // Letting go early makes a smaller hop.
    k.onKeyRelease([...JUMP_KEYS, 'up', 'w'], () => {
      if (player.vel.y < 0) player.vel.y *= 0.5;
    });
    k.onKeyPress(['x', 'j'], strike);
    k.onKeyPress(['up', 'w'], () => interact('up'));
    k.onKeyPress(['down', 's'], () => interact('down'));

    k.onUpdate(() => {
      const dt = k.dt();
      strikeT = Math.max(0, strikeT - dt);
      strikeCooldown = Math.max(0, strikeCooldown - dt);
      const movable = canMove(state);
      let dir = 0;
      if (movable) {
        if (k.isKeyDown('left') || k.isKeyDown('a')) dir -= 1;
        if (k.isKeyDown('right') || k.isKeyDown('d')) dir += 1;
        if (dir !== 0) auto = null; // the keys take over
        else if (auto) dir = autoDir(dt);
      } else auto = null;
      if (sitting && dir !== 0) { sitting = false; player.gravityScale = 1; }
      const grounded = player.isGrounded();
      if (sitting || player.paused) vx = 0;
      else {
        vx = runSpeed(vx, dir, grounded, dt);
        player.move(vx, 0);
      }
      if (dir !== 0) {
        if (dir !== facing && grounded) puff(player.pos.add(-dir * 3, -1), 3, { spread: 10, up: 6 });
        facing = dir;
      }
      player.flipX = facing < 0;
      // A little dust at each footfall.
      stepT = grounded && Math.abs(vx) > 40 ? stepT + dt : 0;
      if (stepT > 0.22) { stepT = 0; puff(player.pos.add(-facing * 3, -1), 1, { spread: 6, up: 3 }); if (!G.inBush) sound.play(audioLib.stepSound(room, player.pos.x, { pondX: POND.jettyStart, shoreX: ISLAND.shoreX })); }

      // Jumping: coyote time, the jump buffer, quicker falls, a float at the top, a top speed.
      if (!player.paused) {
        tickJump(jump, dt, grounded);
        if (movable && !sitting && takeJump(jump)) doJump();
        if (!sitting) player.gravityScale = gravityScale(player.vel.y, jumpHeld());
        if (player.vel.y > MOVE.maxFall) player.vel.y = MOVE.maxFall;
      }

      if ((pond || island) && !state.transitioning && player.pos.y > WATER_LINE + 6) splash();
      if (player.pos.y > H + 40) { player.pos = k.vec2(spawn.x, GROUND_Y - 20); player.vel = k.vec2(0, 0); }

      const anim = sitting ? 'sit'
        : strikeT > 0 ? 'strike'
          : !player.isGrounded() ? (player.vel.y < 0 ? 'jump' : 'fall')
            : Math.abs(vx) > 10 ? 'walk' : 'idle';
      if (player.getCurAnim()?.name !== anim) player.play(anim);

      // Camera eases after the traveller in wide rooms, looking a little ahead.
      followCamera(cam, { x: player.pos.x, facing, width, dt, screens: room === 'hub' });
      const camX = cam.x;
      G.cam = camX;
      // Waves near water, birdsong in the garden.
      const waves = audioLib.waveLevel(room, player.pos.x, POND.jettyStart);
      sound.ambience({ waves, birds: room === 'island' ? 0 : 1 - waves });
      k.setCamPos(camX, H / 2);
      const slack = W * scale - shownW;
      if (slack > 0 || pan > 0) {
        const want = Math.max(0, Math.min(slack, (player.pos.x - camX + W / 2) * scale - shownW / 2));
        pan = Math.round(pan + (want - pan) * Math.min(1, dt * 6));
        canvas.style.transform = `translateX(${-pan}px)`;
      }

      // Hint text above the nearest thing. The moth hovers out over the open air, off its exit box.
      const midX = (o) => (o.kind === 'moth' ? objs[o.id].home.x : o.x + o.w / 2);
      const t = !state.transitioning && !state.panelOpen ? near() : null;
      if (t) {
        hintFor.last = t;
        hint.textContent = hintFor(t);
        G.hint = { x: midX(t), text: hint.textContent };
      } else G.hint = null;
      hint.classList.toggle('on', !!t);
      // While fading out, the hint keeps following its thing, so a pan does not leave it behind.
      const ht = hintFor.last;
      if (ht && objs[ht.id]) place(hint, midX(ht), hintTop(ht), camX);
      // The names over the ways out of the garden, so nobody has to walk up to learn what they are.
      for (const { el, t: to } of named) {
        place(el, midX(to), hintTop(to), camX);
        el.classList.toggle('off', t === to || state.transitioning || Math.abs((midX(to) - camX + W / 2) * scale - pan - shownW / 2) > shownW / 2);
      }

      // The bush rustles while you walk through it, with a puff of leaves as you step in.
      let inBush = false;
      for (const t of things) {
        if (t.kind !== 'bush' || player.hidden) continue;
        if (player.pos.x < t.x + 4 || player.pos.x > t.x + t.w - 4) continue;
        inBush = true;
        const moving = Math.abs(vx) > 10;
        if (moving) objs[t.id].rustle = 1;
        if (!G.inBush) { puff(player.pos.add(0, -8), 8, { c: '#7fd16a', spread: 26, up: 20, life: 0.6 }); sound.play('rustle'); bushT = 0; }
        // Leaves keep rustling as long as you push through them, on the ground or in a jump.
        bushT = moving ? bushT + dt : 0;
        if (bushT > 0.16) { bushT = 0; sound.play('rustle'); }
      }
      if (G.inBush && !inBush) sound.play('rustle'); // out the other side
      G.inBush = inBush;

      // The first-visit tip floats over the traveller's head until it is done.
      if (tip === 'walk' && !state.transitioning) {
        tipFrom ??= player.pos.x;
        if (Math.abs(player.pos.x - tipFrom) > 24) tip = 'jump';
      }
      if (tip && !touch && room === 'hub' && !state.transitioning && !state.panelOpen && !player.hidden) {
        tipEl.textContent = tip === 'walk' ? '← → to walk' : 'space to jump';
        place(tipEl, player.pos.x, player.pos.y - 26, camX);
        tipEl.classList.add('on');
      } else {
        tipEl.classList.remove('on');
      }

      G.player.x = player.pos.x;
      G.player.y = player.pos.y;
    });

    G.ready = true;
    G.built = true;
    showGame();
    setFade(false);
    focusGame();
    const done = () => {
      if (!live()) return;
      tipFrom = null; // the walk tip measures from where you can first move in this room
      state.transitioning = false;
      // Report where the arrival left the traveller now, not a frame later.
      G.player.x = player.pos.x;
      G.player.y = player.pos.y;
      G.moving = false;
    };
    if (entry) arrive(entry).then(done);
    else done();
  });

  // ---------- global keys and focus ----------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isPanelOpen()) closePanel();
      return;
    }
    // Keep game keys working after a click elsewhere.
    if (!isPanelOpen() && document.activeElement === document.body && GAME_KEYS.includes(e.key)) focusGame();
  });
  canvas.addEventListener('mousedown', () => setTimeout(focusGame));
  canvas.addEventListener('click', (e) => pointer?.click(e));
  canvas.addEventListener('mousemove', (e) => pointer?.move(e));

  // Kaplay hears keys only on the canvas. When the page loses focus (for example a link sign
  // opened a new tab), the key-up goes elsewhere; release every game key so none stays held.
  const GAME_KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'x', 'a', 'd', 'w', 's', 'z', 'k', 'j'];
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
    k.go('world', { room: isSection() ? 'hub' : parseRoute(location.hash) });
  });

  k.onLoad(() => {
    G.room = null;
    k.go('world', { room: tidyHash() });
  });
}
