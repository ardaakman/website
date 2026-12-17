// Pixel art as text maps. One char is one pixel; '.' is transparent.
// The character is original: a small dark cloak with a pale mask and two short horns.

export const PALETTE = {
  k: '#06080f', // outline / deepest shadow
  c: '#232b40', // cloak
  d: '#161c2c', // cloak shadow
  l: '#0e121d', // legs
  w: '#e9eff8', // mask
  s: '#aab6cb', // mask shade
  e: '#06080f', // eyes
  h: '#dfe7f3', // horn
  g: '#9fd8ff', // glow
  G: '#e6f6ff', // bright glow
  t: '#4a5672', // stone light
  T: '#2d3650', // stone
  u: '#1b2134', // stone dark
  i: '#5b6a8c', // iron light
  I: '#323b55', // iron
  y: '#f2c46b', // lantern flame
  Y: '#fff1c4', // flame core
  a: '#7fb7e6', // crystal mid
  A: '#3f6f9e', // crystal dark
};

// ---------- character (12 x 16) ----------
const HEAD = [
  '.h........h.',
  '.hh......hh.',
  '..hh....hh..',
  '...wwwwww...',
  '..wwwwwwww..',
  '..wweeweew..',
  '..wweeweew..',
  '..swwwwwws..',
  '...ssssss...',
];
const BODY = [
  '..cccccccc..',
  '.cccccccccc.',
  '.cdccccccdc.',
  'ccdccccccdcc',
  'ccddccccddcc',
];

const idle0 = [...HEAD, ...BODY, '.cdddccdddc.', '..ll....ll..'];
const idle1 = ['............', ...HEAD, ...BODY.slice(0, 4), 'ccddccccddcc', '.cdddccdddc.', '..ll....ll..'].slice(0, 16);
const walk = [
  [...HEAD, ...BODY, '.cdddccdddcc', '..l.....ll..'],
  [...HEAD, ...BODY, 'ccdddccdddc.', '...ll..l....'],
  [...HEAD, ...BODY, '.cdddccdddc.', '...l..ll....'],
  [...HEAD, ...BODY, '.ccdddcdddcc', '..ll.....l..'],
];
const jump = [...HEAD, ...BODY.slice(0, 4), 'cccddccddccc', 'cdddcccdddcc', '...l....l...'];
const fall = [...HEAD, '.cccccccccc.', 'cccccccccccc', '.cdccccccdc.', '..dccccccd..', '..ddccccdd..', '..dddccddd..', '..l......l..'];
const strike = [...HEAD, ...BODY.slice(0, 3), 'ccdccccccdcc', 'ccddcccccddc', '.cdddccdddcc', '.ll.....ll..'];
const sit = ['............', '............', ...HEAD, '..cccccccc..', '.cccccccccc.', 'ccddccccddcc', '.ccddddddll.', '.........ll.'];

// ---------- strike arc (16 x 16), drawn from code ----------
function arcFrame(a0, a1, r0, r1) {
  const rows = [];
  for (let y = 0; y < 16; y++) {
    let row = '';
    for (let x = 0; x < 16; x++) {
      const dx = x - 2;
      const dy = y - 8;
      const r = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const inArc = r >= r0 && r <= r1 && a >= a0 && a <= a1;
      const edge = inArc && r > r1 - 1.2;
      row += inArc ? (edge ? 'G' : 'g') : '.';
    }
    rows.push(row);
  }
  return rows;
}
const slash = [
  arcFrame(-1.6, -0.6, 8, 12),
  arcFrame(-1.3, 0.9, 9, 13),
  arcFrame(0.4, 1.5, 10, 13),
];

// ---------- crystal (10 x 18) ----------
const crystal = [
  '....ii....',
  '....ii....',
  '....AA....',
  '...AaaA...',
  '...AagA...',
  '..AaagaA..',
  '..AaaGaA..',
  '.AaaagGaA.',
  '.AaaaGgaA.',
  '.AaaaggaA.',
  '.AaaaagaA.',
  '..AaaagA..',
  '..AaaaaA..',
  '...AaaA...',
  '...AaaA...',
  '....Aa....',
  '....AA....',
  '..........',
];

// ---------- tablet (22 x 28) ----------
function tabletFrame(glyph) {
  const rows = [];
  for (let y = 0; y < 28; y++) {
    let row = '';
    for (let x = 0; x < 22; x++) {
      const cx = x - 10.5;
      const top = y < 8 ? Math.sqrt(Math.max(0, 64 - (8 - y) ** 2)) : 99;
      const inside = Math.abs(cx) <= Math.min(top + 2.5, 10.5);
      if (!inside) { row += '.'; continue; }
      const border = Math.abs(cx) > Math.min(top + 1.5, 9.5) || y === 27 || (y < 8 && Math.abs(cx) > top + 1.4);
      if (border) { row += 'u'; continue; }
      const gl = glyph(x, y);
      row += gl || ((x + y * 3) % 7 === 0 ? 'u' : x < 6 ? 't' : 'T');
    }
    rows.push(row);
  }
  return rows;
}
// A simple carved figure: a mask with horns, and lines of text below.
const carve = (bright) => (x, y) => {
  const g = bright ? 'G' : 'g';
  if ((y === 5 || y === 6) && (x === 8 || x === 13)) return g; // horns
  if (y >= 7 && y <= 10 && x >= 9 && x <= 12) return (y === 8 && (x === 10 || x === 11)) ? 'u' : g;
  if ([14, 17, 20, 23].includes(y) && x >= 5 && x <= 16 && (x + y) % 5 !== 0) return g;
  return null;
};
const tablet = [tabletFrame(carve(false)), tabletFrame(carve(true))];

// ---------- bench (30 x 10) ----------
const bench = [
  '..iiiiiiiiiiiiiiiiiiiiiiiiii..',
  '.iIIIIIIIIIIIIIIIIIIIIIIIIIIi.',
  '..I.I.I.I.I.I.I.I.I.I.I.I.I...',
  '.iiiiiiiiiiiiiiiiiiiiiiiiiiii.',
  'iIIIIIIIIIIIIIIIIIIIIIIIIIIIIi',
  '.II.......................II..',
  '.I.I.....................I.I..',
  '.I..I...................I..I..',
  '.I...I.................I...I..',
  'II....I...............I....II.',
];

// ---------- lantern (7 x 10) ----------
function lanternFrame(core) {
  return [
    '...i...',
    '..iIi..',
    '.iIIIi.',
    '.I.y.I.',
    `.Iy${core}yI.`,
    `.Iy${core}yI.`,
    '.I.y.I.',
    '.iIIIi.',
    '..iIi..',
    '...i...',
  ];
}
const lantern = [lanternFrame('Y'), lanternFrame('y')];

// ---------- link glyphs (7 x 7), shown when a crystal shatters ----------
const glyphs = {
  github: ['..GGG..', '.GGGGG.', 'GG.G.GG', 'GGGGGGG', 'GGGGGGG', '.G.G.G.', '..G.G..'],
  linkedin: ['GGGGGGG', 'G.GGGGG', 'GGGGGGG', 'G.G..GG', 'G.G.G.G', 'G.G.G.G', 'GGGGGGG'],
  twitter: ['G.....G', '.G...G.', '..G.G..', '...G...', '..G.G..', '.G...G.', 'G.....G'],
};

export const SPRITES = {
  player: {
    frames: [idle0, idle1, ...walk, jump, fall, strike, sit],
    anims: {
      idle: { from: 0, to: 1, loop: true, speed: 1.6 },
      walk: { from: 2, to: 5, loop: true, speed: 10 },
      jump: 6,
      fall: 7,
      strike: 8,
      sit: 9,
    },
  },
  slash: { frames: slash, anims: { swing: { from: 0, to: 2, speed: 20 } } },
  crystal: { frames: [crystal] },
  tablet: { frames: tablet },
  bench: { frames: [bench] },
  lantern: { frames: lantern },
  'glyph-github': { frames: [glyphs.github] },
  'glyph-linkedin': { frames: [glyphs.linkedin] },
  'glyph-twitter': { frames: [glyphs.twitter] },
};
