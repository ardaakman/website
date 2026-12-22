// What is in front of what, back to front. Every drawn thing takes its depth from here, so the
// order can be read (and tested) in one place.
const ORDER = [
  'sky', 'far', 'beams', 'mid', 'mistBack',
  'floor',
  'hanging', // vines, lanterns and ropes: their tops go up behind the canopy
  'niche', 'cave', // the burrow's finds, then its roof, floor and torches
  'prop', // door frame, arch, shrine, bench, the back of the bush
  'rider', // someone stepping through a doorway: in front of the frame, behind the leaf
  'propFront', // door leaf, gate bars
  'water', 'boat', 'jetty', 'splash', 'lift',
  'people', // people and animals: see laneZ
  'critter', 'hole', 'petal',
  'player',
  'carried', // hanging from the moth, so the moth covers the hands
  'moth',
  'holeFront', // the sand in front of the island's pit, its heap and shovel: nearer than the path
  'grassNear', // blades in front of everyone's feet
  'bushFront',
  'canopy', // the leafy ceiling hides rope tops, and whoever flies up through it
  'effect', 'air',
  'foreground', // dark ferns along the bottom edge, nearest to you
];
export const Z = Object.fromEntries(ORDER.map((name, i) => [name, (i - ORDER.indexOf('player')) * 10]));

// People share the ground on three lanes a pixel apart. Whoever stands lower on the screen is nearer,
// so two who cross overlap the same way every time.
const LANES = [0, 2, 1];
export const laneFor = (i) => LANES[i % LANES.length];
export const laneZ = (lane) => Z.people + lane;
