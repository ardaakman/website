// Garden scenery: sky bands, sunbeams, leaf canopy, grassy floor, fireflies, butterflies, petals.
// Everything is drawn at the 320x180 logical size, so it comes out pixelated.
import { GROUND_Y, CEILING_Y, H } from './world.js';

export function seeded(seedText) {
  let s = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 2166136261);
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const C = {
  sky: ['#0f2f2e', '#123733', '#153f37', '#19483b', '#1d5240'],
  skyHigh: ['#2f6f6a', '#3a7d72', '#468b78', '#549a7e', '#63a884'],
  plank: '#a8703f',
  plankDark: '#6e4527',
  plankLight: '#d39a5c',
  far: '#1d5546',
  farHi: '#246251',
  mid: '#22674c',
  midHi: '#2f7d55',
  beam: '#fff3b0',
  canopy: '#0c2421',
  canopyLeaf: '#2e7d4f',
  canopyHi: '#5fb760',
  vine: '#3f9a4c',
  vineLeaf: '#7fd16a',
  soil: '#1c2b22',
  soil2: '#16231c',
  grass: '#7fd16a',
  grass2: '#3f9a4c',
  pebble: '#2c4234',
  flowers: ['#ff8fb8', '#ffe066', '#f6f1dc', '#9fdcff', '#ffb36b'],
  mushStem: '#e9dcc0',
  mushCap: '#ff9a5c',
  fog: '#c9f7dc',
  firefly: '#eaff8a',
  petals: ['#ff8fb8', '#ffd1e3', '#9fd36a', '#ffe066'],
  deepLeaf: ['#143a30', '#1b4a38', '#235c40'],
};

// The blog room, down the lift, is the garden by moonlight: the same shapes in night blues.
const MOONLIT = {
  sky: ['#0b1626', '#0e1c30', '#11223a', '#152844', '#192f4e'],
  far: '#183652', farHi: '#1f4262', mid: '#1c4a64', midHi: '#285e7c', beam: '#cfe6ff',
  canopy: '#08121f', canopyLeaf: '#245a74', canopyHi: '#5fa8c8', vine: '#357896', vineLeaf: '#7fc8e0',
  soil: '#141b2a', soil2: '#101624', grass: '#6fc8c4', grass2: '#348a8c', pebble: '#25334a',
  flowers: ['#c8b4ff', '#9fdcff', '#f6f1dc', '#ff8fb8'], mushCap: '#7fe0ff',
  deepLeaf: ['#10263a', '#163248', '#1c3e56'],
};
// The colours of a room's garden.
export function caveTheme(room) {
  return room === 'blog' ? { ...C, ...MOONLIT } : C;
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

// Back walls, canopy and floor. `gaps` are x ranges where the floor opens (the lift shaft).
// `open` ranges have no floor either, but are left for something else to fill (the pond's water).
export function addCave(k, { width, seed, gaps = [], open = [], treetop = false }) {
  const C = caveTheme(seed); // seed is the room
  const rnd = seeded(seed);
  const col = (h) => k.Color.fromHex(h);
  const inGap = (x) => [...gaps, ...open].some(([a, b]) => x >= a && x < b);

  // Rounded bushes and tree crowns in two layers.
  const blobs = (n, yMin, yMax, rMin, rMax) => Array.from({ length: n }, () => ({
    x: rnd() * (width + 160) - 80, y: yMin + rnd() * (yMax - yMin), r: rMin + rnd() * (rMax - rMin),
  }));
  const far = blobs(Math.ceil(width / 18), 70, 130, 14, 30);
  const mid = blobs(Math.ceil(width / 26), 105, 145, 10, 22);
  const trunks = Array.from({ length: Math.ceil(width / 70) }, () => ({ x: rnd() * (width + 100) - 50, w: 3 + rnd() * 4 }));
  const beams = Array.from({ length: Math.ceil(width / 90) + 1 }, () => ({ x: rnd() * (width + 80) - 40, w: 10 + rnd() * 16, phase: rnd() * 6 }));

  const leaves = [];
  for (let x = -6; x < width + 6; x += 3 + rnd() * 5) leaves.push({ x, r: 3 + rnd() * 5, dy: rnd() * 4 });
  // Darker leaf clusters filling the canopy above the front edge.
  const deep = Array.from({ length: Math.ceil(width / 6) }, () => ({
    x: rnd() * (width + 20) - 10, y: rnd() * (CEILING_Y - 12), r: 3 + rnd() * 6,
    c: rnd() < 0.5 ? C.deepLeaf[0] : rnd() < 0.6 ? C.deepLeaf[1] : C.deepLeaf[2],
  }));
  const vines = Array.from({ length: Math.ceil(width / 26) }, () => ({
    x: rnd() * width, len: 8 + rnd() * 34, phase: rnd() * 6, bud: rnd() < 0.5 ? C.flowers[Math.floor(rnd() * 3)] : null,
  }));

  const tufts = [];
  for (let x = 0; x < width; x += 2 + Math.floor(rnd() * 5)) tufts.push({ x, h: 1 + Math.floor(rnd() * 4), phase: rnd() * 6 });
  const flowers = Array.from({ length: Math.ceil(width / 14) }, () => ({
    x: Math.floor(rnd() * width), h: 2 + Math.floor(rnd() * 4), c: C.flowers[Math.floor(rnd() * C.flowers.length)], phase: rnd() * 6,
  }));
  const mushrooms = Array.from({ length: Math.ceil(width / 90) }, () => ({ x: Math.floor(rnd() * width), big: rnd() < 0.4 }));
  const pebbles = Array.from({ length: Math.ceil(width / 4) }, () => ({
    x: Math.floor(rnd() * width), y: GROUND_Y + 4 + Math.floor(rnd() * (H - GROUND_Y - 4)),
  }));

  // Sky bands, light beams and the far and mid layers. They move slower than the camera.
  k.add([k.z(-100), {
    draw() {
      const t = k.time();
      const camX = k.getCamPos().x - 160;
      const sky = treetop ? C.skyHigh : C.sky;
      const band = Math.ceil(H / sky.length);
      sky.forEach((c, i) => k.drawRect({ pos: k.vec2(camX - 10, i * band), width: 340, height: band + 1, color: col(c) }));
      for (const b of beams) {
        const x = b.x + camX * 0.7;
        const o = 0.05 + 0.025 * Math.sin(t * 0.6 + b.phase);
        k.drawPolygon({
          pts: [k.vec2(x, CEILING_Y - 10), k.vec2(x + b.w, CEILING_Y - 10), k.vec2(x + b.w + 46, GROUND_Y), k.vec2(x + 30, GROUND_Y)],
          color: col(C.beam), opacity: o,
        });
      }
      for (const tr of trunks) {
        k.drawRect({ pos: k.vec2(tr.x + camX * 0.6, CEILING_Y), width: tr.w, height: GROUND_Y - CEILING_Y, color: col(C.far) });
      }
      const seen = (x, r) => x + r >= camX - 4 && x - r <= camX + 324;
      for (const b of far) {
        if (!seen(b.x + camX * 0.6, b.r)) continue;
        k.drawCircle({ pos: k.vec2(b.x + camX * 0.6, b.y), radius: b.r, color: col(C.far) });
        k.drawCircle({ pos: k.vec2(b.x + camX * 0.6 - b.r * 0.3, b.y - b.r * 0.35), radius: b.r * 0.45, color: col(C.farHi), opacity: 0.6 });
      }
      for (const b of mid) {
        if (!seen(b.x + camX * 0.3, b.r)) continue;
        k.drawCircle({ pos: k.vec2(b.x + camX * 0.3, b.y), radius: b.r, color: col(C.mid) });
        k.drawCircle({ pos: k.vec2(b.x + camX * 0.3 - b.r * 0.3, b.y - b.r * 0.4), radius: b.r * 0.4, color: col(C.midHi), opacity: 0.7 });
      }
    },
  }]);

  // Leaf canopy, hanging vines and the grassy floor, in front of the back layers.
  k.add([k.z(-50), {
    draw() {
      const t = k.time();
      // Only what the camera shows, so wide rooms stay as cheap as one screen.
      const L = k.getCamPos().x - 170;
      const R = L + 340;
      const seen = (x) => x >= L && x <= R;
      k.drawRect({ pos: k.vec2(-10, 0), width: width + 20, height: CEILING_Y - 8, color: col(C.canopy) });
      for (const l of deep) if (seen(l.x)) k.drawCircle({ pos: k.vec2(l.x, l.y), radius: l.r, color: col(l.c) });
      for (const l of leaves) {
        if (!seen(l.x)) continue;
        k.drawCircle({ pos: k.vec2(l.x, CEILING_Y - 10 + l.dy), radius: l.r, color: col(C.canopyLeaf) });
        k.drawRect({ pos: k.vec2(l.x - 1, CEILING_Y - 12 + l.dy - l.r * 0.4), width: 2, height: 1, color: col(C.canopyHi) });
      }
      for (const v of vines) {
        if (!seen(v.x)) continue;
        const sway = Math.sin(t * 0.9 + v.phase) * 1.5;
        const x0 = v.x;
        const y0 = CEILING_Y - 8;
        k.drawLine({ p1: k.vec2(x0, y0), p2: k.vec2(x0 + sway, y0 + v.len), width: 1, color: col(C.vine) });
        for (let y = 4; y < v.len; y += 5) {
          const lx = Math.round(x0 + (sway * y) / v.len) + ((y / 5) % 2 ? 1 : -2);
          k.drawRect({ pos: k.vec2(lx, y0 + y), width: 2, height: 1, color: col(C.vineLeaf) });
        }
        if (v.bud) k.drawRect({ pos: k.vec2(Math.round(x0 + sway) - 1, y0 + v.len), width: 2, height: 2, color: col(v.bud) });
      }

      // Soil and grass, with openings for the gaps.
      for (let x = Math.max(-10, Math.floor(L)); x < Math.min(width + 10, Math.ceil(R)); x++) {
        if (inGap(x)) continue;
        if (treetop) {
          // A plank walkway on a thick branch.
          k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(C.canopy) });
          k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 5, color: col(x % 11 === 0 ? C.plankDark : C.plank) });
          k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 1, color: col(C.plankLight) });
          k.drawRect({ pos: k.vec2(x, GROUND_Y + 5), width: 1, height: 1, color: col(C.plankDark) });
          k.drawRect({ pos: k.vec2(x, GROUND_Y + 9), width: 1, height: 8, color: col(x % 7 < 4 ? C.plankDark : '#5a3a22') });
          continue;
        }
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(x % 9 < 5 ? C.soil : C.soil2) });
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 2, color: col(C.grass) });
        k.drawRect({ pos: k.vec2(x, GROUND_Y + 2), width: 1, height: (x * 7) % 3 === 0 ? 2 : 1, color: col(C.grass2) });
      }
      if (!treetop) for (const p of pebbles) {
        if (seen(p.x) && !inGap(p.x)) k.drawRect({ pos: k.vec2(p.x, p.y), width: 1, height: 1, color: col(C.pebble) });
      }
      if (!treetop) for (const tf of tufts) {
        if (!seen(tf.x) || inGap(tf.x)) continue;
        const lean = Math.round(Math.sin(t * 1.4 + tf.phase) * 0.7);
        k.drawRect({ pos: k.vec2(tf.x, GROUND_Y - tf.h), width: 1, height: tf.h, color: col(C.grass2) });
        k.drawRect({ pos: k.vec2(tf.x + lean, GROUND_Y - tf.h - 1), width: 1, height: 1, color: col(C.grass) });
      }
      if (!treetop) for (const m of mushrooms) {
        if (!seen(m.x) || inGap(m.x)) continue;
        const h = m.big ? 5 : 3;
        k.drawCircle({ pos: k.vec2(m.x + 1, GROUND_Y - h), radius: 8, color: col(C.mushCap), opacity: 0.08 + 0.04 * Math.sin(t * 2 + m.x) });
        k.drawRect({ pos: k.vec2(m.x, GROUND_Y - h), width: 2, height: h, color: col(C.mushStem) });
        k.drawRect({ pos: k.vec2(m.x - (m.big ? 2 : 1), GROUND_Y - h - 2), width: m.big ? 6 : 4, height: 2, color: col(C.mushCap) });
        k.drawRect({ pos: k.vec2(m.x - (m.big ? 1 : 0), GROUND_Y - h - 3), width: m.big ? 4 : 2, height: 1, color: col(C.mushCap) });
      }
      if (!treetop) for (const f of flowers) {
        if (!seen(f.x) || inGap(f.x)) continue;
        const bob = Math.round(Math.sin(t * 1.6 + f.phase) * 0.6);
        k.drawRect({ pos: k.vec2(f.x, GROUND_Y - f.h), width: 1, height: f.h, color: col(C.grass2) });
        k.drawRect({ pos: k.vec2(f.x - 1 + bob, GROUND_Y - f.h - 1), width: 3, height: 1, color: col(f.c) });
        k.drawRect({ pos: k.vec2(f.x + bob, GROUND_Y - f.h - 2), width: 1, height: 3, color: col(f.c) });
        k.drawRect({ pos: k.vec2(f.x + bob, GROUND_Y - f.h - 1), width: 1, height: 1, color: col('#ffe066') });
      }
      if (!treetop) {
        for (const [a, b] of gaps) {
          k.drawRect({ pos: k.vec2(a, GROUND_Y), width: b - a, height: H - GROUND_Y, color: col('#08130f') });
        }
      }
    },
  }]);
}

// Soft mist, fireflies, butterflies and drifting petals.
export function addAtmosphere(k, { width, seed, petals = true }) {
  const rnd = seeded(seed + 'air');
  const col = (h) => k.Color.fromHex(h);
  const fogLayer = (n, y0, speed, opacity) => Array.from({ length: n }, () => ({
    x: rnd() * (width + 160) - 80, y: y0 + rnd() * 16, rx: 34 + rnd() * 30, ry: 5 + rnd() * 5, speed, opacity,
  }));
  const back = fogLayer(Math.ceil(width / 45), 118, 4, 0.04);
  const front = fogLayer(Math.ceil(width / 70), 140, 9, 0.04);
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
      k.drawEllipse({ pos: k.vec2(f.x, f.y), radiusX: f.rx, radiusY: f.ry, color: col(C.fog), opacity: f.opacity });
    }
  };

  k.add([k.z(-10), { draw() { drawFog(back); } }]);
  k.add([k.z(40), {
    draw() {
      drawFog(front);
      const t = k.time();
      const L = k.getCamPos().x - 170;
      for (const f of flies) {
        if (f.x < L - 12 || f.x > L + 352) continue;
        const x = Math.round(f.x + Math.sin(t * f.speed + f.phase) * 10);
        const y = Math.round(f.y + Math.cos(t * f.speed * 1.3 + f.phase) * 6);
        const on = Math.max(0, Math.sin(t * 1.7 + f.phase * 3));
        if (on < 0.05) continue;
        k.drawCircle({ pos: k.vec2(x, y), radius: 3, color: col(C.firefly), opacity: 0.12 * on });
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
      k.rect(rnd() < 0.5 ? 2 : 1, 1), k.pos(x, CEILING_Y - 6), k.color(col(c)), k.opacity(0.9),
      k.lifespan(4.5, { fade: 1 }), k.z(-5),
      { update() { this.pos.y += 14 * k.dt(); this.pos.x += Math.sin(k.time() * 2 + phase) * 10 * k.dt(); } },
    ]);
  });
}
