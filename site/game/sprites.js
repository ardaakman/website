// Pixel art as text maps. One char is one pixel; '.' is transparent.
// The character is original: a small dark cloak with a pale mask and two short horns.

export const PALETTE = {
  k: '#14181c', // outline / deepest shadow
  H: '#3b2a20', // hair
  j: '#5a4030', // hair light
  S: '#eab890', // skin
  z: '#c98f66', // skin shade
  e: '#14181c', // eyes
  R: '#d9493a', // scarf
  r: '#f07a5e', // scarf light
  U: '#2c3e5c', // tunic
  m: '#3d5478', // tunic light
  b: '#3a2a20', // boots
  W: '#f3e6c8', // moth wing
  L: '#b9a3d6', // moth wing band
  E: '#7a5aa8', // moth eye spot
  F: '#d8c19a', // moth fuzz
  C: '#4aa3c8', // bug shell
  D: '#2b6f8f', // bug shell dark
  g: '#fff3c4', // glow
  G: '#ffffff', // bright glow
  t: '#8fa38a', // mossy stone light
  T: '#647a66', // mossy stone
  u: '#3f5246', // mossy stone dark
  i: '#e0b060', // brass light
  I: '#9a6b35', // brass
  y: '#ffcf6b', // lantern flame
  Y: '#fff6d6', // flame core
  a: '#ff9fcf', // crystal mid
  A: '#c0508f', // crystal dark
  P: '#ffd6ea', // crystal light
  o: '#a8703f', // wood
  O: '#6e4527', // wood dark
  p: '#d39a5c', // wood light
  q: '#f6e6b8', // parchment
  Q: '#3a2a1e', // bark dark
  M: '#5a4030', // bark
  N: '#76563d', // bark light
  v: '#7fd16a', // leaf light
  V: '#3f9a4c', // leaf
  f: '#ff8fb8', // pink flower
  n: '#ffe066', // yellow flower
};

// ---------- character (12 x 16) ----------
// A small traveller: dark hair, red scarf, navy tunic, outlined like the rest of the art.
// Faces right; the game flips it for left. The scarf end trails behind and flutters.
const HEAD = [
  '...kkkkkk...',
  '..kHHHHHHk..',
  '.kHHHHHHjHk.',
  '.kHHHSSSSHk.',
  '.kHSSSSSSSk.',
  '.kSSSSeSSek.',
  '.kzSSSeSSek.',
  '..kSSSSSSk..',
];
const UECK = '..kRRRRRRk..';
const SCARF = {
  low: ['kRRRRRRRRRk.', 'kRkUUUUUUmk.', '.kkUUUUUUmk.'],
  high: ['kRRRRRRRRRk.', 'RkkUUUUUUmk.', 'k.kUUUUUUmk.'],
};
const HAUDS = { down: '.kSUUUUUUSk.', fwd: '.kUUUUUUUkSk', back: 'kSkUUUUUUk..' };
const HEM = '..kUUUUUUk..';
const LEGS = {
  stand: ['..kbk..kbk..', '..kkk..kkk..'],
  w0: ['.kbk....kbk.', '.kk......kk.'],
  w1: ['...kbkkbk...', '...kk..kk...'],
  tuck: ['...kbbbbk...', '....kkkk....'],
  spread: ['.kbk....kbk.', 'kk........kk'],
};
const body = (scarf, hands, legs) => [...HEAD, UECK, ...SCARF[scarf], hands, HEM, ...LEGS[legs]];
const idle0 = body('low', HAUDS.down, 'stand');
const idle1 = ['............', ...HEAD, UECK, SCARF.low[0], SCARF.low[1], HAUDS.down, HEM, ...LEGS.stand];
const walk = [
  body('low', HAUDS.fwd, 'w0'),
  body('high', HAUDS.down, 'w1'),
  body('low', HAUDS.back, 'w0'),
  body('high', HAUDS.down, 'w1'),
];
const jump = body('high', HAUDS.down, 'tuck');
const fall = body('high', '.kSUUUUUUSk.', 'spread');
const strike = [...HEAD, UECK, SCARF.high[0], '.kkUUUUUUmkk', '.kkUUUUUUUSS', '..kUUUUUUk..', HEM, ...LEGS.w0];
const sit = ['............', '............', ...HEAD, UECK, SCARF.low[0], '.kSUUUUUUSk.', '..kUUUUbbbk.', '.......kbbk.', '.......kkk..'];
// Hanging from the moth: arms up, feet dangling.
const hang = [
  '..kSk..kSk..', '..kUk..kUk..', ...HEAD.slice(0, 6), '.kSSSSSSSSk.', UECK,
  '.kRRRRRRRRk.', '.kUUUUUUUUk.', '..kUUUUUUk..', '...kbkkbk...', '...kbkkbk...', '...kk..kk...',
];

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
  '...AaPA...',
  '..AaaPaA..',
  '..AaaGaA..',
  '.AaaaPGaA.',
  '.AaaaGPaA.',
  '.AaaaPPaA.',
  '.AaaaaPaA.',
  '..AaaaPA..',
  '..AaaaaA..',
  '...AaaA...',
  '...AaaA...',
  '....Aa....',
  '....AA....',
  '..........',
];

// ---------- signpost (22 x 28), used for the tablet, stones and steles ----------
// A wooden board on two posts with a leafy vine and a flower on top. The two frames
// rustle the leaves and turn the flower.
function signFrame(f) {
  const rows = [];
  for (let y = 0; y < 28; y++) {
    let row = '';
    for (let x = 0; x < 22; x++) {
      let c = '.';
      const board = y >= 4 && y <= 17 && x >= 1 && x <= 20;
      const post = y > 17 && (x === 4 || x === 5 || x === 16 || x === 17);
      if (board) {
        const edge = y === 4 || y === 17 || x === 1 || x === 20;
        const paper = y >= 6 && y <= 15 && x >= 4 && x <= 17;
        const line = paper && [8, 10, 12, 14].includes(y) && x >= 6 && x <= (y === 14 ? 12 : 15);
        c = edge ? 'O' : line ? 'O' : paper ? 'q' : (x + y) % 4 === 0 ? 'p' : 'o';
      } else if (post) {
        c = x === 4 || x === 16 ? 'o' : 'O';
      }
      // Grass at the foot of the posts.
      if (y >= 26 && [2, 3, 6, 7, 14, 15, 18, 19].includes(x) && (y === 27 || (x + f) % 2 === 0)) c = y === 27 ? 'V' : 'v';
      row += c;
    }
    rows.push(row);
  }
  // Vine along the top edge, with a flower.
  const vine = f ? ['..vV.VvV..vVv.Vv.vV...', '.VvvVvVvvVVvvVvvVvvV..', '..V..v...V....v..V....', '.........v.......V....']
    : ['...vVv.Vv.vVv..VvV.v..', '.VvvVvVvvVVvvVvvVvvV..', '...V...v...V...v...V..', '......V......v........'];
  for (let y = 0; y < 4; y++) {
    rows[y + 2] = [...rows[y + 2]].map((ch, x) => (vine[y][x] !== '.' ? vine[y][x] : ch)).join('');
  }
  const flower = f ? ['..f..', '.fnf.', '..f..'] : ['.f.f.', '..n..', '.f.f.'];
  for (let y = 0; y < 3; y++) {
    rows[y] = [...rows[y]].map((ch, x) => (x >= 15 && x < 20 && flower[y][x - 15] !== '.' ? flower[y][x - 15] : ch)).join('');
  }
  return rows;
}
const tablet = [signFrame(0), signFrame(1)];

// ---------- bench (30 x 10) ----------
const bench = [
  '..pppppppppppppppppppppppppp..',
  '.oooooooooooooooooooooooooooo.',
  '..O.......................O...',
  '.pppppppppppppppppppppppppppp.',
  'oooooooooooooooooooooooooooooo',
  '.OO.......................OO..',
  '.Oo.......................Oo..',
  '.Oo.......................Oo..',
  '.Oo.......................Oo..',
  'VvVv.....................vVvV.',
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

// ---------- moth (22 x 14), drawn from code ----------
// Two cream wings with a lavender band and eye spots around a fuzzy body. tipY is where the
// wing tips are: 1 raised, 6 level, 12 lowered.
function inPoly(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function mothFrame(t) {
  const W = 22;
  const H = 16;
  const wing = (x, y) => {
    const lx = x < 11 ? x : W - 1 - x;
    return inPoly(lx + 0.5, y + 0.5, [[10.5, 4], [6, t - 4], [1, t - 3], [0, t], [1, t + 3], [5, t + 5], [10.5, 12]]);
  };
  const bodyAt = (x, y) => (x === 10 || x === 11) && y >= 4 && y <= 12;
  const filled = (x, y) => x >= 0 && x < W && y >= 0 && y < H && (wing(x, y) || bodyAt(x, y));
  const rows = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      if (!filled(x, y)) {
        const antenna = (y === 3 && (x === 9 || x === 12)) || (y === 2 && (x === 8 || x === 13)) || (y === 1 && (x === 7 || x === 14));
        row += antenna ? 'k' : '.';
        continue;
      }
      const edge = !filled(x - 1, y) || !filled(x + 1, y) || !filled(x, y - 1) || !filled(x, y + 1);
      if (bodyAt(x, y)) { row += y === 4 || y === 12 ? 'k' : 'F'; continue; }
      if (edge) { row += 'k'; continue; }
      const lx = x < 11 ? x : W - 1 - x;
      row += Math.hypot(lx - 4, y - t) < 1.6 ? 'E' : lx < 3 || Math.hypot(lx - 4, y - t) < 2.6 ? 'L' : 'W';
    }
    rows.push(row);
  }
  return rows;
}
const moth = [mothFrame(3), mothFrame(7), mothFrame(11), mothFrame(7)];

// ---------- garden bug (8 x 6) ----------
const bug = [
  ['..kkkk..', '.kCCCCk.', 'kCWCCDDk', 'kCCCDDkk', '.kkkkkek', '.k.k.k..'],
  ['..kkkk..', '.kCCCCk.', 'kCWCCDDk', 'kCCCDDkk', '.kkkkkek', 'k.k.k...'],
];
// A plain white silhouette, flashed when the bug is hit.
const flash = (f) => f.map((r) => r.replace(/[^.]/g, 'G'));
const bugFrames = [...bug, flash(bug[0])];

// ---------- island crab (8 x 6), walks sideways like the bug ----------
const crab = [
  ['.R....R.', 'RRk..kRR', '.kRRRRk.', 'kRrRRrRk', '.kkkkkk.', 'k.k..k.k'],
  ['R......R', '.Rk..kR.', '.kRRRRk.', 'kRrRRrRk', '.kkkkkk.', '.k.kk.k.'],
];
const crabFrames = [...crab, flash(crab[0])];

// ---------- link glyphs (7 x 7), shown when a crystal shatters ----------
const glyphs = {
  github: ['..GGG..', '.GGGGG.', 'GG.G.GG', 'GGGGGGG', 'GGGGGGG', '.G.G.G.', '..G.G..'],
  linkedin: ['GGGGGGG', 'G.GGGGG', 'GGGGGGG', 'G.G..GG', 'G.G.G.G', 'G.G.G.G', 'GGGGGGG'],
  twitter: ['G.....G', '.G...G.', '..G.G..', '...G...', '..G.G..', '.G...G.', 'G.....G'],
};

export const SPRITES = {
  player: {
    frames: [idle0, idle1, ...walk, jump, fall, strike, sit, hang],
    anims: {
      idle: { from: 0, to: 1, loop: true, speed: 1.6 },
      walk: { from: 2, to: 5, loop: true, speed: 10 },
      jump: 6,
      fall: 7,
      strike: 8,
      sit: 9,
      hang: 10,
    },
  },
  slash: { frames: slash, anims: { swing: { from: 0, to: 2, speed: 20 } } },
  crystal: { frames: [crystal] },
  moth: { frames: moth, anims: { flap: { from: 0, to: 3, loop: true, speed: 12 } } },
  bug: { frames: bugFrames, anims: { walk: { from: 0, to: 1, loop: true, speed: 6 } } },
  crab: { frames: crabFrames, anims: { walk: { from: 0, to: 1, loop: true, speed: 6 } } },
  tablet: { frames: tablet },
  bench: { frames: [bench] },
  lantern: { frames: lantern },
  'glyph-github': { frames: [glyphs.github] },
  'glyph-linkedin': { frames: [glyphs.linkedin] },
  'glyph-twitter': { frames: [glyphs.twitter] },
};
