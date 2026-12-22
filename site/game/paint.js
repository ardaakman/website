// Paints the garden's still parts (sky, foliage, soil) into pixel data once, so they have texture
// and cost one draw each. Pure functions, no drawing library. Every strip but the sky repeats sideways.
export const TILE = 512;

export function seeded(seedText) {
  let s = [...seedText].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 2166136261);
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const bayer = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// A fixed random number for a pixel.
const grain = (x, y) => {
  const n = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
};

function sheet(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  return { w, h, data, put(x, y, c, a = 255) {
    if (y < 0 || y >= h) return;
    const i = (y * w + (((x % w) + w) % w)) * 4;
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = a;
  } };
}
// Pick from a row of colours at v (0..1), checkering between neighbours.
const pick = (colors, v, x, y, spread = 1) => {
  const f = Math.max(0, Math.min(0.9999, v)) * (colors.length - 1);
  const i = Math.floor(f);
  return colors[f - i > 0.5 + (bayer(x, y) - 0.5) * spread ? i + 1 : i];
};

// Sky from the first colour at the top to the last at the bottom, with an optional moon or sun.
export function paintSky(w, h, colors, disc = null) {
  const s = sheet(w, h);
  // Four steps between each pair of colours, so the checkering stays quiet.
  const cs = colors.map(rgb).flatMap((c, i, all) => (i === all.length - 1 ? [c] : [0, 1, 2, 3].map((n) => c.map((v, j) => v + ((all[i + 1][j] - v) * n) / 4))));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s.put(x, y, pick(cs, y / (h - 1), x, y, 0.7));
  if (disc) {
    const c = rgb(disc.color);
    for (let y = disc.y - disc.r; y <= disc.y + disc.r; y++) {
      for (let x = disc.x - disc.r; x <= disc.x + disc.r; x++) if (Math.hypot(x - disc.x, y - disc.y) < disc.r) s.put(x, y, c);
    }
  }
  return s;
}

// Leafy clumps, lit from the upper left. tones run from shade to light; later blobs are nearer.
export function paintLeaves(h, blobs, tones, { trunks = [], fillAbove = null, wood = tones[0] } = {}) {
  const s = sheet(TILE, h);
  const cs = tones.map(rgb);
  for (const t of trunks) {
    for (let y = t.y0; y < t.y1; y++) for (let i = 0; i < t.w; i++) s.put(t.x + i, y, i === 0 ? cs[1] : rgb(wood));
  }
  if (fillAbove !== null) for (let y = 0; y < fillAbove; y++) for (let x = 0; x < TILE; x++) s.put(x, y, cs[0]);
  for (const b of blobs) {
    for (let y = Math.floor(b.y - b.r - 1); y <= b.y + b.r + 1; y++) {
      for (let x = Math.floor(b.x - b.r - 1); x <= b.x + b.r + 1; x++) {
        const wx = ((x % TILE) + TILE) % TILE;
        const dx = (x - b.x) / b.r;
        const dy = (y - b.y) / b.r;
        // A ragged edge, in leaf-sized steps.
        if (Math.hypot(dx, dy) > 1 - grain(wx >> 1, y >> 1) * (3 / b.r)) continue;
        const light = 0.4 - dy * 0.42 - dx * 0.22 + (grain(wx >> 1, y) - 0.5) * 0.42;
        s.put(x, y, pick(cs, light, wx, y, 0.6));
      }
    }
  }
  return s;
}

// Ground: soil darkening with depth, with buried stones. `top` are the surface rows, first row first;
// the last of them has a ragged lower edge.
export function paintSoil(h, soil, top, stone, seed) {
  const s = sheet(TILE, h);
  const cs = soil.map(rgb);
  const ts = top.map(rgb);
  const rnd = seeded(seed + 'soil');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < TILE; x++) {
      const v = y / (h - 1) + (grain(x >> 2, y >> 1) - 0.5) * 0.3;
      s.put(x, y, pick(cs, v, x, y, 0.8));
    }
  }
  const st = rgb(stone);
  for (let i = 0; i < 44; i++) {
    const x = Math.floor(rnd() * TILE);
    const y = top.length + 4 + Math.floor(rnd() * (h - top.length - 8));
    const w = 2 + Math.floor(rnd() * 4);
    for (let j = 0; j < w; j++) s.put(x + j, y, st);
    if (w > 3) for (let j = 1; j < w - 1; j++) s.put(x + j, y - 1, st);
  }
  ts.forEach((c, y) => { for (let x = 0; x < TILE; x++) s.put(x, y, c); });
  for (let x = 0; x < TILE; x++) for (let j = 0; j < Math.floor(grain(x, 7) * 3); j++) s.put(x, ts.length + j, ts.at(-1));
  return s;
}

// A soft round light, white, stepping down in four rings. Tint it when drawing.
export function paintGlow(size = 48) {
  const s = sheet(size, size);
  const mid = (size - 1) / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = Math.max(0, 1 - Math.hypot(x - mid, y - mid) / mid);
      s.put(x, y, [255, 255, 255], Math.floor(v * v * 6 + bayer(x, y)) * 42);
    }
  }
  return s;
}
