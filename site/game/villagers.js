// People (and, in the socials room, animals) who wander about their room. Each picks a spot
// somewhere in the room, walks there, looks around for a while, and picks another. When you come
// near, they stop and turn to you, so you can talk.
export const VILLAGER = { speed: 16, notice: 36, apart: 20 };
// Animals keep their own pace: the snail barely moves, the frog is quick.
export const CREATURE_SPEED = { owl: 10, frog: 15, snail: 5, hedgehog: 12 };

export function makeVillager(homeX, { minX, maxX, speed = VILLAGER.speed }, rnd = Math.random) {
  return { x: homeX, minX, maxX, speed, target: homeX, dir: rnd() < 0.5 ? -1 : 1, pause: rnd() * 2, walking: false, hop: 0 };
}

// Nobody stops right in front of someone else: `others` are the people sharing the room.
export function stepVillager(v, dt, playerX, rnd = Math.random, others = []) {
  if (Math.abs(playerX - v.x) < VILLAGER.notice) {
    v.walking = false;
    v.dir = playerX < v.x ? -1 : 1;
    return v;
  }
  if (v.pause > 0) {
    v.pause -= dt;
    v.walking = false;
    if (v.pause <= 0) v.target = v.minX + rnd() * (v.maxX - v.minX);
    return v;
  }
  const d = v.target - v.x;
  if (Math.abs(d) < 1) {
    if (others.some((o) => o !== v && !o.walking && Math.abs(o.x - v.x) < VILLAGER.apart)) {
      v.target = v.minX + rnd() * (v.maxX - v.minX);
      return v;
    }
    v.walking = false;
    v.pause = 1.5 + rnd() * 3;
    return v;
  }
  v.walking = true;
  v.dir = Math.sign(d);
  v.x += v.dir * Math.min(Math.abs(d), v.speed * dt);
  v.x = Math.min(v.maxX, Math.max(v.minX, v.x));
  return v;
}
