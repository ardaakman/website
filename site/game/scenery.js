// Garden scenery: sky bands, sunbeams, leaf canopy, grassy floor, fireflies, butterflies, petals.
// Everything is drawn at the 320x180 logical size, so it comes out pixelated.
import { GROUND_Y, CEILING_Y, H } from './world.js';
import { Z } from './layers.js';
import { TILE, seeded, paintSky, paintLeaves, paintSoil } from './paint.js';

const TOP = CEILING_Y - 10; // where hanging things are tied, up behind the canopy

// The palette. Air gets in between: the far trees sit close to the sky's colour, and each layer
// nearer to you is darker and greener, so the people on the path stand out.
// Foliage and soil rows run from shade to light, and from the surface down.
const C = {
  sky: ['#1f4f52', '#2f6f67', '#4f947c', '#86b98c', '#c4d79a'],
  far: ['#3d7a6b', '#478873', '#58997c', '#74ae86'],
  mid: ['#1c4f43', '#25604d', '#327454', '#4b8f5c'],
  canopy: ['#0f2c28', '#184538', '#286545', '#56a052'],
  soil: ['#40382b', '#302e26', '#212720', '#13201c'],
  stone: '#4d4a3c',
  grass: '#8ad06c',
  grass2: '#3f9a4c',
  vine: '#3f9a4c',
  vineLeaf: '#7fd16a',
  near: '#0d1b18',
  front: ['#0d1b18', '#10231e', '#152e26', '#1d3d30'],
  beam: '#fff3b0',
  flowers: ['#ff8fb8', '#ffe066', '#f6f1dc', '#9fdcff', '#ffb36b'],
  mushStem: '#e9dcc0',
  mushCap: '#ff9a5c',
  fog: '#e2f5d6',
  firefly: '#f4ffa8',
  petals: ['#ff8fb8', '#ffd1e3', '#9fd36a', '#ffe066'],
  plank: '#a8703f',
  plankDark: '#6e4527',
  plankLight: '#d39a5c',
};
// Up on the walkway the air is brighter.
const TREETOP = { sky: ['#2b7086', '#4797a0', '#7fbfae', '#b9dbb0', '#e7ebb9'], far: ['#4b9385', '#589f8b', '#6cae91', '#8bc19a'] };
// The blog room, down the lift, is the garden by moonlight: the same shapes in night blues.
const MOONLIT = {
  sky: ['#0c1730', '#14254a', '#213d66', '#365983', '#577d9c'],
  far: ['#203f68', '#294c76', '#345b84', '#467296'],
  mid: ['#132944', '#193654', '#224665', '#2f5e7c'],
  canopy: ['#081222', '#0f253b', '#1a3d58', '#3d7a96'],
  soil: ['#2b2c42', '#202338', '#171c2c', '#111a22'],
  stone: '#3a3d58',
  grass: '#6fc8c4', grass2: '#348a8c', vine: '#357896', vineLeaf: '#7fc8e0', near: '#070f1c', front: ['#070f1c', '#0a1626', '#0f1f33', '#172d45'],
  beam: '#cfe6ff', fog: '#bcd4f0',
  flowers: ['#c8b4ff', '#9fdcff', '#f6f1dc', '#ff8fb8'], mushCap: '#7fe0ff',
};
// After 18:00 on the visitor's clock (see fit.js): low sun behind the trees.
const EVENING = {
  sky: ['#2c2a55', '#574176', '#9c5d7c', '#dd9278', '#f7cf94'],
  far: ['#6a4d70', '#7b5774', '#936676', '#b57f7c'],
  mid: ['#2d2f4a', '#363c50', '#434c54', '#5f6852'],
  canopy: ['#161a30', '#202c44', '#2d464c', '#647c49'],
  grass: '#a3bf62', grass2: '#5c8450', vine: '#5c8450', vineLeaf: '#a3bf62',
  beam: '#ffd29a', fog: '#ffd9c0', near: '#0f1620', front: ['#0f1620', '#141e2a', '#1b2935', '#263a41'],
};
export const evening = () => globalThis.gardenTime === 'evening';
const themeName = (room) => (room === 'blog' ? 'moonlit' : evening() ? 'evening' : room === 'socials' ? 'treetop' : 'garden');
// The colours of a room's garden.
export function caveTheme(room) {
  return { ...C, ...{ moonlit: MOONLIT, treetop: TREETOP, evening: EVENING, garden: {} }[themeName(room)] };
}

export function loadPixels(k, name, { w, h, data }, options) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0);
  k.loadSprite(name, c, options);
}
const painted = new Set();
// Paint a sprite the first time a room needs it.
export function paintOnce(k, name, paint) {
  if (!painted.has(name)) { painted.add(name); loadPixels(k, name, paint()); }
  return name;
}
// Draw a repeating strip across the view, from world x `from` up to `to`. `drift` is how much of the
// camera's movement the strip follows: 0 stands with the ground, 1 stays with the view.
export function drawStrip(k, sprite, y, { drift = 0, from = -Infinity, to = Infinity } = {}) {
  const cam = k.getCamPos().x - 160;
  const L = Math.max(cam - 4, from);
  const R = Math.min(cam + 324, to);
  const origin = cam * drift;
  let x = L;
  while (x < R) {
    const u = (((x - origin) % TILE) + TILE) % TILE;
    const w = Math.min(TILE - u, R - x);
    k.drawSprite({ sprite, pos: k.vec2(x, y), quad: k.quad(u / TILE, 0, w / TILE, 1) });
    x += w;
  }
}
export function drawGlow(k, pos, radius, color, opacity) {
  k.drawSprite({ sprite: radius > 30 ? 'glow-big' : 'glow', pos, anchor: 'center', width: radius * 2, height: radius * 2, color: k.Color.fromHex(color), opacity });
}
// A thin shadow where something touches the ground. It shrinks as that thing rises.
export function drawShadow(k, x, width, { lane = 0, height = 0 } = {}) {
  const w = Math.round(width * Math.max(0, 1 - height / 50));
  if (w < 2) return;
  k.drawRect({ pos: k.vec2(Math.round(x - w / 2), GROUND_Y + lane), width: w, height: 1, color: k.Color.fromHex('#0d1b18'), opacity: 0.45 });
}

// Gate / doorway pixel map (30 x 38): mossy stone arch with a dark opening.
// The first open row of the arch's opening in column x (5..24): lower at the sides, where the
// round top curves down. Gate bars and the light start here, so they never cover the stone.
export function gateOpeningTop(x) {
  const cx = x - 14.5;
  let y = 0;
  while (y < 15 && Math.hypot(cx, y - 15) > 10) y++;
  return y;
}

export function archMap() {
  const rows = [];
  for (let y = 0; y < 38; y++) {
    let row = '';
    for (let x = 0; x < 30; x++) {
      const cx = x - 14.5;
      const cy = y - 15;
      const r = Math.hypot(cx, cy);
      const arch = y < 15 ? r <= 14.5 : Math.abs(cx) <= 14.5;
      const hole = y < 15 ? r <= 10 : Math.abs(cx) <= 10;
      if (!arch) row += '.';
      else if (hole) row += 'k';
      else {
        const block = (Math.floor((y + (Math.abs(cx) > 12 ? 2 : 0)) / 4) + Math.floor((x + 1) / 5)) % 2;
        const seam = y % 4 === 0 || (Math.abs(cx) > 10.5 && Math.abs(cx) < 11.5);
        row += seam ? 'u' : block ? 'T' : 't';
      }
    }
    rows.push(row);
  }
  // Moss and leaves over the top of the arch, flowers here and there.
  const moss = (y, x) => {
    const ch = rows[y][x];
    if (ch === '.' || ch === 'k') return ch;
    const n = (x * 7 + y * 13) % 5;
    return n === 0 ? 'f' : n === 1 ? 'V' : 'v';
  };
  for (let y = 0; y < 8; y++) {
    rows[y] = [...rows[y]].map((ch, x) => (ch === 'k' || ch === '.' ? ch : y < 3 || (x + y) % 3 === 0 ? moss(y, x) : ch)).join('');
  }
  for (const y of [8, 11, 14, 17, 21]) {
    rows[y] = [...rows[y]].map((ch, x) => ((x === 0 || x === 29 || x === 1) && ch !== '.' ? 'V' : ch)).join('');
  }
  rows[37] = [...rows[37]].map((ch, x) => (ch !== '.' && ch !== 'k' && x % 2 === 0 ? 'v' : ch)).join('');
  return rows;
}

// Door in a tree stump (30 x 40): bark around a round-topped opening. The door leaf is drawn by
// the game on top of the opening, so it can swing.
export const DOOR_OPENING = { x: 6, w: 18, top: 9, cy: 18, r: 9 };
export function doorMap() {
  const rows = [];
  for (let y = 0; y < 40; y++) {
    let row = '';
    for (let x = 0; x < 30; x++) {
      const cx = x - 14.5;
      const outer = y < 15 ? Math.hypot(cx, y - 15) <= 14.5 : Math.abs(cx) <= 14.5;
      const hole = y < DOOR_OPENING.cy ? Math.hypot(cx, y - DOOR_OPENING.cy) <= DOOR_OPENING.r : Math.abs(cx) <= DOOR_OPENING.r;
      if (!outer) row += '.';
      else if (hole) row += 'k';
      else if (y < 4 || (y < 9 && (x * 5 + y * 3) % 4 === 0)) row += (x * 7 + y) % 6 === 0 ? 'f' : (x + y) % 2 ? 'v' : 'V';
      else if (hole === false && (y < DOOR_OPENING.cy ? Math.hypot(cx, y - DOOR_OPENING.cy) <= DOOR_OPENING.r + 1 : Math.abs(cx) <= DOOR_OPENING.r + 1)) row += 'Q';
      else row += x % 4 === 0 ? 'Q' : x % 4 === 2 ? 'N' : 'M';
    }
    rows.push(row);
  }
  rows[39] = [...rows[39]].map((ch, x) => (ch !== '.' && ch !== 'k' && x % 2 ? 'V' : ch)).join('');
  return rows;
}

const SKY_W = 324;
// The still parts of a garden theme.
function paintGarden(k, theme, C) {
  const rnd = seeded(theme);
  const clumps = (n, y0, y1, r0, r1, per) => Array.from({ length: n }, (_, i) => {
    const x = (i + rnd() * 0.8) * (TILE / n);
    const y = y0 + rnd() * (y1 - y0);
    const r = r0 + rnd() * (r1 - r0);
    // Back leaves first, then the front of the clump.
    return { x, y, r, blobs: Array.from({ length: per }, (__, j) => ({
      x: x + (rnd() - 0.5) * r * 2, y: y + (j / per - 0.5) * r + rnd() * 3, r: r * (0.5 + rnd() * 0.3),
    })) };
  });
  paintOnce(k, `sky-${theme}`, () => paintSky(SKY_W, H, C.sky, theme === 'moonlit' ? { x: 236, y: 62, r: 11, color: '#f3ecd6' } : null));
  // Far trees: every crown stands on its own trunk, with a hedge along the ground behind the path.
  paintOnce(k, `far-${theme}`, () => {
    const crowns = clumps(11, 66, 98, 17, 28, 9);
    const hedge = clumps(22, 134, 148, 12, 20, 5);
    return paintLeaves(H, [...crowns, ...hedge].flatMap((c) => c.blobs), C.far, {
      trunks: crowns.map((c) => ({ x: Math.round(c.x) - 2, w: 4 + Math.round(rnd() * 2), y0: Math.round(c.y), y1: H })),
    });
  });
  // Nearer bushes, rooted in the grass, with gaps to see the trees through.
  paintOnce(k, `mid-${theme}`, () => paintLeaves(H, clumps(8, 134, 146, 13, 24, 8).flatMap((c) => c.blobs), C.mid));
  // The leafy ceiling.
  paintOnce(k, `canopy-${theme}`, () => {
    const row = (n, y, r) => Array.from({ length: n }, (_, i) => ({ x: (i + rnd()) * (TILE / n), y: y + rnd() * 5, r: r + rnd() * 5 }));
    return paintLeaves(CEILING_Y + 8, [...row(60, 13, 8), ...row(22, 2, 8), ...row(26, 13, 8), ...row(40, 22, 6)], C.canopy, { fillAbove: 12 });
  });
  paintOnce(k, `soil-${theme}`, () => paintSoil(H - GROUND_Y, C.soil, [C.grass, C.grass, C.grass2], C.stone, theme));
  // Dark leaves along the bottom edge, nearest to you.
  paintOnce(k, `front-${theme}`, () => paintLeaves(24, clumps(9, 24, 30, 9, 15, 6).flatMap((c) => c.blobs), C.front));
}

// Back walls, canopy and floor. `gaps` are x ranges where the floor opens (the lift shaft).
// `open` ranges have no floor either, but are left for something else to fill (the pond's water).
export function addCave(k, { width, seed, gaps = [], open = [], treetop = false }) {
  const C = caveTheme(seed); // seed is the room
  const theme = themeName(seed);
  paintGarden(k, theme, C);
  const rnd = seeded(seed);
  const col = (h) => k.Color.fromHex(h);
  const inGap = (x) => [...gaps, ...open].some(([a, b]) => x >= a && x < b);

  const beams = Array.from({ length: Math.ceil(width / 90) + 1 }, () => ({ x: rnd() * (width + 80) - 40, w: 10 + rnd() * 16, phase: rnd() * 6 }));
  const vines = Array.from({ length: Math.ceil(width / 26) }, () => ({
    x: rnd() * width, len: 14 + rnd() * 30, phase: rnd() * 6, bud: rnd() < 0.5 ? C.flowers[Math.floor(rnd() * 3)] : null,
  }));
  const tufts = [];
  for (let x = 0; x < width; x += 2 + Math.floor(rnd() * 5)) tufts.push({ x, h: 1 + Math.floor(rnd() * 4), phase: rnd() * 6, near: rnd() < 0.3 });
  const flowers = Array.from({ length: Math.ceil(width / 18) }, () => ({
    x: Math.floor(rnd() * width), h: 2 + Math.floor(rnd() * 4), c: C.flowers[Math.floor(rnd() * C.flowers.length)], phase: rnd() * 6,
  }));
  const mushrooms = Array.from({ length: Math.ceil(width / 90) }, () => ({ x: Math.floor(rnd() * width), big: rnd() < 0.4 }));
  const view = () => { const L = k.getCamPos().x - 170; return (x) => x >= L && x <= L + 340; };

  k.add([k.z(Z.sky), { draw() { k.drawSprite({ sprite: `sky-${theme}`, pos: k.vec2(k.getCamPos().x - SKY_W / 2, 0) }); } }]);
  k.add([k.z(Z.far), { draw() { drawStrip(k, `far-${theme}`, 0, { drift: 0.6 }); } }]);
  k.add([k.z(Z.beams), {
    draw() {
      const t = k.time();
      const camX = k.getCamPos().x - 160;
      for (const b of beams) {
        const x = b.x + camX * 0.45;
        k.drawPolygon({
          pts: [k.vec2(x, TOP), k.vec2(x + b.w, TOP), k.vec2(x + b.w + 46, GROUND_Y), k.vec2(x + 30, GROUND_Y)],
          color: col(C.beam), opacity: 0.09 + 0.03 * Math.sin(t * 0.6 + b.phase),
        });
      }
    },
  }]);
  k.add([k.z(Z.mid), { draw() { drawStrip(k, `mid-${theme}`, 0, { drift: 0.3 }); } }]);

  k.add([k.z(Z.hanging), {
    draw() {
      const t = k.time();
      const seen = view();
      for (const v of vines) {
        if (!seen(v.x)) continue;
        const sway = Math.sin(t * 0.9 + v.phase) * 1.5;
        k.drawLine({ p1: k.vec2(v.x, TOP), p2: k.vec2(v.x + sway, TOP + v.len), width: 1, color: col(C.vine) });
        for (let y = 4; y < v.len; y += 5) {
          const lx = Math.round(v.x + (sway * y) / v.len) + ((y / 5) % 2 ? 1 : -2);
          k.drawRect({ pos: k.vec2(lx, TOP + y), width: 2, height: 1, color: col(C.vineLeaf) });
        }
        if (v.bud) k.drawRect({ pos: k.vec2(Math.round(v.x + sway) - 1, TOP + v.len), width: 2, height: 2, color: col(v.bud) });
      }
    },
  }]);
  k.add([k.z(Z.canopy), { draw() { drawStrip(k, `canopy-${theme}`, 0); } }]);
  k.add([k.z(Z.foreground), { draw() { drawStrip(k, `front-${theme}`, H - 24, { drift: -0.25 }); } }]);

  if (treetop) {
    // A plank walkway on a long branch, with open air above and below.
    const edge = gaps.length ? Math.max(...gaps.map((g) => g[1])) : -10;
    k.add([k.z(Z.floor), {
      draw() {
        const w = width + 10 - edge;
        k.drawRect({ pos: k.vec2(edge + 6, GROUND_Y + 9), width: w, height: 7, color: col('#4a2f1d') });
        k.drawRect({ pos: k.vec2(edge + 6, GROUND_Y + 9), width: w, height: 2, color: col(C.plankDark) });
        for (let x = edge + 14; x < width; x += 44) k.drawRect({ pos: k.vec2(x, GROUND_Y + 5), width: 3, height: 5, color: col('#4a2f1d') });
        k.drawRect({ pos: k.vec2(edge, GROUND_Y), width: w, height: 5, color: col(C.plank) });
        k.drawRect({ pos: k.vec2(edge, GROUND_Y), width: w, height: 1, color: col(C.plankLight) });
        k.drawRect({ pos: k.vec2(edge, GROUND_Y + 5), width: w, height: 1, color: col(C.plankDark) });
        for (let x = edge + 4; x < width + 10; x += 11) k.drawRect({ pos: k.vec2(x, GROUND_Y + 1), width: 1, height: 4, color: col(C.plankDark) });
      },
    }]);
    return;
  }

  const drawTuft = (tf, t) => {
    const lean = Math.round(Math.sin(t * 1.4 + tf.phase) * 0.7);
    k.drawRect({ pos: k.vec2(tf.x, GROUND_Y - tf.h), width: 1, height: tf.h, color: col(C.grass2) });
    k.drawRect({ pos: k.vec2(tf.x + lean, GROUND_Y - tf.h - 1), width: 1, height: 1, color: col(C.grass) });
  };
  const floorEnd = open.length ? Math.min(...open.map((o) => o[0])) : Infinity;
  k.add([k.z(Z.floor), {
    draw() {
      const t = k.time();
      const seen = view();
      drawStrip(k, `soil-${theme}`, GROUND_Y, { to: floorEnd });
      // The lift shaft: dark, darker further down.
      for (const [a, b] of gaps) {
        for (let y = 0; y < H - GROUND_Y; y += 8) k.drawRect({ pos: k.vec2(a, GROUND_Y + y), width: b - a, height: 8, color: col(C.near), opacity: 0.7 + y * 0.012 });
        k.drawRect({ pos: k.vec2(a, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(C.soil[0]) });
        k.drawRect({ pos: k.vec2(b - 1, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(C.soil[0]) });
      }
      for (const tf of tufts) if (!tf.near && seen(tf.x) && !inGap(tf.x)) drawTuft(tf, t);
      for (const m of mushrooms) {
        if (!seen(m.x) || inGap(m.x)) continue;
        const h = m.big ? 5 : 3;
        drawGlow(k, k.vec2(m.x + 1, GROUND_Y - h), 9, C.mushCap, 0.2 + 0.06 * Math.sin(t * 2 + m.x));
        k.drawRect({ pos: k.vec2(m.x, GROUND_Y - h), width: 2, height: h, color: col(C.mushStem) });
        k.drawRect({ pos: k.vec2(m.x - (m.big ? 2 : 1), GROUND_Y - h - 2), width: m.big ? 6 : 4, height: 2, color: col(C.mushCap) });
        k.drawRect({ pos: k.vec2(m.x - (m.big ? 1 : 0), GROUND_Y - h - 3), width: m.big ? 4 : 2, height: 1, color: col(C.mushCap) });
      }
      for (const f of flowers) {
        if (!seen(f.x) || inGap(f.x)) continue;
        const bob = Math.round(Math.sin(t * 1.6 + f.phase) * 0.6);
        k.drawRect({ pos: k.vec2(f.x, GROUND_Y - f.h), width: 1, height: f.h, color: col(C.grass2) });
        k.drawRect({ pos: k.vec2(f.x - 1 + bob, GROUND_Y - f.h - 1), width: 3, height: 1, color: col(f.c) });
        k.drawRect({ pos: k.vec2(f.x + bob, GROUND_Y - f.h - 2), width: 1, height: 3, color: col(f.c) });
        k.drawRect({ pos: k.vec2(f.x + bob, GROUND_Y - f.h - 1), width: 1, height: 1, color: col('#ffe066') });
      }
    },
  }]);
  // Some blades grow in front of everyone's feet.
  k.add([k.z(Z.grassNear), {
    draw() {
      const seen = view();
      for (const tf of tufts) if (tf.near && seen(tf.x) && !inGap(tf.x)) drawTuft({ ...tf, h: Math.min(tf.h, 2) }, k.time());
    },
  }]);
}

// Soft mist, fireflies, butterflies and drifting petals.
export function addAtmosphere(k, { width, seed, petals = true, misty = true }) {
  const C = caveTheme(seed);
  const rnd = seeded(seed + 'air');
  const col = (h) => k.Color.fromHex(h);
  // Mist lies between the trees and the path, never over the ground in front of it.
  const mist = Array.from({ length: Math.ceil(width / 45) }, () => ({
    x: rnd() * (width + 160) - 80, y: 126 + rnd() * 12, rx: 34 + rnd() * 30, ry: 5 + rnd() * 5, speed: 4 + rnd() * 4,
  }));
  const flies = Array.from({ length: Math.ceil(width / 14) }, () => ({
    x: rnd() * width, y: CEILING_Y + 10 + rnd() * (GROUND_Y - CEILING_Y - 14), phase: rnd() * 6, speed: 0.3 + rnd() * 0.6,
  }));
  const butterflies = Array.from({ length: Math.max(2, Math.ceil(width / 140)) }, (_, i) => ({
    x: rnd() * width, y: 70 + rnd() * 60, phase: rnd() * 6, c: ['#ffe066', '#ff8fb8', '#9fdcff'][i % 3],
  }));

  const drawFog = (list) => {
    const dt = k.dt();
    for (const f of list) {
      f.x += f.speed * dt;
      if (f.x - f.rx > width + 80) f.x = -80 - f.rx;
      k.drawEllipse({ pos: k.vec2(f.x, f.y), radiusX: f.rx, radiusY: f.ry, color: col(C.fog), opacity: 0.08 });
    }
  };

  if (misty) k.add([k.z(Z.mistBack), { draw() { drawFog(mist); } }]);
  k.add([k.z(Z.air), {
    draw() {
      const t = k.time();
      const L = k.getCamPos().x - 170;
      for (const f of flies) {
        if (f.x < L - 12 || f.x > L + 352) continue;
        const x = Math.round(f.x + Math.sin(t * f.speed + f.phase) * 10);
        const y = Math.round(f.y + Math.cos(t * f.speed * 1.3 + f.phase) * 6);
        const on = Math.max(0, Math.sin(t * 1.7 + f.phase * 3));
        if (on < 0.05) continue;
        drawGlow(k, k.vec2(x, y), 5, C.firefly, 0.45 * on);
        k.drawRect({ pos: k.vec2(x, y), width: 1, height: 1, color: col(C.firefly), opacity: on });
      }
      for (const b of butterflies) {
        b.x += (Math.sin(t * 0.5 + b.phase) * 0.35 + 0.12) * 60 * k.dt();
        if (b.x > width + 10) b.x = -10;
        const y = Math.round(b.y + Math.sin(t * 2.2 + b.phase) * 8);
        const x = Math.round(b.x);
        const open = Math.sin(t * 14 + b.phase) > 0;
        if (open) {
          k.drawRect({ pos: k.vec2(x - 2, y - 1), width: 2, height: 2, color: col(b.c) });
          k.drawRect({ pos: k.vec2(x + 1, y - 1), width: 2, height: 2, color: col(b.c) });
        } else {
          k.drawRect({ pos: k.vec2(x - 1, y - 2), width: 1, height: 2, color: col(b.c) });
          k.drawRect({ pos: k.vec2(x + 1, y - 2), width: 1, height: 2, color: col(b.c) });
        }
        k.drawRect({ pos: k.vec2(x, y - 1), width: 1, height: 2, color: col('#3b2a1e') });
      }
    },
  }]);

  // A petal or leaf drifts down from the canopy now and then.
  if (petals) k.loop(0.5, () => {
    const x = rnd() * width;
    const c = C.petals[Math.floor(rnd() * C.petals.length)];
    const phase = rnd() * 6;
    k.add([
      k.rect(rnd() < 0.5 ? 2 : 1, 1), k.pos(x, TOP + 4), k.color(col(c)), k.opacity(0.9),
      k.lifespan(4.5, { fade: 1 }), k.z(Z.petal),
      { update() { this.pos.y += 14 * k.dt(); this.pos.x += Math.sin(k.time() * 2 + phase) * 10 * k.dt(); } },
    ]);
  });
}
