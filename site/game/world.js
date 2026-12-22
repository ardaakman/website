// Hub layout and the rules for which action opens what.
// Coordinates are in the 320x180 logical screen. y grows downward.
export const W = 320;
export const H = 180;
export const GROUND_Y = 148;
export const CEILING_Y = 34;
export const SPAWN = { x: 14, y: GROUND_Y - 16 };

// Each room is entered and left through the same kind of passage.
// The secret island is a boat ride from the pond at the hub's right end.
export const PASSAGES = { about: 'door', socials: 'moth', blog: 'lift', projects: 'gate', island: 'boat' };
// What takes you through a passage: going in, and coming back the same way. 'land' means
// landing on the boat's deck.
// The island's hole: down into it, and up out through the burrow's roof.
const ENTER_KEY = { door: 'up', gate: 'up', lift: 'down', moth: 'up', boat: 'land', hole: 'down' };
const LEAVE_KEY = { door: 'up', gate: 'up', lift: 'up', moth: 'down', boat: 'land', hole: 'up' };

// The hub runs on past the first screen to a pond: grass, a wooden jetty, then water with a
// boat a running jump off the jetty's end. The gap is wide enough that walking off the end
// splashes in, and the boat reaches the wall, so a long jump cannot overshoot it.
export const HUB_WIDTH = 548;
export const POND = { jettyStart: 420, jettyEnd: 460, boatX: 484, boatW: 52 };
export const DECK_Y = GROUND_Y + 4; // a boat's deck sits a little below the jetty and the shore

export const THINGS = [
  { id: 'door-about', kind: 'door', to: 'about', x: 36, y: GROUND_Y - 40, w: 30, h: 40 },
  { id: 'moth-socials', kind: 'moth', to: 'socials', x: 100, y: GROUND_Y - 34, w: 24, h: 24 },
  { id: 'lift-blog', kind: 'lift', to: 'blog', x: 160, y: GROUND_Y, w: 30, h: 6 },
  { id: 'gate-projects', kind: 'gate', to: 'projects', x: 232, y: GROUND_Y - 38, w: 30, h: 38 },
  // Leafy bushes at the right edge of the garden. You walk through them, and the view pans to the pond.
  { id: 'pond-bush', kind: 'bush', x: 294, y: GROUND_Y - 34, w: 44, h: 34 },
  { id: 'boat-island', kind: 'boat', to: 'island', x: POND.boatX, y: DECK_Y, w: POND.boatW, h: 6 },
];

const RULES = {
  linksign: { up: 'link' },
  bench: { up: 'hello' },
  interest: { up: 'interest' },
  wolf: { up: 'chat' },
  stone: { up: 'read' },
  shrine: { up: 'project' },
  stele: { up: 'post' },
};

// A passage (a thing with `to`) answers 'travel'; everything else follows RULES.
export function triggerFor(thing, event) {
  if (thing.to) return (thing.back ? LEAVE_KEY : ENTER_KEY)[thing.kind] === event ? 'travel' : null;
  return RULES[thing.kind]?.[event] ?? null;
}

// What a click on a thing does: the same as its key.
export function clickFor(thing) {
  if (thing.to) return 'travel';
  return Object.values(RULES[thing.kind] ?? {})[0] ?? null;
}

// Returns a function that lets each key through at most once per cooldown.
export function createGate(cooldownMs = 800, now = () => performance.now()) {
  const last = new Map();
  return (key) => {
    const t = now();
    if (last.has(key) && t - last.get(key) < cooldownMs) return false;
    last.set(key, t);
    return true;
  };
}

export function canMove({ panelOpen, transitioning }) {
  return !panelOpen && !transitioning;
}

// True when two {x, y, w, h} boxes share some area.
export function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// The area a strike reaches: in front of the traveller, from above the head to the feet. In the
// air it also reaches down, so a strike while hopping still hits a bug on the ground.
export function strikeBox(pos, facing, grounded) {
  const x = facing > 0 ? pos.x - 4 : pos.x - 18;
  return { x, y: pos.y - 30, w: 22, h: grounded ? 32 : 48 };
}
