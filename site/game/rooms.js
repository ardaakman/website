// Rooms: each has its own hash address and is laid out from site data.
export const ROOMS = ['hub', 'about', 'projects', 'blog'];

export function parseRoute(hash) {
  const name = (hash || '').replace(/^#\/?/, '').replace(/\/$/, '');
  return ROOMS.includes(name) && name !== 'hub' ? name : 'hub';
}

export function hashFor(room) {
  return room === 'hub' ? '#/' : `#/${room}`;
}

const KIND = { about: 'stone', projects: 'shrine', blog: 'stele' };
const SPACING = 72;
const START_X = 64;

// width = max(320, 64 + 72 per item). Things stand on the ground, spaced 72 px.
export function roomLayout(room, items) {
  if (!items.length) {
    return { width: 320, things: [{ id: `${room}-empty`, kind: 'engraving', x: 132, y: 112, w: 56, h: 36, item: null }] };
  }
  const width = Math.max(320, START_X + SPACING * items.length);
  const offset = width === 320 ? (320 - SPACING * items.length) / 2 + 12 : START_X;
  const things = items.map((item, i) => ({
    id: `${room}-${i}`,
    kind: KIND[room],
    x: Math.round(offset + SPACING * i),
    y: 148 - 30,
    w: 24,
    h: 30,
    item,
  }));
  return { width, things };
}
