// Pixel art as text maps. One char is one pixel; '.' is transparent.
// The character is original: a small dark cloak with a pale mask and two short horns.

export const PALETTE = {
  k: '#0b1414', // outline / deepest shadow
  H: '#3b2a20', // hair
  j: '#5a4030', // hair light
  S: '#eab890', // skin
  z: '#c98f66', // skin shade
  W: '#ffffff', // eye white
  e: '#1d2a44', // eye
  m: '#9c5a45', // mouth
  r: '#e8643f', // hoodie
  R: '#b8462c', // hoodie shade
  b: '#2f3a56', // trousers
  B: '#222a40', // trousers shade
  x: '#f4f1e0', // shoes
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
// A blocky figure: square head, hoodie, trousers. Faces right; the game flips it for left.
const HEAD = [
  '..HHHHHHHH..',
  '..HHHHHHjH..',
  '..HHSSSSSS..',
  '..HSSSSSSS..',
  '..SSSWeSWe..',
  '..SSSSSSzS..',
  '..SSSSmmmS..',
  '..zSSSSSSS..',
];
const TORSO = [
  '..rrrrrrrr..',
  '.rRrrrrrrRr.',
  '.rRrrrrrrRr.',
  '.rRrRRRRrRr.',
  '.SS.RRRR.SS.',
];
const LEGS = {
  stand: ['...bbbbbb...', '...bbBbbB...', '...xxxxxx...'],
  w0: ['...bbbbbb...', '..bbB..bbB..', '.xxx....xxx.'],
  w1: ['...bbbbbb...', '...bbBbbB...', '...xxx.xxx..'],
  w2: ['...bbbbbb...', '..Bbb..Bbb..', '.xxx....xxx.'],
  w3: ['...bbbbbb...', '...Bbb.Bbb..', '..xxx.xxx...'],
};
const swing = (front) => [TORSO[0], TORSO[1], TORSO[2], front ? '.rRrRRRRrRSS' : 'SSRrRRRRrRr.', front ? '.SS.RRRR....' : '....RRRR.SS.'];
const idle0 = [...HEAD, ...TORSO, ...LEGS.stand];
const idle1 = ['............', ...HEAD, TORSO[0], TORSO[1], TORSO[3], TORSO[4], ...LEGS.stand];
const walk = [
  [...HEAD, ...swing(true), ...LEGS.w0],
  [...HEAD, ...TORSO, ...LEGS.w1],
  [...HEAD, ...swing(false), ...LEGS.w2],
  [...HEAD, ...TORSO, ...LEGS.w3],
];
const jump = [
  ...HEAD.slice(0, 6),
  'SS' + HEAD[6].slice(2, 10) + 'SS',
  'rr' + HEAD[7].slice(2, 10) + 'rr',
  'rrrrrrrrrrrr', '..rRrrrrRr..', '..rrrrrrrr..', '..RRRRRRRR..',
  '...bbbbbb...', '..bbB..bbB..', '..xxx..xxx..', '............',
];
const fall = [
  ...HEAD,
  'SrrrrrrrrrrS', '.rrRrrrrRrr.', '..rrrrrrrr..', '..RRRRRRRR..',
  '...bbbbbb...', '..bbB..bbB..', '.xxx....xxx.', '............',
];
const strike = [
  ...HEAD,
  '..rrrrrrrr..', '.rRrrrrrrrrr', '.rRrrrrrrrSS', '.rRrRRRR....', '.SS.RRRR....',
  ...LEGS.w0,
];
const sit = [
  '............', '............', ...HEAD,
  '..rrrrrrrr..', '.rRrrrrrrRr.', '.SSRRRRRRSS.',
  '..bbbbbbbbb.', '.........bB.', '.........xx.',
];
// Climbing, seen from behind: all hair, arms reaching up in turn.
const BACK = ['..HHHHHHHH..', '..HHHHHHjH..', '..HHHHHHHH..', '..HHHHHHHH..', '..HHHHHHHH..', '..HHHHHHHH..', '..zHHHHHHz..', '..SSSSSSSS..'];
const climb = (left) => [
  left ? '.SS.........' : '.........SS.',
  left ? '.rr.........' : '.........rr.',
  ...BACK.slice(0, 6),
  left ? '.rrrrrrrrrRr' : 'rRrrrrrrrrr.',
  ...TORSO.slice(1, 4),
  left ? '....RRRR.SS.' : '.SS.RRRR....',
  left ? '...bbbbbb...' : '...bbbbbb...',
  left ? '...bB..bbB..' : '...bbB..bB..',
  left ? '...xx..xxx..' : '...xxx..xx..',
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

// ---------- link glyphs (7 x 7), shown when a crystal shatters ----------
const glyphs = {
  github: ['..GGG..', '.GGGGG.', 'GG.G.GG', 'GGGGGGG', 'GGGGGGG', '.G.G.G.', '..G.G..'],
  linkedin: ['GGGGGGG', 'G.GGGGG', 'GGGGGGG', 'G.G..GG', 'G.G.G.G', 'G.G.G.G', 'GGGGGGG'],
  twitter: ['G.....G', '.G...G.', '..G.G..', '...G...', '..G.G..', '.G...G.', 'G.....G'],
};

export const SPRITES = {
  player: {
    frames: [idle0, idle1, ...walk, jump, fall, strike, sit, climb(true), climb(false)],
    anims: {
      idle: { from: 0, to: 1, loop: true, speed: 1.6 },
      walk: { from: 2, to: 5, loop: true, speed: 10 },
      jump: 6,
      fall: 7,
      strike: 8,
      sit: 9,
      climb: { from: 10, to: 11, loop: true, speed: 6 },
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
