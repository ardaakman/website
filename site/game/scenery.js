// Cavern scenery: back walls, ceiling, floor, fog, light motes, falling dust.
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
  void: '#080b14',
  far: '#0e1426',
  mid: '#131a2f',
  near: '#192139',
  rock: '#05070d',
  rockEdge: '#222b44',
  floor: '#0c101c',
  floorTop: '#3c4a6b',
  floorTop2: '#1f2840',
  fleck: '#2a3450',
  mote: '#cfe6ff',
  fog: '#9fb8d9',
  glow: '#9fd8ff',
};

// Gate / doorway pixel map (30 x 38): stone arch with a dark opening.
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
  return rows;
}

// Back walls, ceiling and floor. `gaps` are x ranges where the floor opens (the lift shaft).
export function addCave(k, { width, seed, gaps = [] }) {
  const rnd = seeded(seed);
  const col = (h) => k.Color.fromHex(h);

  const layer = (n, minH, maxH) => Array.from({ length: n }, () => ({
    x: rnd() * (width + 120) - 60,
    w: 18 + rnd() * 40,
    top: CEILING_Y + minH + rnd() * (maxH - minH),
  }));
  const far = layer(Math.ceil(width / 22), 10, 60);
  const mid = layer(Math.ceil(width / 34), 30, 80);

  const stalactites = [];
  for (let x = -4; x < width + 4; x += 3 + rnd() * 9) {
    stalactites.push({ x, w: 3 + rnd() * 8, h: 3 + rnd() * (rnd() < 0.2 ? 22 : 9) });
  }
  const roots = Array.from({ length: Math.ceil(width / 40) }, () => ({
    x: rnd() * width, len: 10 + rnd() * 30, phase: rnd() * 6,
  }));
  const flecks = Array.from({ length: Math.ceil(width / 3) }, () => ({
    x: Math.floor(rnd() * width), y: GROUND_Y + 3 + Math.floor(rnd() * (H - GROUND_Y - 3)),
  }));
  const pools = Array.from({ length: Math.ceil(width / 110) }, () => ({
    x: rnd() * width, y: 70 + rnd() * 50, r: 30 + rnd() * 30,
  }));

  const inGap = (x) => gaps.some(([a, b]) => x >= a && x < b);

  // Far and mid layers move slower than the camera, which gives depth in wide rooms.
  k.add([k.z(-100), {
    draw() {
      const camX = k.getCamPos().x - 160;
      k.drawRect({ pos: k.vec2(camX - 10, 0), width: 340, height: H, color: col(C.void) });
      for (const p of pools) {
        k.drawCircle({ pos: k.vec2(p.x + camX * 0.6, p.y), radius: p.r, color: col(C.glow), opacity: 0.035 });
      }
      for (const r of far) {
        k.drawRect({ pos: k.vec2(r.x + camX * 0.6, r.top), width: r.w, height: GROUND_Y - r.top, color: col(C.far) });
      }
      for (const r of mid) {
        k.drawRect({ pos: k.vec2(r.x + camX * 0.3, r.top + 10), width: r.w * 0.7, height: GROUND_Y - r.top, color: col(C.mid) });
        k.drawRect({ pos: k.vec2(r.x + camX * 0.3, r.top + 10), width: 1, height: GROUND_Y - r.top, color: col(C.near) });
      }
    },
  }]);

  // Ceiling, hanging roots and floor, in front of the walls.
  k.add([k.z(-50), {
    draw() {
      const t = k.time();
      k.drawRect({ pos: k.vec2(-10, 0), width: width + 20, height: CEILING_Y - 8, color: col(C.rock) });
      for (const s of stalactites) {
        k.drawPolygon({
          pts: [k.vec2(s.x, CEILING_Y - 9), k.vec2(s.x + s.w, CEILING_Y - 9), k.vec2(s.x + s.w / 2, CEILING_Y - 9 + s.h)],
          color: col(C.rock),
        });
      }
      k.drawRect({ pos: k.vec2(-10, CEILING_Y - 9), width: width + 20, height: 1, color: col(C.rockEdge), opacity: 0.5 });
      for (const r of roots) {
        const sway = Math.sin(t * 0.8 + r.phase) * 1.5;
        k.drawLine({ p1: k.vec2(r.x, CEILING_Y - 8), p2: k.vec2(r.x + sway, CEILING_Y - 8 + r.len), width: 1, color: col(C.near) });
      }
      // Floor, with openings for the gaps.
      for (let x = -10; x < width + 10; x++) {
        if (inGap(x)) continue;
        k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: H - GROUND_Y, color: col(C.floor) });
      }
      for (const [a, b] of [[-10, width + 10]]) {
        for (let x = a; x < b; x += 1) {
          if (inGap(x)) continue;
          k.drawRect({ pos: k.vec2(x, GROUND_Y), width: 1, height: 1, color: col(C.floorTop) });
          k.drawRect({ pos: k.vec2(x, GROUND_Y + 1), width: 1, height: 1, color: col(C.floorTop2) });
        }
      }
      for (const f of flecks) {
        if (!inGap(f.x)) k.drawRect({ pos: k.vec2(f.x, f.y), width: 1, height: 1, color: col(C.fleck) });
      }
      for (const [a, b] of gaps) {
        k.drawRect({ pos: k.vec2(a, GROUND_Y), width: b - a, height: H - GROUND_Y, color: col('#020309') });
      }
    },
  }]);
}

// Drifting fog (behind and in front of the player), light motes and falling dust.
export function addAtmosphere(k, { width, seed }) {
  const rnd = seeded(seed + 'air');
  const col = (h) => k.Color.fromHex(h);
  const fogLayer = (n, y0, speed, opacity) => Array.from({ length: n }, () => ({
    x: rnd() * (width + 160) - 80, y: y0 + rnd() * 16, rx: 34 + rnd() * 30, ry: 5 + rnd() * 5, speed, opacity,
  }));
  const back = fogLayer(Math.ceil(width / 45), 118, 4, 0.05);
  const front = fogLayer(Math.ceil(width / 70), 138, 9, 0.06);
  const motes = Array.from({ length: Math.ceil(width / 8) }, () => ({
    x: rnd() * width, y: CEILING_Y + rnd() * (GROUND_Y - CEILING_Y), v: 2 + rnd() * 5, phase: rnd() * 6,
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
      const dt = k.dt();
      for (const m of motes) {
        m.y -= m.v * dt;
        if (m.y < CEILING_Y - 6) { m.y = GROUND_Y; m.x = rnd() * width; }
        const tw = 0.35 + 0.35 * Math.sin(t * 2 + m.phase);
        k.drawRect({ pos: k.vec2(Math.round(m.x + Math.sin(t * 0.7 + m.phase) * 3), Math.round(m.y)), width: 1, height: 1, color: col(C.mote), opacity: tw });
      }
    },
  }]);

  // A speck of dust falls from the ceiling now and then.
  k.loop(0.45, () => {
    const x = rnd() * width;
    k.add([
      k.rect(1, 1), k.pos(x, CEILING_Y - 6), k.color(col('#5d6b8a')), k.opacity(0.8),
      k.lifespan(2.2, { fade: 0.8 }), k.z(-5), k.move(k.vec2(0.15, 1), 26),
    ]);
  });
}
