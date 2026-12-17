import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVE, approach, runSpeed, gravityScale, createJump, tickJump, pressJump, takeJump, followCamera, jumpSpeed } from '../site/game/movement.js';

const close = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

test('a full jump rises about 40 px and takes about 0.38 s to the top', () => {
  close(MOVE.jumpV ** 2 / (2 * MOVE.gravity), 40, 1, 'height');
  close(MOVE.jumpV / MOVE.gravity, 0.38, 0.01, 'time to apex');
});

test('falling is faster than rising, floats a little at the top while held, and has a top speed', () => {
  assert.equal(gravityScale(120, true), MOVE.fallMult);
  assert.equal(gravityScale(-150, true), 1);
  assert.equal(gravityScale(-20, true), MOVE.apexMult);
  assert.equal(gravityScale(-20, false), 1, 'no float without holding jump');
  assert.ok(MOVE.fallMult > 1.5 && MOVE.maxFall >= 200);
});

const run = (frames, fn) => { for (let i = 0; i < frames; i++) fn(1 / 60); };

test('coyote time: a jump just after walking off an edge still works, a late one does not', () => {
  for (const [airFrames, ok] of [[5, true], [8, false]]) {
    const j = createJump();
    run(3, (dt) => tickJump(j, dt, true));
    run(airFrames, (dt) => tickJump(j, dt, false));
    pressJump(j);
    assert.equal(takeJump(j), ok, `${airFrames} frames in the air`);
  }
});

test('jump buffer: space pressed just before landing jumps on landing, once', () => {
  for (const [early, ok] of [[5, true], [8, false]]) {
    const j = createJump();
    tickJump(j, 1 / 60, false);
    run(20, (dt) => tickJump(j, dt, false)); // well past coyote time
    pressJump(j);
    assert.equal(takeJump(j), false, 'not in the air');
    run(early, (dt) => tickJump(j, dt, false));
    tickJump(j, 1 / 60, true);
    assert.equal(takeJump(j), ok, `${early} frames early`);
    assert.equal(takeJump(j), false, 'only once');
  }
});

test('running speeds up quickly on the ground, slower in the air, and stops quickly', () => {
  let vx = 0;
  run(6, (dt) => { vx = runSpeed(vx, 1, true, dt); });
  close(vx, MOVE.run, 0.001, 'full speed within 0.1 s');
  let air = 0;
  run(3, (dt) => { air = runSpeed(air, 1, false, dt); });
  let ground = 0;
  run(3, (dt) => { ground = runSpeed(ground, 1, true, dt); });
  assert.ok(air < ground && air > 0);
  run(6, (dt) => { vx = runSpeed(vx, 0, true, dt); });
  assert.equal(vx, 0);
  assert.equal(approach(5, 0, 10), 0, 'never overshoots');
});

test('the camera eases toward a point ahead of the traveller, stays in the room, and lands on whole pixels', () => {
  const cam = { x: 160, ahead: 0 };
  for (let i = 0; i < 120; i++) followCamera(cam, { x: 400, facing: 1, width: 800, dt: 1 / 60 });
  assert.ok(cam.x > 400 && cam.x <= 400 + MOVE.lookAhead + 1, `ahead: ${cam.x}`);
  assert.equal(cam.x, Math.round(cam.x));
  for (let i = 0; i < 300; i++) followCamera(cam, { x: 790, facing: 1, width: 800, dt: 1 / 60 });
  assert.equal(cam.x, 800 - 160, 'clamped at the right end');
  const one = { x: 160, ahead: 0 };
  followCamera(one, { x: 600, facing: 1, width: 800, dt: 1 / 60 });
  assert.ok(one.x < 260, 'eases, does not jump');
  const narrow = { x: 0, ahead: 0 };
  followCamera(narrow, { x: 300, facing: 1, width: 320, dt: 1 / 60 });
  assert.equal(narrow.x, 160, 'a one-screen room never scrolls');
});

test('in the hub the view holds still on the garden, then shifts right to the pond at the end', () => {
  const step = (cam, x, n = 120) => { for (let i = 0; i < n; i++) followCamera(cam, { x, facing: 1, width: 548, dt: 1 / 60, screens: true }); return cam.x; };
  const cam = { x: 160, ahead: 0 };
  assert.equal(step(cam, 296), 160, 'still on the garden at the signpost');
  assert.equal(step(cam, 330), 548 - 160, 'past it, the view moves over to the pond');
  assert.equal(step(cam, 260), 548 - 160, 'a step back does not flip the view again');
  assert.equal(step(cam, 200), 160, 'well back into the garden, it returns');
  const one = { x: 160, ahead: 0 };
  followCamera(one, { x: 330, facing: 1, width: 548, dt: 1 / 60, screens: true });
  assert.ok(one.x > 160 && one.x < 300, 'it pans, it does not cut');
});

test('a jump whose key is already up when it happens is a short hop', () => {
  assert.equal(jumpSpeed(true), MOVE.jumpV);
  assert.ok(jumpSpeed(false) < MOVE.jumpV * 0.6);
});
