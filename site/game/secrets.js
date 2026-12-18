// Scenery for the pond at the hub's right end and the secret island: the jetty and water, the
// boats, the island's sunset shore, the treasure chest and the signpost.
import { GROUND_Y, H } from './world.js';
import { seeded } from './scenery.js';

const WATER = { deep: '#1f5d73', mid: '#2f7f92', light: '#7fd0d6', foam: '#e6fbf7' };
const WOOD = { mid: '#a8703f', dark: '#6e4527', light: '#d39a5c' };
export const WATER_LINE = GROUND_Y + 7; // the water surface, a little below the jetty and the shore

// Leafy bushes over a box. `rustle` (0..1) shakes them; `front` draws only the lower leaves, which
// cover the walker, so stepping in looks like going into the bushes.
export function drawBush(k, t, { rustle = 0, front = false, seed = 'bush' }) {
  const col = (h) => k.Color.fromHex(h);
  const rnd = seeded(seed + t.x);
  const time = k.time();
  if (!front) {
    // Warm light through a gap in the leaves: something lies beyond.
    const o = 0.1 + 0.06 * Math.sin(time * 1.8);
    k.drawEllipse({ pos: k.vec2(t.x + t.w * 0.6, t.y + t.h * 0.55), radiusX: 8, radiusY: 10, color: col('#fff3b0'), opacity: o });
  }
  const n = front ? Math.round(t.w / 4) : Math.round(t.w / 2.2);
  for (let i = 0; i < n; i++) {
    const x = t.x + rnd() * t.w;
    const y = t.y + (front ? t.h * 0.35 : 0) + rnd() * t.h * (front ? 0.65 : 0.9);
    const r = 4 + rnd() * 5;
    const sx = Math.sin(time * 30 + i) * rustle * 1.5;
    const shade = rnd();
    k.drawCircle({ pos: k.vec2(Math.round(x + sx), Math.round(y)), radius: r, color: col(shade < 0.4 ? '#2f7d55' : shade < 0.8 ? '#3f9a4c' : '#5fb760') });
    if (rnd() < 0.3) k.drawRect({ pos: k.vec2(Math.round(x + sx) - 1, Math.round(y - r * 0.6)), width: 2, height: 1, color: col('#7fd16a') });
    if (!front && rnd() < 0.2) k.drawRect({ pos: k.vec2(Math.round(x + sx), Math.round(y)), width: 2, height: 2, color: col(rnd() < 0.5 ? '#ff8fb8' : '#ffe066') });
  }
}

// A signpost for one link: a post and a board with the link's mark. `nod` (0..1) tips the board
// when it is used.
export function drawLinkSign(k, t, nod = 0) {
  const col = (h) => k.Color.fromHex(h);
  const cx = t.x + t.w / 2;
  const tip = Math.round(Math.sin(nod * Math.PI) * -3);
  k.drawRect({ pos: k.vec2(cx - 1, GROUND_Y - 16), width: 3, height: 16, color: col(WOOD.dark) });
  k.drawRect({ pos: k.vec2(cx - 8, GROUND_Y - 25 + tip), width: 16, height: 12, color: col(WOOD.mid) });
  k.drawRect({ pos: k.vec2(cx - 8, GROUND_Y - 25 + tip), width: 16, height: 1, color: col(WOOD.light) });
  k.drawRect({ pos: k.vec2(cx - 8, GROUND_Y - 14 + tip), width: 16, height: 1, color: col(WOOD.dark) });
  k.drawSprite({ sprite: `glyph-${t.link}`, pos: k.vec2(cx - 3, GROUND_Y - 23 + tip) });
}

// Water from x0 to x1: bands, a moving shine and small ripples. Drawn under the boats.
export function addWater(k, { x0, x1, seed, sunset = false }) {
  const col = (h) => k.Color.fromHex(h);
  const rnd = seeded(seed + 'water');
  const glints = Array.from({ length: Math.ceil((x1 - x0) / 10) }, () => ({ x: x0 + rnd() * (x1 - x0), y: WATER_LINE + 3 + rnd() * (H - WATER_LINE - 4), p: rnd() * 6 }));
  const pads = sunset ? [] : Array.from({ length: Math.ceil((x1 - x0) / 40) }, () => ({ x: x0 + 10 + rnd() * (x1 - x0 - 20), p: rnd() * 6 }));
  k.add([k.z(-2), {
    draw() {
      const t = k.time();
      k.drawRect({ pos: k.vec2(x0, WATER_LINE), width: x1 - x0, height: H - WATER_LINE, color: col(WATER.deep) });
      k.drawRect({ pos: k.vec2(x0, WATER_LINE), width: x1 - x0, height: 6, color: col(WATER.mid) });
      if (sunset) k.drawRect({ pos: k.vec2(x0, WATER_LINE + 1), width: x1 - x0, height: 2, color: col('#ffb36b'), opacity: 0.35 });
      for (let x = x0; x < x1; x += 2) {
        const dy = Math.round(Math.sin(t * 2 + x * 0.25));
        k.drawRect({ pos: k.vec2(x, WATER_LINE + dy), width: 2, height: 1, color: col(WATER.light) });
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
export function addFish(k, { x0, x1 }) {
  const col = (h) => k.Color.fromHex(h);
  k.loop(3.2, () => {
    if (Math.random() < 0.4) return;
    const x = x0 + 10 + Math.random() * (x1 - x0 - 20);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const f = { t: 0 };
    const o = k.add([k.z(-1), {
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
    });
  });
}

export function splashRing(k, pos) {
  const col = (h) => k.Color.fromHex(h);
  const r = { v: 1, o: 0.9 };
  const o = k.add([k.z(-1), { draw() { k.drawEllipse({ pos, radiusX: r.v * 2, radiusY: r.v * 0.6, fill: false, outline: { width: 1, color: col(WATER.foam) }, opacity: r.o }); } }]);
  k.tween(0, 1, 0.6, (p) => { r.v = 1 + p * 5; r.o = 0.9 * (1 - p); }, k.easings.easeOutQuad).onEnd(() => o.destroy());
}

// The wooden jetty from x0 to x1, level with the grass, on posts down into the water.
export function addJetty(k, { x0, x1 }) {
  const col = (h) => k.Color.fromHex(h);
  k.add([k.z(-1), {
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
  const clouds = Array.from({ length: 6 }, () => ({ x: rnd() * width, y: 20 + rnd() * 50, w: 20 + rnd() * 30, s: 2 + rnd() * 3 }));
  const stars = Array.from({ length: 24 }, () => ({ x: rnd() * width, y: rnd() * 40, p: rnd() * 6 }));
  const shells = Array.from({ length: 10 }, () => ({ x: shoreX + 6 + rnd() * (width - shoreX - 12), y: GROUND_Y + 3 + rnd() * 20, c: rnd() < 0.5 ? '#ffd1e3' : '#f6f1dc' }));
  const palms = [{ x: shoreX + 46, h: 70, lean: -1 }, { x: shoreX + 120, h: 60, lean: 1 }, { x: width - 26, h: 76, lean: -1 }];
  k.add([k.z(-100), {
    draw() {
      const t = k.time();
      const band = Math.ceil(GROUND_Y / sky.length);
      sky.forEach((c, i) => k.drawRect({ pos: k.vec2(-10, i * band), width: width + 20, height: band + 1, color: col(c) }));
      for (const s of stars) {
        const on = 0.5 + 0.5 * Math.sin(t * 1.3 + s.p);
        k.drawRect({ pos: k.vec2(Math.round(s.x), Math.round(s.y)), width: 1, height: 1, color: col('#fff6d6'), opacity: on * 0.8 });
      }
      // The sun, half set behind the far sea, with its glow and its stripe on the water.
      k.drawCircle({ pos: k.vec2(70, GROUND_Y - 26), radius: 34, color: col('#ffcf6b'), opacity: 0.12 });
      k.drawCircle({ pos: k.vec2(70, GROUND_Y - 26), radius: 18, color: col('#ffd98a') });
      for (const c of clouds) {
        const x = ((c.x + t * c.s) % (width + 60)) - 30;
        k.drawEllipse({ pos: k.vec2(Math.round(x), c.y), radiusX: c.w / 2, radiusY: 3, color: col('#f7b6a0'), opacity: 0.7 });
        k.drawEllipse({ pos: k.vec2(Math.round(x) + 4, c.y - 2), radiusX: c.w / 3, radiusY: 2, color: col('#ffd6c2'), opacity: 0.7 });
      }
      // The far sea behind the island.
      k.drawRect({ pos: k.vec2(-10, GROUND_Y - 26), width: width + 20, height: 30, color: col('#3c6f8c') });
      for (let x = -10; x < width + 10; x += 3) {
        k.drawRect({ pos: k.vec2(x, GROUND_Y - 26 + Math.round(Math.sin(t + x * 0.2))), width: 2, height: 1, color: col('#f7ae6b'), opacity: 0.5 });
      }
      for (let i = 0; i < 6; i++) {
        k.drawRect({ pos: k.vec2(56 + Math.round(Math.sin(t * 1.5 + i) * 3), GROUND_Y - 22 + i * 5), width: 28 - i * 3, height: 1, color: col('#ffd98a'), opacity: 0.6 });
      }
    },
  }]);
  k.add([k.z(-50), {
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
      for (let x = shoreX; x < width + 10; x++) {
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(x % 7 < 4 ? '#e9c98f' : '#dcb878') });
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 1, color: col('#f8e2b0') });
      }
      // The wet edge where the shore meets the sea.
      for (let y = GROUND_Y; y < H; y++) {
        k.drawRect({ pos: k.vec2(shoreX - 2 + Math.round((y - GROUND_Y) * 0.3), y), width: 3, height: 1, color: col('#c9a86e') });
      }
      for (const s of shells) k.drawRect({ pos: k.vec2(Math.round(s.x), Math.round(s.y)), width: 2, height: 1, color: col(s.c) });
    },
  }]);
}

// A wooden treasure chest; `open` (0..1) lifts the lid and lets the light out.
export function drawChest(k, t, open) {
  const col = (h) => k.Color.fromHex(h);
  const x = t.x;
  const y = GROUND_Y - 10;
  if (open > 0) {
    k.drawCircle({ pos: k.vec2(x + 9, y - 2), radius: 6 + open * 14, color: col('#ffe066'), opacity: 0.18 * open });
  } else {
    k.drawCircle({ pos: k.vec2(x + 9, y + 2), radius: 12 + Math.sin(k.time() * 2) * 2, color: col('#ffe066'), opacity: 0.08 });
  }
  k.drawRect({ pos: k.vec2(x, y), width: 18, height: 10, color: col(WOOD.mid) });
  k.drawRect({ pos: k.vec2(x, y), width: 18, height: 1, color: col(WOOD.light) });
  k.drawRect({ pos: k.vec2(x + 3, y), width: 2, height: 10, color: col('#9a6b35') });
  k.drawRect({ pos: k.vec2(x + 13, y), width: 2, height: 10, color: col('#9a6b35') });
  const lid = Math.round(open * 6);
  k.drawRect({ pos: k.vec2(x - 1, y - 5 - lid), width: 20, height: 5, color: col(WOOD.dark) });
  k.drawRect({ pos: k.vec2(x - 1, y - 5 - lid), width: 20, height: 1, color: col(WOOD.light) });
  k.drawRect({ pos: k.vec2(x + 8, y - 2 - lid), width: 3, height: 3, color: col('#e0b060') });
  if (open > 0.5) k.drawRect({ pos: k.vec2(x + 2, y - 1), width: 14, height: 2, color: col('#ffe066') });
}

// A small signpost with a painted name.
export function drawSignpost(k, t) {
  const col = (h) => k.Color.fromHex(h);
  const cx = t.x + t.w / 2;
  k.drawRect({ pos: k.vec2(cx - 1, GROUND_Y - 20), width: 3, height: 20, color: col(WOOD.dark) });
  k.drawRect({ pos: k.vec2(cx - 10, GROUND_Y - 24), width: 20, height: 9, color: col(WOOD.mid) });
  k.drawRect({ pos: k.vec2(cx - 10, GROUND_Y - 24), width: 20, height: 1, color: col(WOOD.light) });
  for (let i = 0; i < 3; i++) k.drawRect({ pos: k.vec2(cx - 7 + i * 5, GROUND_Y - 21), width: 3, height: 1, color: col('#f6e6b8') });
  k.drawRect({ pos: k.vec2(cx - 6, GROUND_Y - 18), width: 12, height: 1, color: col('#f6e6b8') });
}
