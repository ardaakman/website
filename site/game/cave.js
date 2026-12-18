// The beings of the burrow under the island. Pure logic, no drawing, so the tests can run it.

// A bat hangs at its roost. When you walk under it, it flies a loop out and back, then rests a
// moment before it can be startled again.
export const BAT = { startle: 14, reach: 50, drop: 30, flight: 2.5, rest: 1.5 };

export function makeBat(x, y) {
  return { x, y, homeX: x, homeY: y, flying: false, t: 0, dir: 1, rest: 0 };
}

// Moves the bat on by `dt` seconds. Returns true on the frame it is startled.
export function stepBat(b, dt, playerX, rnd = Math.random) {
  if (!b.flying) {
    b.rest = Math.max(0, b.rest - dt);
    if (b.rest > 0 || Math.abs(playerX - b.homeX) >= BAT.startle) return false;
    b.flying = true;
    b.t = 0;
    b.dir = rnd() < 0.5 ? -1 : 1;
    return true;
  }
  b.t += dt;
  if (b.t >= BAT.flight) {
    Object.assign(b, { flying: false, x: b.homeX, y: b.homeY, rest: BAT.rest });
    return false;
  }
  const s = Math.sin((Math.PI * b.t) / BAT.flight); // 0 at the roost, 1 at the far end of the loop
  b.x = b.homeX + b.dir * BAT.reach * s;
  b.y = b.homeY + BAT.drop * s + Math.sin(b.t * 9) * 3 * s;
  return false;
}

// Eyes in the dark: open most of the time, a blink every few seconds, and shut while you are near.
export const EYES = { shy: 40, every: 4, blink: 0.15 };

export function eyesOpen(eye, playerX, t) {
  if (Math.abs(playerX - eye.x) < EYES.shy) return false;
  return (t + eye.p) % EYES.every >= EYES.blink;
}
