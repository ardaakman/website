// Turn text pixel maps into RGBA pixel data. One char is one pixel.
// '.' and any char mapped to null are transparent.

function hexToRgba(hex) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

export function parsePixelMap(rows, palette) {
  const h = rows.length;
  const w = h ? rows[0].length : 0;
  const data = new Uint8ClampedArray(w * h * 4);
  rows.forEach((row, y) => {
    if (row.length !== w) throw new Error(`ragged row ${y}: ${row.length} != ${w}`);
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      if (!(ch in palette)) throw new Error(`unknown pixel char "${ch}" at ${x},${y}`);
      if (palette[ch] === null) return;
      data.set(hexToRgba(palette[ch]), (y * w + x) * 4);
    });
  });
  return { w, h, data };
}

// Lay frames side by side in one strip, for Kaplay's sliceX.
export function stripFrames(frames, palette) {
  const parsed = frames.map((f) => parsePixelMap(f, palette));
  const fw = parsed[0].w;
  const h = parsed[0].h;
  const w = fw * parsed.length;
  const data = new Uint8ClampedArray(w * h * 4);
  parsed.forEach((p, i) => {
    if (p.w !== fw || p.h !== h) throw new Error(`frame ${i} size differs`);
    for (let y = 0; y < h; y++) {
      data.set(p.data.subarray(y * fw * 4, (y + 1) * fw * 4), (y * w + i * fw) * 4);
    }
  });
  return { w, h, data };
}
