// How the traveller moves, and how the camera follows. Plain numbers and functions, so they can
// be tested without the game. Values follow Celeste (which also runs at 320x180) and Kyle
// Pittman's "Building a Better Jump": pick the jump's height and time to the top, then derive
// gravity and launch speed from them (g = 2h / t², v = 2h / t).
const HEIGHT = 40; // px, a full jump
const TO_TOP = 0.38; // s

export const MOVE = {
  gravity: Math.round((2 * HEIGHT) / TO_TOP ** 2), // 554 px/s²
  jumpV: Math.round((2 * HEIGHT) / TO_TOP), // 211 px/s
  fallMult: 1.8, // falling is quicker than rising, so jumps feel firm, not floaty
  apexMult: 0.5, // a little float at the top while jump is held
  apexBand: 40, // px/s: "near the top" means slower than this
  maxFall: 240, // px/s
  coyote: 0.1, // s: you can still jump this long after walking off an edge
  buffer: 0.1, // s: a jump pressed this long before landing happens on landing
  run: 90, // px/s
  accel: 1000, // px/s²: full speed in about 0.09 s, and stopping as fast
  airMult: 0.65, // less control in the air
  lookAhead: 28, // px: the camera looks ahead in the facing direction
  camEase: 8, // per second: how quickly the camera catches up
  aheadEase: 3, // per second: how quickly the look-ahead swings after a turn
};

// Move v toward target by at most step.
export function approach(v, target, step) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}

// The new sideways speed after dt, for input dir (-1, 0 or 1).
export function runSpeed(vx, dir, grounded, dt) {
  const rate = MOVE.accel * (grounded ? 1 : MOVE.airMult) * dt;
  return approach(vx, dir * MOVE.run, rate);
}

// Gravity multiplier for vertical speed vy (negative is up).
export function gravityScale(vy, jumpHeld) {
  if (vy > 0) return MOVE.fallMult;
  if (jumpHeld && Math.abs(vy) < MOVE.apexBand) return MOVE.apexMult;
  return 1;
}

// Launch speed. A jump whose key is already up when it happens (a quick tap the buffer held on
// to) is a short hop, the same as letting go early.
export function jumpSpeed(held) {
  return held ? MOVE.jumpV : MOVE.jumpV * 0.5;
}

// Coyote time and the jump buffer, as two countdowns.
export function createJump() {
  return { coyote: 0, buffer: 0 };
}
export function tickJump(j, dt, grounded) {
  j.coyote = grounded ? MOVE.coyote : Math.max(0, j.coyote - dt);
  j.buffer = Math.max(0, j.buffer - dt);
}
export function pressJump(j) {
  j.buffer = MOVE.buffer;
}
// True once when a pressed jump can happen; uses up both countdowns.
export function takeJump(j) {
  if (j.buffer <= 0 || j.coyote <= 0) return false;
  j.buffer = 0;
  j.coyote = 0;
  return true;
}

// In the hub the view does not follow: it holds on the garden and pans over to the pond once
// you walk past the signpost (x > 306), and back once you are well into the garden (x < 228).
export const SCREEN_SWITCH = { right: 306, left: 228 };

// Ease the camera toward a point a little ahead of the traveller, inside the room. With
// `screens`, ease between two fixed views instead (the hub). `cam.x` is always a whole pixel,
// so the pixel art does not shimmer; the exact value is kept in `cam.f`.
export function followCamera(cam, { x, facing, width, dt, screens = false }) {
  const half = 160;
  if (width <= 2 * half) {
    cam.x = half;
    cam.f = half;
    return cam;
  }
  cam.f ??= cam.x;
  let target;
  if (screens) {
    cam.screen ??= x > SCREEN_SWITCH.right ? 1 : 0;
    if (cam.screen === 0 && x > SCREEN_SWITCH.right) cam.screen = 1;
    if (cam.screen === 1 && x < SCREEN_SWITCH.left) cam.screen = 0;
    target = cam.screen ? width - half : half;
  } else {
    cam.ahead += (facing * MOVE.lookAhead - cam.ahead) * (1 - Math.exp(-MOVE.aheadEase * dt));
    target = Math.min(Math.max(x + cam.ahead, half), width - half);
  }
  cam.f += (target - cam.f) * (1 - Math.exp(-MOVE.camEase * dt));
  if (Math.abs(target - cam.f) < 0.5) cam.f = target;
  cam.x = Math.round(cam.f);
  return cam;
}
