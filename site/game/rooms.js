// Rooms: each has its own hash address and is laid out from site data.
import { PASSAGES, GROUND_Y, POND, HUB_WIDTH, DECK_Y } from './world.js';

export { POND, HUB_WIDTH };
export const ROOMS = ['hub', 'about', 'projects', 'blog', 'socials', 'island', 'burrow'];

// The island: open sea on the left with the boat, a sandy shore from shoreX on.
export const ISLAND = { shoreX: 112, boatX: 36, boatW: 52 };

export function parseRoute(hash) {
  const name = (hash || '').replace(/^#\/?/, '').replace(/\/$/, '');
  return ROOMS.includes(name) && name !== 'hub' ? name : 'hub';
}

export function hashFor(room) {
  return room === 'hub' ? '#/' : `#/${room}`;
}

const KIND = { about: 'stone', projects: 'shrine', blog: 'stele' };

// Who you talk to. People stroll about the about and blog rooms; in the socials room small animals
// hold up the links. The thing kinds keep their old names (stone, stele, linksign) for what they do.
export const PEOPLE = ['gardener', 'baker', 'scholar', 'sailor'];
export const CREATURES = ['owl', 'frog', 'snail', 'hedgehog'];
const FIRST_PERSON = { about: 0, blog: 2 };
const personFor = (room, i) => PEOPLE[(FIRST_PERSON[room] + i) % PEOPLE.length];
const creatureFor = (i) => CREATURES[(2 + i) % CREATURES.length];
const SPACING = 72;
const START_X = 64;

// In the socials room the walkway starts here; left of it is open air where the moth waits.
export const SOCIALS_EDGE = 40;

// Stretches of floor where critters may wander, clear of the lift shaft and the open air.
export function groundSegments(room, width) {
  if (room === 'hub') return [[70, 152], [198, POND.jettyStart - 6]];
  if (room === 'socials') return [[SOCIALS_EDGE + 6, width - 8]];
  if (room === 'blog') return [[46, width - 8]];
  // On the island the crabs keep off the hole and its shovel (x 228-270).
  if (room === 'island') return [[ISLAND.shoreX + 30, 222], [276, width - 10]];
  if (room === 'burrow') return []; // no bugs underground
  return [[44, width - 8]];
}

// The way back, at the left end of the room. Same kind as the entrance that leads in.
function exitFor(room) {
  // The burrow under the island: you leave up through the hole you dropped in by.
  if (room === 'burrow') return { id: 'burrow-exit', kind: 'hole', to: 'island', back: true, x: 16, y: GROUND_Y - 6, w: 24, h: 6 };
  const kind = PASSAGES[room];
  const base = { id: `${room}-exit`, kind, to: 'hub', back: true };
  if (kind === 'boat') return { ...base, x: ISLAND.boatX, y: DECK_Y, w: ISLAND.boatW, h: 6 };
  if (kind === 'lift') return { ...base, x: 8, y: GROUND_Y, w: 30, h: 6 };
  if (kind === 'moth') return { ...base, x: 28, y: GROUND_Y - 34, w: 34, h: 24 };
  if (kind === 'door') return { ...base, x: 6, y: GROUND_Y - 40, w: 30, h: 40 };
  return { ...base, x: 6, y: GROUND_Y - 38, w: 30, h: 38 };
}

// width = max(320, 64 + 72 per item). Things stand on the ground, spaced 72 px.
// The socials room has a creature per link on the walkway, with the bench beside them.
// How high the burrow's wall niches hold their finds above the floor.
export const NICHE_SHELF = 18;

export function roomLayout(room, items) {
  const exit = exitFor(room);
  if (room === 'island') {
    return { width: 320, things: [
      exit,
      // A hole dug in the sand, with the shovel stuck beside it. Down it is the burrow.
      { id: 'hole', kind: 'hole', to: 'burrow', x: 228, y: GROUND_Y - 4, w: 20, h: 4 },
      { id: 'hammock', kind: 'bench', x: 156, y: GROUND_Y - 10, w: 30, h: 10, hammock: true },
    ] };
  }
  if (room === 'burrow') {
    // One find per current interest, each on the shelf of a niche carved in the wall.
    const finds = items.map((item, i) => ({ id: `find-${item.id}`, kind: 'interest', x: 70 + i * 64, y: GROUND_Y - NICHE_SHELF - 12, w: 16, h: 12, item }));
    return { width: 320, things: [exit, ...finds] };
  }
  if (room === 'socials') {
    const signs = items.map((l, i) => ({
      id: `sign-${l.id}`, kind: 'linksign', link: l.id, creature: creatureFor(i), x: 84 + i * 44, y: GROUND_Y - 24, w: 20, h: 24,
    }));
    return { width: 320, things: [exit, ...signs, { id: 'bench', kind: 'bench', x: 236, y: GROUND_Y - 10, w: 30, h: 10 }] };
  }
  if (!items.length) {
    return { width: 320, things: [exit, { id: `${room}-empty`, kind: 'engraving', x: 132, y: 112, w: 56, h: 36, item: null }] };
  }
  const width = Math.max(320, START_X + SPACING * items.length);
  const offset = width === 320 ? (320 - SPACING * items.length) / 2 + 12 : START_X;
  const things = items.map((item, i) => ({
    id: `${room}-${i}`,
    kind: KIND[room],
    ...(room in FIRST_PERSON ? { person: personFor(room, i) } : {}),
    x: Math.round(offset + SPACING * i),
    y: GROUND_Y - 30,
    w: 24,
    h: 30,
    item,
  }));
  return { width, things: [exit, ...things] };
}

// Back from a blog post you stand just left of the one who holds it, facing them. Hosts may drop
// ".html" or add a "/" to the address, so compare without those.
const postPath = (u) => (u || '').replace(/\/$/, '').replace(/\.html$/, '');
export function returnSpot(things, url) {
  if (!url) return null;
  const t = things.find((x) => x.item?.url && postPath(x.item.url) === postPath(url));
  return t ? { x: t.x + t.w / 2 - 14, facing: 1 } : null;
}
