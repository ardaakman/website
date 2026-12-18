// People who stroll about the about and blog rooms. Each walks back and forth near its own spot,
// stops now and then, and stops and turns to you when you come near, so you can talk.
export const VILLAGER = { speed: 14, range: 14, notice: 60 };

export function makeVillager(homeX) {
  return { home: homeX, x: homeX, dir: Math.random() < 0.5 ? -1 : 1, pause: Math.random() * 2, walking: false, hop: 0 };
}

export function stepVillager(v, dt, playerX, rnd = Math.random) {
  if (Math.abs(playerX - v.x) < VILLAGER.notice) {
    v.walking = false;
    v.dir = playerX < v.x ? -1 : 1;
    return v;
  }
  if (v.pause > 0) {
    v.pause -= dt;
    v.walking = false;
    return v;
  }
  v.walking = true;
  v.x += v.dir * VILLAGER.speed * dt;
  if (Math.abs(v.x - v.home) >= VILLAGER.range) {
    v.x = v.home + Math.sign(v.x - v.home) * VILLAGER.range;
    v.dir = -v.dir;
    v.pause = 1 + rnd() * 2;
  } else if (rnd() < dt * 0.25) {
    v.pause = 0.8 + rnd() * 1.5; // a short look around
  }
  return v;
}
