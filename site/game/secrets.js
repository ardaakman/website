// Scenery for the pond at the hub's right end and the secret island: the jetty and water, the
// boats, the island's sunset shore and its hole, the burrow below, the bush and the speech bubbles.
import { GROUND_Y, H } from './world.js';
import { TILE, seeded, paintSky, paintSoil, paintLeaves } from './paint.js';
import { drawGlow, drawStrip, paintOnce } from './scenery.js';
import { Z } from './layers.js';
import { makeBat, stepBat, eyesOpen } from './cave.js';

const WATER = { deep: '#1f5d73', mid: '#2f7f92', light: '#7fd0d6', foam: '#e6fbf7' };
const WOOD = { mid: '#a8703f', dark: '#6e4527', light: '#d39a5c' };
export const WATER_LINE = GROUND_Y + 7; // the water surface, a little below the jetty and the shore

// The island's sea, from the horizon down: one set of bands, so the far sea and the water by
// the shore are the same sea, a little deeper blue the nearer it comes.
const SEA_TOP = GROUND_Y - 26;
const SEA = ['#3c6f8c', '#386a88', '#336483', '#2e5d7d', '#2a5777', '#255070', '#204868'];
export function seaColor(y) {
  return SEA[Math.max(0, Math.min(SEA.length - 1, Math.floor((y - SEA_TOP) / 8)))];
}

// Leafy bushes over a box. `rustle` (0..1) shakes them; `front` draws only the lower leaves, which
// cover the walker, so stepping in looks like going into the bushes.
export function drawBush(k, t, { rustle = 0, front = false, colors }) {
  const h = t.h + 9; // down over the grass, stopping at the soil
  const sprite = paintOnce(k, front ? 'bush-front' : 'bush-back', () => {
    const rnd = seeded(front ? 'bush-front' : 'bush');
    const n = front ? 13 : 20;
    const blobs = Array.from({ length: n }, (_, i) => {
      const r = 6 + rnd() * 4;
      const x = 14 + rnd() * t.w;
      const lo = front ? h * 0.55 : 6 + Math.abs(x - 14 - t.w / 2) * 0.35;
      return { x, y: Math.min(h - r + 2, lo + (i / n) * (h - lo)), r };
    });
    return paintLeaves(h, blobs, colors);
  });
  const sx = Math.round(Math.sin(k.time() * 30 + (front ? 2 : 0)) * rustle);
  k.drawSprite({ sprite, pos: k.vec2(t.x - 14 + sx, t.y - 5), quad: k.quad(0, 0, (t.w + 28) / TILE, 1) });
}

// A speech bubble with a link's mark in it. `tip` is the point of its tail, just over the head.
export function drawBubble(k, link, tip) {
  const col = (h) => k.Color.fromHex(h);
  const x = Math.round(tip.x) - 6;
  const y = Math.round(tip.y) - 12;
  k.drawRect({ pos: k.vec2(x, y), width: 11, height: 10, color: col('#14181c') });
  k.drawRect({ pos: k.vec2(x + 1, y + 1), width: 9, height: 8, color: col('#2c3e5c') });
  k.drawRect({ pos: k.vec2(x + 3, y + 10), width: 3, height: 1, color: col('#14181c') });
  k.drawRect({ pos: k.vec2(x + 4, y + 11), width: 1, height: 1, color: col('#14181c') });
  k.drawSprite({ sprite: `glyph-${link}`, pos: k.vec2(x + 2, y + 1) });
}

// Water from x0 to x1: bands, a moving shine and small ripples. Drawn under the boats.
export function addWater(k, { x0, x1, seed, sunset = false }) {
  const col = (h) => k.Color.fromHex(h);
  const rnd = seeded(seed + 'water');
  const glints = Array.from({ length: Math.ceil((x1 - x0) / 10) }, () => ({ x: x0 + rnd() * (x1 - x0), y: WATER_LINE + 3 + rnd() * (H - WATER_LINE - 4), p: rnd() * 6 }));
  const pads = sunset ? [] : Array.from({ length: Math.ceil((x1 - x0) / 40) }, () => ({ x: x0 + 10 + rnd() * (x1 - x0 - 20), p: rnd() * 6 }));
  k.add([k.z(Z.water), {
    draw() {
      const t = k.time();
      if (sunset) {
        // The same sea as the far sea behind, with the same sunset ripples.
        for (let y = WATER_LINE; y < H; y += 1) k.drawRect({ pos: k.vec2(x0, y), width: x1 - x0, height: 1, color: col(seaColor(y)) });
        for (let y = WATER_LINE + 2; y < H; y += 7) {
          for (let x = x0 + (y % 6); x < x1; x += 6) {
            k.drawRect({ pos: k.vec2(x, y + Math.round(Math.sin(t + x * 0.2 + y))), width: 2, height: 1, color: col('#f7ae6b'), opacity: 0.3 });
          }
        }
      } else {
        k.drawRect({ pos: k.vec2(x0, WATER_LINE), width: x1 - x0, height: H - WATER_LINE, color: col(WATER.deep) });
        k.drawRect({ pos: k.vec2(x0, WATER_LINE), width: x1 - x0, height: 6, color: col(WATER.mid) });
        for (let x = x0; x < x1; x += 2) {
          const dy = Math.round(Math.sin(t * 2 + x * 0.25));
          k.drawRect({ pos: k.vec2(x, WATER_LINE + dy), width: 2, height: 1, color: col(WATER.light) });
        }
      }
      for (const g of glints) {
        const on = Math.sin(t * 2.4 + g.p);
        if (on > 0.5) k.drawRect({ pos: k.vec2(Math.round(g.x + Math.sin(t + g.p) * 3), Math.round(g.y)), width: 3, height: 1, color: col(WATER.foam), opacity: on - 0.4 });
      }
      for (const pd of pads) {
        const x = Math.round(pd.x + Math.sin(t * 0.4 + pd.p) * 2);
        k.drawEllipse({ pos: k.vec2(x, WATER_LINE + 1), radiusX: 5, radiusY: 2, color: col('#3f9a4c') });
        k.drawRect({ pos: k.vec2(x - 1, WATER_LINE), width: 1, height: 2, color: col(WATER.mid) });
      }
    },
  }]);
}

// A jump-out-of-the-water fish now and then, for the pond.
export function addFish(k, { x0, x1, onPlop = null }) {
  const col = (h) => k.Color.fromHex(h);
  k.loop(3.2, () => {
    if (Math.random() < 0.4) return;
    const x = x0 + 10 + Math.random() * (x1 - x0 - 20);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const f = { t: 0 };
    const o = k.add([k.z(Z.splash), {
      draw() {
        const p = f.t;
        const fx = x + dir * p * 18;
        const fy = WATER_LINE - Math.sin(p * Math.PI) * 14;
        k.drawRect({ pos: k.vec2(Math.round(fx) - 2, Math.round(fy)), width: 4, height: 2, color: col('#ffb36b') });
        k.drawRect({ pos: k.vec2(Math.round(fx) - 2 - dir * 2, Math.round(fy)), width: 2, height: 2, color: col('#ff8f5c') });
      },
    }]);
    k.tween(0, 1, 0.8, (v) => { f.t = v; }, k.easings.linear).onEnd(() => {
      o.destroy();
      splashRing(k, k.vec2(x + dir * 18, WATER_LINE));
      onPlop?.();
    });
  });
}

export function splashRing(k, pos) {
  const col = (h) => k.Color.fromHex(h);
  const r = { v: 1, o: 0.9 };
  const o = k.add([k.z(Z.splash), { draw() { k.drawEllipse({ pos, radiusX: r.v * 2, radiusY: r.v * 0.6, fill: false, outline: { width: 1, color: col(WATER.foam) }, opacity: r.o }); } }]);
  k.tween(0, 1, 0.6, (p) => { r.v = 1 + p * 5; r.o = 0.9 * (1 - p); }, k.easings.easeOutQuad).onEnd(() => o.destroy());
}

// The wooden jetty from x0 to x1, level with the grass, on posts down into the water.
export function addJetty(k, { x0, x1 }) {
  const col = (h) => k.Color.fromHex(h);
  k.add([k.z(Z.jetty), {
    draw() {
      for (const px of [x0 + 4, x0 + (x1 - x0) / 2, x1 - 4]) {
        k.drawRect({ pos: k.vec2(Math.round(px) - 1, GROUND_Y + 3), width: 3, height: H - GROUND_Y, color: col(WOOD.dark) });
      }
      for (let x = x0; x < x1; x++) {
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 4, color: col((x - x0) % 8 === 0 ? WOOD.dark : WOOD.mid) });
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 1, color: col(WOOD.light) });
      }
    },
  }]);
}

// A small sailboat. `x` is the hull's left end, `y` the deck. `dir` is the way it faces.
export function drawBoat(k, { x, y, w, dir = 1, sail = 1 }) {
  const col = (h) => k.Color.fromHex(h);
  const X = Math.round(x);
  const Y = Math.round(y);
  // Hull: a wide plank boat that narrows to the keel.
  k.drawPolygon({ pts: [k.vec2(X - 3, Y), k.vec2(X + w + 3, Y), k.vec2(X + w - 4, Y + 8), k.vec2(X + 4, Y + 8)], color: col(WOOD.mid) });
  k.drawRect({ pos: k.vec2(X - 3, Y), width: w + 6, height: 1, color: col(WOOD.light) });
  k.drawRect({ pos: k.vec2(X + 1, Y + 4), width: w - 2, height: 1, color: col(WOOD.dark) });
  k.drawRect({ pos: k.vec2(X + 6, Y + 7), width: w - 12, height: 1, color: col('#4a2e1a') });
  // Mast, a sail that fills with `sail`, and a little red flag.
  const mx = X + Math.round(w * (dir > 0 ? 0.4 : 0.6));
  k.drawRect({ pos: k.vec2(mx, Y - 30), width: 1, height: 30, color: col(WOOD.dark) });
  const belly = 4 + sail * 5;
  k.drawPolygon({
    pts: [k.vec2(mx + dir, Y - 28), k.vec2(mx + dir * (16 + belly), Y - 8), k.vec2(mx + dir, Y - 6)],
    color: col('#f6f1dc'),
  });
  k.drawLine({ p1: k.vec2(mx + dir, Y - 28), p2: k.vec2(mx + dir * (16 + belly), Y - 8), width: 1, color: col('#d8c597') });
  const flap = Math.round(Math.sin(k.time() * 8) * 1);
  k.drawRect({ pos: k.vec2(mx - (dir > 0 ? 5 : 0), Y - 32 + flap), width: 5, height: 2, color: col('#d9493a') });
}

// The island: a sunset sky with a low sun and clouds, the sea, and a sandy shore from shoreX.
export function addShore(k, { width, seed, shoreX }) {
  const col = (h) => k.Color.fromHex(h);
  const rnd = seeded(seed);
  const sky = ['#2b2a52', '#47366a', '#7a4a78', '#b85f73', '#e9826a', '#f7ae6b'];
  paintOnce(k, 'sky-sunset', () => paintSky(width, SEA_TOP + 2, sky));
  paintOnce(k, 'sand', () => paintSoil(H - GROUND_Y, ['#ecd09a', '#e2c188', '#cfa870', '#b48d5b'], ['#f8e2b0'], '#d8b67c', 'sand'));
  const clouds = Array.from({ length: 6 }, () => ({ x: rnd() * width, y: 20 + rnd() * 50, w: 20 + rnd() * 30, s: 2 + rnd() * 3 }));
  const stars = Array.from({ length: 24 }, () => ({ x: rnd() * width, y: rnd() * 40, p: rnd() * 6 }));
  const shells = Array.from({ length: 10 }, () => ({ x: shoreX + 6 + rnd() * (width - shoreX - 12), y: GROUND_Y + 3 + rnd() * 20, c: rnd() < 0.5 ? '#ffd1e3' : '#f6f1dc' }));
  const palms = [{ x: shoreX + 46, h: 70, lean: -1 }, { x: shoreX + 88, h: 60, lean: 1 }, { x: width - 26, h: 76, lean: -1 }];
  k.add([k.z(Z.sky), {
    draw() {
      const t = k.time();
      k.drawSprite({ sprite: 'sky-sunset', pos: k.vec2(0, 0) });
      for (const s of stars) {
        const on = 0.5 + 0.5 * Math.sin(t * 1.3 + s.p);
        k.drawRect({ pos: k.vec2(Math.round(s.x), Math.round(s.y)), width: 1, height: 1, color: col('#fff6d6'), opacity: on * 0.8 });
      }
      // The sun, half set behind the far sea, with its glow and its stripe on the water.
      drawGlow(k, k.vec2(70, GROUND_Y - 26), 56, '#ffcf6b', 0.5);
      k.drawCircle({ pos: k.vec2(70, GROUND_Y - 26), radius: 18, color: col('#ffd98a') });
      for (const c of clouds) {
        const x = ((c.x + t * c.s) % (width + 60)) - 30;
        k.drawEllipse({ pos: k.vec2(Math.round(x), c.y), radiusX: c.w / 2, radiusY: 3, color: col('#f7b6a0'), opacity: 0.7 });
        k.drawEllipse({ pos: k.vec2(Math.round(x) + 4, c.y - 2), radiusX: c.w / 3, radiusY: 2, color: col('#ffd6c2'), opacity: 0.7 });
      }
      // The far sea behind the island.
      for (let y = SEA_TOP; y < H; y += 1) k.drawRect({ pos: k.vec2(-10, y), width: width + 20, height: 1, color: col(seaColor(y)) });
      for (let x = -10; x < width + 10; x += 3) {
        k.drawRect({ pos: k.vec2(x, SEA_TOP + Math.round(Math.sin(t + x * 0.2))), width: 2, height: 1, color: col('#f7ae6b'), opacity: 0.5 });
      }
      for (let y = SEA_TOP + 9; y < WATER_LINE; y += 7) {
        for (let x = -10 + (y % 6); x < width + 10; x += 6) {
          k.drawRect({ pos: k.vec2(x, y + Math.round(Math.sin(t + x * 0.2 + y))), width: 2, height: 1, color: col('#f7ae6b'), opacity: 0.3 });
        }
      }
      for (let i = 0; i < 6; i++) {
        k.drawRect({ pos: k.vec2(56 + Math.round(Math.sin(t * 1.5 + i) * 3), GROUND_Y - 22 + i * 5), width: 28 - i * 3, height: 1, color: col('#ffd98a'), opacity: 0.6 });
      }
    },
  }]);
  k.add([k.z(Z.floor), {
    draw() {
      const t = k.time();
      // Palm trees: a curved trunk and fronds that sway.
      for (const p of palms) {
        for (let i = 0; i < p.h; i += 3) {
          const bend = p.lean * Math.pow(i / p.h, 2) * 14;
          k.drawRect({ pos: k.vec2(Math.round(p.x + bend), GROUND_Y - i - 3), width: 4, height: 3, color: col(i % 6 ? '#8a5a35' : '#6e4527') });
        }
        const top = k.vec2(p.x + p.lean * 14 + 2, GROUND_Y - p.h);
        for (let f = 0; f < 6; f++) {
          const a = (f / 6) * Math.PI * 2 + Math.sin(t * 1.2 + f) * 0.08;
          const len = 16 + (f % 2) * 4;
          for (let s = 0; s < len; s += 2) {
            const droop = (s * s) / 40;
            k.drawRect({ pos: k.vec2(Math.round(top.x + Math.cos(a) * s), Math.round(top.y + Math.sin(a) * s * 0.4 + droop)), width: 2, height: 2, color: col(s % 4 ? '#3f9a4c' : '#5fb760') });
          }
        }
        k.drawCircle({ pos: top.add(-2, 3), radius: 2, color: col('#6e4527') });
        k.drawCircle({ pos: top.add(2, 4), radius: 2, color: col('#6e4527') });
      }
      // Sand.
      drawStrip(k, 'sand', GROUND_Y, { from: shoreX });
      // The wet edge where the shore meets the sea.
      for (let y = GROUND_Y; y < H; y++) {
        k.drawRect({ pos: k.vec2(shoreX - 2 + Math.round((y - GROUND_Y) * 0.3), y), width: 3, height: 1, color: col('#c9a86e') });
      }
      for (const s of shells) k.drawRect({ pos: k.vec2(Math.round(s.x), Math.round(s.y)), width: 2, height: 1, color: col(s.c) });
    },
  }]);
}

// The island's pit lies just in front of the path you walk on. It is drawn in two parts, so that
// whoever climbs in goes down between them: the opening behind, and the sand in front of it.
const PIT = { y: GROUND_Y + 5, ry: 4 };
const pitColumns = (t) => {
  const r = t.w / 2;
  return Array.from({ length: t.w }, (_, i) => ({ x: t.x + i, half: Math.max(1, Math.round(PIT.ry * Math.sqrt(1 - ((i + 0.5 - r) / r) ** 2))) }));
};
export function drawPit(k, t) {
  const col = (h) => k.Color.fromHex(h);
  const bar = (x, y, h, c) => k.drawRect({ pos: k.vec2(x, y), width: 1, height: h, color: col(c) });
  for (const { x, half } of pitColumns(t)) {
    const top = PIT.y - half;
    bar(x, top, half * 2, '#120a06');
    bar(x, top, 1, '#8a6238'); // the far wall, lit at its rim
    if (half > 2) bar(x, top + 1, 2, '#4a3220');
  }
}
export function drawPitFront(k, t) {
  const col = (h) => k.Color.fromHex(h);
  const h = H - GROUND_Y;
  // The same sand as around it, from the near rim down, so it hides whoever is inside.
  for (const { x, half } of pitColumns(t)) {
    const from = PIT.y + half - GROUND_Y;
    k.drawSprite({ sprite: 'sand', pos: k.vec2(x, GROUND_Y + from), quad: k.quad((x % TILE) / TILE, from / h, 1 / TILE, 1 - from / h) });
    k.drawRect({ pos: k.vec2(x, GROUND_Y + from), width: 1, height: 1, color: col('#f8e2b0') });
  }
  // The heap of dug sand, right of the pit.
  const y = PIT.y;
  const hx = t.x + t.w + 2;
  [[4, 6], [2, 10], [1, 13], [0, 15]].forEach(([dx, w], i) => {
    k.drawRect({ pos: k.vec2(hx + dx, y - 3 + i), width: w, height: 1, color: col(['#f8e2b0', '#f0d8a4', '#e2c188', '#cfa870'][i]) });
  });
  // The shovel stuck in it: grip, wooden handle, metal blade.
  const sx = hx + 7;
  k.drawRect({ pos: k.vec2(sx - 2, y - 22), width: 6, height: 2, color: col(WOOD.dark) });
  k.drawRect({ pos: k.vec2(sx, y - 20), width: 2, height: 14, color: col(WOOD.mid) });
  k.drawRect({ pos: k.vec2(sx, y - 20), width: 1, height: 14, color: col(WOOD.light) });
  k.drawRect({ pos: k.vec2(sx - 2, y - 7), width: 6, height: 5, color: col('#9aa6ad') });
  k.drawRect({ pos: k.vec2(sx - 2, y - 7), width: 6, height: 1, color: col('#d6dde0') });
  k.drawRect({ pos: k.vec2(sx - 3, y - 2), width: 8, height: 1, color: col('#f0d8a4') });
}

// The burrow under the island: a dark, spooky cave. Rough rock with stalactites, torches on the
// walls, mist on the floor, the light falling through the hole in the roof at `shaftX`, and its
// beings: bats that fly off when you walk under them, eyes in the cracks that shut when you come
// near, and a spider on a thread. `playerX()` gives where you are; `onStartle` runs when a bat
// takes off. Returns the bats, for the tests.
export function addBurrow(k, { width, shaftX, playerX, onStartle }) {
  const col = (h) => k.Color.fromHex(h);
  const rnd = seeded('burrow');
  const ROOF = 8;
  const roots = Array.from({ length: 6 }, () => ({ x: 50 + rnd() * (width - 60), len: 8 + rnd() * 18, p: rnd() * 6 }));
  const stones = Array.from({ length: 30 }, () => ({ x: rnd() * width, y: 16 + rnd() * (GROUND_Y - 26), w: 2 + Math.round(rnd() * 4), c: rnd() < 0.5 ? '#2a2030' : '#352838' }));
  const drips = Array.from({ length: 12 }, () => ({ x: 46 + rnd() * (width - 50), len: 4 + Math.round(rnd() * 12), w: 3 + Math.round(rnd() * 3) }));
  const mounds = [[-6, 10], [60, 5], [width - 26, 9], [width - 4, 13]].map(([x, h]) => ({ x, h }));
  const cracks = [{ x: 70, y: 84 }, { x: 146, y: 58 }, { x: 252, y: 42 }, { x: 306, y: 92 }].map((c, i) => ({ ...c, p: i * 1.3 }));
  const torches = [110, 174, 238]; // between the niches
  const bats = [110, 182, 300].map((x) => makeBat(x, ROOF + 4));
  const mist = Array.from({ length: 7 }, () => ({ x: rnd() * width, w: 30 + rnd() * 40, s: 3 + rnd() * 4 }));
  const drops = drips.slice(0, 4).map((d, i) => ({ d, t: i * 1.7 }));
  const bands = ['#0b0910', '#100c15', '#15101a', '#1a1420', '#1f1824'];

  paintOnce(k, 'burrow-floor', () => paintSoil(H - GROUND_Y, ['#2a2030', '#1f1824', '#17131c', '#13201c'], ['#5a4a5e', '#3d3142'], '#3d3146', 'burrow'));
  paintOnce(k, 'sky-burrow', () => paintSky(width, GROUND_Y, bands));

  // Back wall, cracks with eyes, torch light, the shaft of daylight.
  k.add([k.z(Z.sky), {
    draw() {
      const t = k.time();
      k.drawSprite({ sprite: 'sky-burrow', pos: k.vec2(0, 0) });
      for (const s of stones) k.drawRect({ pos: k.vec2(Math.round(s.x), Math.round(s.y)), width: s.w, height: 2, color: col(s.c) });
      for (const m of mounds) {
        for (let y = 0; y < m.h * 2; y += 2) {
          const w = Math.round((m.h * 2 - y) * 1.2);
          k.drawRect({ pos: k.vec2(m.x + 12 - w / 2, GROUND_Y - y - 2), width: w, height: 2, color: col('#241c2a') });
        }
      }
      const px = playerX();
      for (const c of cracks) {
        // A jagged crack in the rock.
        k.drawRect({ pos: k.vec2(c.x - 5, c.y - 1), width: 11, height: 3, color: col('#050307') });
        k.drawRect({ pos: k.vec2(c.x - 3, c.y - 3), width: 4, height: 2, color: col('#050307') });
        k.drawRect({ pos: k.vec2(c.x + 1, c.y + 2), width: 3, height: 2, color: col('#050307') });
        k.drawRect({ pos: k.vec2(c.x - 7, c.y + 1), width: 2, height: 1, color: col('#050307') });
        if (eyesOpen(c, px, t)) {
          k.drawRect({ pos: k.vec2(c.x - 2, c.y), width: 1, height: 1, color: col('#e8ff80') });
          k.drawRect({ pos: k.vec2(c.x + 2, c.y), width: 1, height: 1, color: col('#e8ff80') });
        }
      }
      for (const x of torches) {
        const f = Math.sin(t * 11 + x) * 1.5 + Math.sin(t * 17 + x * 2);
        drawGlow(k, k.vec2(x, GROUND_Y - 50), 52 + f * 2, '#ff9a4a', 0.4);
      }
      // Daylight widening as it falls.
      for (const [top, foot] of [[8, 20], [6, 13], [3, 7]]) {
        k.drawPolygon({ pts: [k.vec2(shaftX - top, 0), k.vec2(shaftX + top, 0), k.vec2(shaftX + foot, GROUND_Y), k.vec2(shaftX - foot, GROUND_Y)], color: col('#ffdf9a'), opacity: 0.09 });
      }
      for (let i = 0; i < 6; i++) {
        const dy = (t * 8 + i * 27) % GROUND_Y;
        k.drawRect({ pos: k.vec2(Math.round(shaftX - 5 + ((i * 7) % 11)), Math.round(dy)), width: 1, height: 1, color: col('#fff6d6'), opacity: 0.6 });
      }
    },
  }]);

  // The roof with its stalactites and roots, the floor, the torches, the spider and the bats.
  k.add([k.z(Z.cave), {
    update() {
      const px = playerX();
      for (const b of bats) if (stepBat(b, k.dt(), px)) onStartle?.();
    },
    draw() {
      const t = k.time();
      k.drawRect({ pos: k.vec2(-10, 0), width: width + 20, height: ROOF, color: col('#07050a') });
      k.drawRect({ pos: k.vec2(shaftX - 9, 0), width: 18, height: ROOF, color: col('#f7ae6b') });
      for (const [dx, h] of [[-9, 6], [-8, 3], [-6, 2], [5, 2], [7, 4], [8, 7]]) k.drawRect({ pos: k.vec2(shaftX + dx, 0), width: 1 + (dx & 1), height: h, color: col('#07050a') });
      for (const d of drips) {
        for (let y = 0; y < d.len; y += 2) {
          const w = Math.max(1, Math.round(d.w * (1 - y / d.len)));
          k.drawRect({ pos: k.vec2(Math.round(d.x - w / 2), ROOF + y), width: w, height: 2, color: col(y === 0 ? '#2a2030' : '#1c1622') });
        }
      }
      // A drop of water falls from a stalactite now and then.
      for (const o of drops) {
        const p = (t + o.t) % 5;
        if (p < 1) k.drawRect({ pos: k.vec2(Math.round(o.d.x), Math.round(ROOF + o.d.len + p * p * (GROUND_Y - ROOF - o.d.len))), width: 1, height: 2, color: col('#9fd8f0'), opacity: 0.7 });
      }
      for (const r of roots) {
        for (let y = ROOF; y < ROOF + r.len; y += 2) {
          k.drawRect({ pos: k.vec2(Math.round(r.x + Math.sin(y * 0.3 + r.p + t * 0.6)), y), width: 1, height: 2, color: col('#4a3020') });
        }
      }
      // The spider lets itself down and climbs back up its thread.
      const sy = ROOF + 22 + Math.round(Math.sin(t * 0.7) * 14);
      k.drawRect({ pos: k.vec2(222, ROOF), width: 1, height: sy - ROOF, color: col('#c8c0d8'), opacity: 0.4 });
      k.drawRect({ pos: k.vec2(220, sy), width: 5, height: 3, color: col('#4a3a54') });
      for (const [lx, ly] of [[218, sy], [226, sy], [218, sy + 2], [226, sy + 2]]) k.drawRect({ pos: k.vec2(lx, ly + (Math.floor(t * 4) % 2)), width: 1, height: 1, color: col('#4a3a54') });
      k.drawRect({ pos: k.vec2(221, sy + 1), width: 1, height: 1, color: col('#ff5a5a') });
      k.drawRect({ pos: k.vec2(223, sy + 1), width: 1, height: 1, color: col('#ff5a5a') });
      // The floor: packed dark earth, a little sand under the shaft.
      drawStrip(k, 'burrow-floor', GROUND_Y);
      k.drawEllipse({ pos: k.vec2(shaftX, GROUND_Y), radiusX: 14, radiusY: 3, color: col('#c9a86e') });
      for (const x of torches) {
        const y = GROUND_Y - 46;
        const f = Math.floor(t * 10 + x) % 3;
        k.drawRect({ pos: k.vec2(x - 3, y + 8), width: 7, height: 2, color: col('#3a3440') });
        k.drawRect({ pos: k.vec2(x - 1, y + 2), width: 3, height: 9, color: col(WOOD.dark) });
        k.drawRect({ pos: k.vec2(x - 2, y - 3 - f), width: 5, height: 5 + f, color: col('#ff7a2a') });
        k.drawRect({ pos: k.vec2(x - 1, y - 2 - f), width: 3, height: 4 + f, color: col('#ffc04a') });
        k.drawRect({ pos: k.vec2(x, y - (f === 1 ? 1 : 0)), width: 1, height: 2, color: col('#fff2b0') });
        const e = (t * 0.9 + x * 0.01) % 1;
        k.drawRect({ pos: k.vec2(Math.round(x + Math.sin(e * 9 + x) * 3), Math.round(y - 6 - e * 26)), width: 1, height: 1, color: col('#ffb060'), opacity: 1 - e });
      }
      for (const b of bats) {
        const x = Math.round(b.x);
        const y = Math.round(b.y);
        if (!b.flying) {
          // Hanging upside down, wings folded.
          k.drawRect({ pos: k.vec2(x - 1, y - 4), width: 3, height: 6, color: col('#3e3048') });
          k.drawRect({ pos: k.vec2(x - 2, y - 3), width: 5, height: 3, color: col('#3e3048') });
          k.drawRect({ pos: k.vec2(x - 1, y + 1), width: 1, height: 1, color: col('#ff5a5a') });
          k.drawRect({ pos: k.vec2(x + 1, y + 1), width: 1, height: 1, color: col('#ff5a5a') });
        } else {
          const up = Math.floor(t * 16) % 2 === 0;
          k.drawRect({ pos: k.vec2(x - 1, y - 1), width: 3, height: 3, color: col('#3e3048') });
          k.drawRect({ pos: k.vec2(x - 5, y + (up ? -2 : 1)), width: 4, height: 2, color: col('#3e3048') });
          k.drawRect({ pos: k.vec2(x + 2, y + (up ? -2 : 1)), width: 4, height: 2, color: col('#3e3048') });
          k.drawRect({ pos: k.vec2(x - 1, y), width: 1, height: 1, color: col('#ff5a5a') });
          k.drawRect({ pos: k.vec2(x + 1, y), width: 1, height: 1, color: col('#ff5a5a') });
        }
      }
    },
  }]);

  // Low mist drifting over the floor, in front of you.
  k.add([k.z(Z.effect), {
    draw() {
      const t = k.time();
      for (const m of mist) {
        const x = ((m.x + t * m.s) % (width + 80)) - 40;
        k.drawEllipse({ pos: k.vec2(x, GROUND_Y - 2), radiusX: m.w / 2, radiusY: 4, color: col('#b8a8d8'), opacity: 0.07 });
      }
    },
  }]);
  return { bats };
}

