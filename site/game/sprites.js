// Pixel art as text maps. One char is one pixel; '.' is transparent.
// The character is original: a small dark cloak with a pale mask and two short horns.

export const PALETTE = {
  k: '#14181c', // outline / deepest shadow
  H: '#3b2a20', // hair
  j: '#5a4030', // hair light
  S: '#eab890', // skin
  z: '#c98f66', // skin shade
  e: '#14181c', // eyes
  w: '#bfe6f2', // glasses lens
  R: '#d9493a', // scarf
  r: '#f07a5e', // scarf light
  U: '#2c3e5c', // tunic
  m: '#3d5478', // tunic light
  b: '#3a2a20', // boots
  W: '#f3e6c8', // cream (bug shine, the baker's apron)
  L: '#b9a3d6', // lavender (the scholar's robe)
  E: '#7a5aa8', // purple (the scholar's robe)
  F: '#f4f1e0', // moth fuzz
  J: '#d4f2c4', // luna moth wing
  K: '#8fd19a', // luna moth wing edge and tails
  Z: '#ffcf6b', // luna moth eyespot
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
  c: '#b07850', // villager skin
  d: '#8a5a3a', // villager skin shade
  x: '#c4553a', // red hair
  X: '#e07a52', // red hair light
  h: '#2b2b33', // black hair
  l: '#4a4a58', // black hair light
  B: '#ff8f5c', // orange scarf
  s: '#a9b0bc', // wolf grey
};

// ---------- character (12 x 16) ----------
// A small traveller: dark hair, glasses, a beard, red scarf, navy tunic, outlined like the rest of the art.
// Faces right; the game flips it for left. The scarf end trails behind and flutters.
const HEAD = [
  '...kkkkkk...',
  '..kHHHHHHk..',
  '.kHHHHHHjHk.',
  '.kHSSSSSSSk.',
  '.kSSkwekwek.', // glasses: two lenses with the eyes behind
  '.kHSSSSSSSk.', // cheeks, so the eyes sit clear of the beard
  '.kHHHHzHHHk.', // beard, with the mouth
  '..kHHHHHHk..',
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
const body = (scarf, hands, legs, head = HEAD) => [...head, UECK, ...SCARF[scarf], hands, HEM, ...LEGS[legs]];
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
  '..kSk..kSk..', '..kUk..kUk..', ...HEAD.slice(0, 6), '.kHHHHzHHHk.', UECK,
  '.kRRRRRRRRk.', '.kUUUUUUUUk.', '..kUUUUUUk..', '...kbkkbk...', '...kbkkbk...', '...kk..kk...',
];

// ---------- people (12 x 16) ----------
// The villagers you talk to: the traveller's body with their own head and colours, and no glasses
// or beard. Heads use the same letters as the traveller's (H hair, S skin, U for a hood), then the
// whole frame is recoloured.
const HEADS = {
  short: ['...kkkkkk...', '..kHHHHHHk..', '.kHHHHHHjHk.', '.kHSSSSSSSk.', '.kHSSeSSeSk.', '.kHSSSSSSSk.', '.kHSSSzSSSk.', '..kSSSSSSk..'],
  hat: ['...kyyyyk...', '..kyiiiiyk..', 'kyyyyyyyyyyk', '.kHSSSSSSSk.', '.kHSSeSSeSk.', '.kHSSSSSSSk.', '.kHSSSzSSSk.', '..kSSSSSSk..'],
  bun: ['..kkkkkkk...', '.kHHHHHHHk..', 'kHHHHHHHjHk.', 'kHHSSSSSSSk.', 'kHHSSeSSeSk.', 'kHHSSSSSSSk.', '.kHSSSzSSSk.', '..kSSSSSSk..'],
  hood: ['...kkkkkk...', '..kUUUUUUk..', '.kUUUUUUmUk.', '.kUSSSSSSUk.', '.kUSeSSeSUk.', '.kUSSSSSSUk.', '.kUSSzSSSUk.', '..kUUUUUUk..'],
};
function person(head, colours) {
  const h = HEADS[head];
  const frames = [
    body('low', HAUDS.down, 'stand', h),
    ['............', ...h, UECK, SCARF.low[0], SCARF.low[1], HAUDS.down, HEM, ...LEGS.stand],
    body('low', HAUDS.fwd, 'w0', h),
    body('high', HAUDS.down, 'w1', h),
    body('low', HAUDS.back, 'w0', h),
    body('high', HAUDS.down, 'w1', h),
  ];
  const paint = (row) => [...row].map((ch) => colours[ch] ?? ch).join('');
  return frames.map((f) => f.map(paint));
}
const PEOPLE_SPRITES = {
  // A straw hat, a green smock and a yellow scarf.
  gardener: person('hat', { H: 'M', j: 'N', U: 'V', m: 'v', R: 'n', r: 'y' }),
  // Red hair, a cream apron and a pink scarf.
  baker: person('short', { H: 'x', j: 'X', U: 'q', m: 'W', R: 'f', r: 'P' }),
  // A purple hood and robe, a parchment scarf, darker skin.
  scholar: person('hood', { U: 'E', m: 'L', R: 'q', r: 'q', S: 'c', z: 'd' }),
  // Black hair in a bun, a sea-blue coat and an orange scarf.
  sailor: person('bun', { H: 'h', j: 'l', U: 'D', m: 'C', R: 'B', r: 'y' }),
};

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

// ---------- creatures you talk to ----------
// Small and round, facing right like the traveller; the game turns them toward you. Frame 1 is a
// blink (or, for the snail, its eye stalks swaying).
const owl = [
  ['..k......k..', '..kk....kk..', '..kMMMMMMk..', '.kMMMMMMMMk.', '.kMnnMMnnMk.', '.kMnkMMnkMk.', '.kMMMiiMMMk.',
    '.kNMMiMMMNk.', 'kMNqqNNqqNMk', 'kMqNqqqqNqMk', 'kMNqqNNqqNMk', '.kMqqqqqqMk.', '..kMMMMMMk..', '...kIk.kIk..'],
  ['..k......k..', '..kk....kk..', '..kMMMMMMk..', '.kMMMMMMMMk.', '.kMMMMMMMMk.', '.kMkkMMkkMk.', '.kMMMiiMMMk.',
    '.kNMMiMMMNk.', 'kMNqqNNqqNMk', 'kMqNqqqqNqMk', 'kMNqqNNqqNMk', '.kMqqqqqqMk.', '..kMMMMMMk..', '...kIk.kIk..'],
];
const frog = [
  ['..kkk....kkk..', '.kGGkk..kGGkk.', 'kvvvvvkkvvvvvk', 'kvvvvvvvvvvvvk', 'kfvvkkkkkkvvfk',
    'kVvvvvvvvvvvVk', 'kVVvvvvvvvvVVk', '.kVVVVVVVVVVk.', 'kVVkVVVVVVkVVk', 'kkk.kkkkkk.kkk'],
  ['..kkk....kkk..', '.kkkkk..kkkkk.', 'kvvvvvkkvvvvvk', 'kvvvvvvvvvvvvk', 'kfvvkkkkkkvvfk',
    'kVvvvvvvvvvvVk', 'kVVvvvvvvvvVVk', '.kVVVVVVVVVVk.', 'kVVkVVVVVVkVVk', 'kkk.kkkkkk.kkk'],
];
const snail = [
  ['..........k.k.', '..kkkk....k.k.', '.kpoooOk..kqk.', 'kpokkoOOk.kqqk', 'kokpokoOkkqqqk',
    'koppppOkqqqqk.', '.kOOOOkqqqqqqk', 'kqqqqqqqqqqqk.', '.kkkkkkkkkkk..'],
  ['.........k..k.', '..kkkk....k.k.', '.kpoooOk..kqk.', 'kpokkoOOk.kqqk', 'kokpokoOkkqqqk',
    'koppppOkqqqqk.', '.kOOOOkqqqqqqk', 'kqqqqqqqqqqqk.', '.kkkkkkkkkkk..'],
];
const hedgehog = [
  ['...kQkQkQk....', '..kQMQMQMQMk..', '.kQMQMQMQMQMk.', 'kQMQMQMQMQMNSk', 'kMQMQMQMQNSkSk',
    'kQMQMQMQMNSSfk', '.kNNNNNNNNSSk.', '..kSk..kSk....'],
  ['...kQkQkQk....', '..kQMQMQMQMk..', '.kQMQMQMQMQMk.', 'kQMQMQMQMQMNSk', 'kMQMQMQMQNSzSk',
    'kQMQMQMQMNSSfk', '.kNNNNNNNNSSk.', '..kSk..kSk....'],
];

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
      row += Math.hypot(lx - 4, y - t) < 1.6 ? 'Z' : lx < 3 || Math.hypot(lx - 4, y - t) < 2.6 ? 'K' : 'J';
    }
    rows.push(row);
  }
  // A luna moth's two long tails, trailing below the body and swaying as the wings beat.
  const sway = t < 7 ? 0 : 1;
  for (const [y, lx] of [[13, 8 + sway], [14, 8 + sway], [15, 7 + sway]]) {
    rows[y] = [...rows[y]].map((ch, x) => (x === lx || x === W - 1 - lx ? 'K' : ch)).join('');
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
// The other rooms' bugs: the same beetle in other shell colours (shell, shell shade).
const shell = (light, dark) => bugFrames.map((f) => f.map((r) => r.replace(/C/g, light).replace(/D/g, dark)));
const bugKinds = { red: shell('R', 'k'), gold: shell('i', 'I'), violet: shell('L', 'E'), green: shell('v', 'V') };

// ---------- the wolf in the blog room (22 x 13), facing right, 2 walking frames ----------
// A real wolf, but a friendly one: head up on its neck, upright ears, a long snout, a dark eye,
// a soft grey coat with a pale belly, the tail held up, and long legs.
const wolfTop = [
  '...............k.k....',
  '..............klklk...',
  '.kk..........ksssssk..',
  'kWsk.........ksssesssk',
  '.ksk........kssssssssk',
  '..kskkkkkkkksssWkkk...',
  '...kssllllsssssWWk....',
  '...ksssssssssssssWWk..',
  '...ksssssssssssssWk...',
  '....kWWWWWWWWWWWWk....',
  '....ksk.......ksk.....',
];
const wolf = [
  [...wolfTop, '....ks........ks......', '....kk........kk......'],
  [...wolfTop, '...ks..........ks.....', '..kk............kk....'],
];

// ---------- island crab (8 x 6), walks sideways like the bug ----------
const crab = [
  ['.R....R.', 'RRk..kRR', '.kRRRRk.', 'kRrRRrRk', '.kkkkkk.', 'k.k..k.k'],
  ['R......R', '.Rk..kR.', '.kRRRRk.', 'kRrRRrRk', '.kkkkkk.', '.k.kk.k.'],
];
const crabFrames = [...crab, flash(crab[0])];

// ---------- finds in the burrow (12 x 12), one per current interest ----------
const finds = {
  // An old red book with a gold clasp.
  book: ['............', '..kkkkkkkk..', '.kRRRRRRRqk.', '.kRrrrrrRqk.', '.kRRRRRRRqk.', '.kRRiiRRRqk.',
    '.kRRiiRRRqk.', '.kRRRRRRRqk.', '.kRrrrrrRqk.', '.kRRRRRRRqk.', '..kkkkkkkk..', '............'],
  // A small round robot with an antenna and one bright eye.
  robot: ['.....k......', '.....y......', '...kkkkkk...', '..kttttttk..', '..ktkYYktk..', '..kttttttk..',
    '...kkkkkk...', '.kkTTTTTTkk.', 'kTkTiTTiTkTk', '..kTTTTTTk..', '..kTk..kTk..', '..kk....kk..'],
  // A pink brain, with its folds.
  brain: ['............', '...kkkkkk...', '..kaPaaPak..', '.kaPaAaaPak.', '.kPaaAPaAak.', 'kaaAaPaaAaak',
    'kaPaaAaPaaAk', 'kaaPaaAaaPak', '.kAaaPaaAak.', '..kkaaAakk..', '.....kAk....', '.....kk.....'],
  // A ballot box with a paper going in.
  ballot: ['....kkkk....', '....kqqk....', '....kqOk....', '.kkkkqqkkkk.', '.kCCkkkkCCk.', '.kCCCCCCCCk.',
    '.kCGGGGGGCk.', '.kCGRGRGGCk.', '.kCGGGGGGCk.', '.kCCCCCCCCk.', '.kDDDDDDDDk.', '.kkkkkkkkkk.'],
};

// ---------- link glyphs (7 x 7), in the socials creatures' speech bubbles ----------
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
  moth: { frames: moth, anims: { flap: { from: 0, to: 3, loop: true, speed: 12 } } },
  bug: { frames: bugFrames, anims: { walk: { from: 0, to: 1, loop: true, speed: 6 } } },
  ...Object.fromEntries(Object.entries(bugKinds).map(([name, frames]) => [`bug-${name}`, { frames }])),
  wolf: { frames: wolf },
  crab: { frames: crabFrames, anims: { walk: { from: 0, to: 1, loop: true, speed: 6 } } },
  ...Object.fromEntries(Object.entries(PEOPLE_SPRITES).map(([name, frames]) => [`person-${name}`, {
    frames,
    anims: { idle: { from: 0, to: 1, loop: true, speed: 1.6 }, walk: { from: 2, to: 5, loop: true, speed: 8 } },
  }])),
  'creature-owl': { frames: owl },
  'creature-frog': { frames: frog },
  'creature-snail': { frames: snail },
  'creature-hedgehog': { frames: hedgehog },
  bench: { frames: [bench] },
  lantern: { frames: lantern },
  ...Object.fromEntries(Object.entries(finds).map(([name, f]) => [`find-${name}`, { frames: [f] }])),
  'glyph-github': { frames: [glyphs.github] },
  'glyph-linkedin': { frames: [glyphs.linkedin] },
  'glyph-twitter': { frames: [glyphs.twitter] },
};
