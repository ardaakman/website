// Small garden bugs that wander the ground. A strike makes them flinch and knocks them back;
// enough strikes pop them, and they come back a little later somewhere else on their stretch.
// They never hurt the player.
export const CRITTER = { hp: 3, speed: 9, knock: 90, friction: 6, flinch: 0.3, respawn: 5 };

// Each room has its own kind of bug: blue beetles in the garden, ladybirds in the about room,
// gold beetles by the projects, violet ones in the moonlit blog, green ones up in the tree,
// and crabs on the island.
const CRITTER_SPRITES = { hub: 'bug', about: 'bug-red', projects: 'bug-gold', blog: 'bug-violet', socials: 'bug-green', island: 'crab' };
export function critterSprite(room) {
  return CRITTER_SPRITES[room] ?? 'bug';
}

export function makeCritter({ id, x, minX, maxX }) {
  return { id, x, minX, maxX, dir: 1, vx: 0, hp: CRITTER.hp, dead: false, deadFor: 0, flinchFor: 0 };
}

// fromDir: +1 when the strike comes from the left (knocks right), -1 from the right.
// Returns false when the strike does nothing (already popped, or still flinching).
export function hitCritter(c, fromDir) {
  if (c.dead || c.flinchFor > 0) return false;
  c.hp -= 1;
  c.vx = fromDir * CRITTER.knock;
  c.dir = fromDir;
  c.flinchFor = CRITTER.flinch;
  if (c.hp <= 0) {
    c.dead = true;
    c.deadFor = CRITTER.respawn;
  }
  return true;
}

export function stepCritter(c, dt, rnd = Math.random) {
  if (c.dead) {
    c.deadFor -= dt;
    if (c.deadFor <= 0) {
      c.dead = false;
      c.hp = CRITTER.hp;
      c.vx = 0;
      c.flinchFor = 0;
      c.x = c.minX + rnd() * (c.maxX - c.minX);
    }
    return;
  }
  c.flinchFor = Math.max(0, c.flinchFor - dt);
  const walk = c.flinchFor > 0 ? 0 : c.dir * CRITTER.speed;
  c.x += (walk + c.vx) * dt;
  c.vx *= Math.max(0, 1 - CRITTER.friction * dt);
  if (Math.abs(c.vx) < 1) c.vx = 0;
  if (c.x <= c.minX) { c.x = c.minX; c.dir = 1; c.vx = 0; }
  if (c.x >= c.maxX) { c.x = c.maxX; c.dir = -1; c.vx = 0; }
  // Now and then turn around on its own, about once every five seconds.
  if (c.flinchFor === 0 && rnd() < 0.2 * dt) c.dir = -c.dir;
}
