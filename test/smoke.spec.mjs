import { test, expect } from '@playwright/test';

const GUIDE = '← → move space jump x strike ↑ read / enter ↓ descend esc close or just click';

// Sound is off until asked for. The tests listen, so they start with it on.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { if (localStorage.getItem('sound') === null) localStorage.setItem('sound', 'on'); } catch { /* no storage on this page */ } });
});

async function gameReady(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.moving === false);
}

// Everything there is to read is on the page, game or no game.
async function stillPage(page) {
  await expect(page.locator('#poster')).toBeVisible();
  for (const id of ['bio', 'work', 'writing', 'interests', 'hello']) await expect(page.locator(`#${id}`)).toBeVisible();
  await expect(page.locator('#bio')).toContainText('Berkeley');
}

// Click or tap the middle of a thing in the garden.
async function clickThing(page, id, how = 'click') {
  const at = await page.evaluate((i) => {
    const t = window.__game.things.find((x) => x.id === i);
    const c = document.getElementById('game').getBoundingClientRect();
    const px = c.width / 320;
    return [c.left + (t.x + t.w / 2 - window.__game.cam + 160) * px, c.top + 138 * px];
  }, id);
  if (how === 'tap') await page.touchscreen.tap(...at);
  else await page.mouse.click(...at);
}

// Hold an arrow until the player's x passes the target, then let go.
async function walkTo(page, x) {
  const startX = await page.evaluate(() => window.__game.player.x);
  const key = x > startX ? 'ArrowRight' : 'ArrowLeft';
  await page.keyboard.down(key);
  await page.waitForFunction(
    ([tx, right]) => (right ? window.__game.player.x >= tx : window.__game.player.x <= tx),
    [x, key === 'ArrowRight'],
  );
  await page.keyboard.up(key);
  await page.waitForTimeout(150);
}

test('the home page loads clean, with the garden and its guide', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await gameReady(page);
  await expect(page.locator('canvas#game')).toBeVisible();
  await expect(page.locator('#guide .keys')).toHaveText(GUIDE);
  expect(errors).toEqual([]);
});

test('arrow keys move the character', async ({ page }) => {
  await gameReady(page);
  const x0 = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(600);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => window.__game.player.x)).toBeGreaterThan(x0 + 20);
});

// People and animals wander, so walk up to one by following it until you stand at its middle.
async function walkToThing(page, id) {
  const where = () => page.evaluate((i) => {
    const t = window.__game.things.find((x) => x.id === i);
    return [window.__game.player.x, t.x + t.w / 2];
  }, id);
  for (let n = 0; n < 8; n++) {
    const [px, cx] = await where();
    if (Math.abs(px - cx) < 5) return;
    await walkTo(page, cx);
  }
}

async function openRoom(page, room) {
  await page.goto(`/#/${room}`);
  await page.waitForFunction((r) => window.__game?.ready === true && window.__game.room === r, room);
}
const exitOf = (page) => page.evaluate(() => window.__game.things.find((t) => t.to === 'hub'));
const thing = (page, to) => page.evaluate((r) => window.__game.things.find((t) => t.to === r), to);

// Go through a hub entrance, check the room's way out is the same kind, take it back,
// and check the player comes out at the entrance they used.
async function roundTrip(page, room, enterKey, leaveKey) {
  await gameReady(page);
  const entrance = await thing(page, room);
  await walkTo(page, entrance.x + entrance.w / 2);
  await page.keyboard.press(enterKey);
  await page.waitForFunction((r) => location.hash === `#/${r}` && window.__game.room === r && window.__game.ready, room);
  await page.waitForFunction(() => window.__game.moving === false);
  const exit = await exitOf(page);
  expect(exit.kind).toBe(entrance.kind);
  await walkTo(page, exit.x + exit.w / 2);
  await page.keyboard.press(leaveKey);
  await page.waitForFunction(() => window.__game.room === 'hub' && window.__game.ready);
  await page.waitForFunction(() => window.__game.moving === false);
  const x = await page.evaluate(() => window.__game.player.x);
  expect(x).toBeGreaterThan(entrance.x - 4);
  expect(x).toBeLessThan(entrance.x + entrance.w + 20);
}

test('door to the about room and back through the same door', async ({ page }) => {
  await roundTrip(page, 'about', 'ArrowUp', 'ArrowUp');
});

test('gate to the projects room and back through the same gate', async ({ page }) => {
  await roundTrip(page, 'projects', 'ArrowUp', 'ArrowUp');
  await openRoom(page, 'projects');
  expect(await page.evaluate(() => window.__game.things.filter((t) => t.kind === 'shrine').length)).toBe(1);
});

test('lift down to the blog room and back up on the same lift', async ({ page }) => {
  await roundTrip(page, 'blog', 'ArrowDown', 'ArrowUp');
  await openRoom(page, 'blog');
  // One sign per post in the blog list, or the empty engraving when there are none.
  const posts = await page.evaluate(() => fetch('/blog/posts.json').then((r) => r.json()));
  const kinds = await page.evaluate(() => window.__game.things.map((t) => t.kind));
  if (posts.length) expect(kinds.filter((k) => k === 'stele').length).toBe(posts.length);
  else expect(kinds).toContain('engraving');
});

test('moth up to the socials room and back down on the same moth', async ({ page }) => {
  await roundTrip(page, 'socials', 'ArrowUp', 'ArrowDown');
});

test('a strike hurts a garden bug: it flinches, and enough strikes pop it', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  expect(await page.evaluate(() => window.__game.critters.length)).toBeGreaterThan(0);
  const hurt = () => page.evaluate(() => window.__game.critters.reduce((n, c) => n + (3 - c.hp) + (c.dead ? 1 : 0), 0));
  // Bugs keep walking, so step up to the nearest one and strike, a few times over.
  for (let i = 0; i < 12 && (await hurt()) < 2; i++) {
    const [px, cx] = await page.evaluate(() => {
      const g = window.__game;
      const live = g.critters.filter((c) => !c.dead);
      const c = live.sort((a, b) => Math.abs(a.x - g.player.x) - Math.abs(b.x - g.player.x))[0];
      return [g.player.x, c.x];
    });
    const side = cx > px ? -9 : 9;
    if (Math.abs(cx + side - px) > 3) await walkTo(page, cx + side);
    // Face the bug: a short tap toward it.
    await page.keyboard.press(cx > px ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press('x');
    await page.waitForTimeout(350);
  }
  expect(await hurt()).toBeGreaterThanOrEqual(2);
});

test('you cannot walk off the walkway edge in the socials room', async ({ page }) => {
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1200);
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(400);
  const p = await page.evaluate(() => window.__game.player);
  expect(p.x).toBeGreaterThanOrEqual(40);
  expect(p.y).toBeLessThanOrEqual(149);
  expect(await page.evaluate(() => window.__game.room)).toBe('socials');
});

test('browser back during a passage animation wins: the animation does not take you on', async ({ page }) => {
  await openRoom(page, 'projects');
  await page.waitForFunction(() => window.__game.moving === false);
  const exit = await exitOf(page);
  await walkTo(page, exit.x + exit.w / 2);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__game.room === 'hub' && window.__game.ready && window.__game.moving === false);
  const door = await thing(page, 'about');
  await walkTo(page, door.x + door.w / 2);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  await page.goBack();
  await page.waitForTimeout(2500);
  expect(await page.evaluate(() => [window.__game.room, location.hash])).toEqual(['projects', '#/projects']);
});

test('pressing down right after arriving in the socials room still flies the moth down', async ({ page }) => {
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.press('ArrowDown');
  // The moth carries you down below the walkway (y 148) before the room changes.
  await page.waitForFunction(() => window.__game.room === 'socials' && window.__game.moth.pos.y > 150, null, { timeout: 2500 });
  await page.waitForFunction(() => window.__game.room === 'hub' && window.__game.ready);
});

test('a blog list that never arrives does not hold the game on the loading screen', async ({ page }) => {
  await page.route('**/blog/posts.json', () => {}); // never answers
  await page.goto('/#/blog');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'blog', null, { timeout: 12000 });
  await expect(page.locator('#loading')).toBeHidden();
  expect(await page.evaluate(() => window.__game.things.map((t) => t.kind))).toContain('engraving');
});

test('a broken blog list (not an array) still opens the blog room', async ({ page }) => {
  await page.route('**/blog/posts.json', (r) => r.fulfill({ contentType: 'application/json', body: 'null' }));
  await page.goto('/#/blog');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'blog');
  await expect(page.locator('#loading')).toBeHidden();
});

test('if the game never finishes loading, the still picture and the whole page stay', async ({ page }) => {
  test.setTimeout(40000);
  await page.route('**/vendor/kaplay.mjs', () => {}); // never answers
  await page.goto('/');
  await expect(page.locator('#stage')).toHaveClass(/failed/, { timeout: 22000 });
  await stillPage(page);
});

test('with many posts the blog room scrolls, and up at a post sign opens the post', async ({ page }) => {
  const posts = Array.from({ length: 12 }, (_, i) => ({ title: `post ${i}`, date: `2026-12-${String(i + 1).padStart(2, '0')}`, url: `/blog/p${i}.html` }));
  await page.route('**/blog/posts.json', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(posts) }));
  await page.route(/\/blog\/p\d+\.html$/, (r) => r.fulfill({ contentType: 'text/html', body: 'a post' }));
  await page.goto('/#/blog');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'blog' && window.__game.moving === false);
  const last = await page.evaluate(() => window.__game.things.filter((t) => t.kind === 'stele').at(-1));
  expect(last.x).toBeGreaterThan(320);
  await walkToThing(page, last.id);
  await page.keyboard.press('ArrowUp'); // the holder starts a chat
  // Twelve people roam here, so whoever is nearest answers: the post must be the one they named.
  await expect(page.locator('#panel-title')).toHaveText(/^post \d+$/);
  const n = (await page.locator('#panel-title').textContent()).slice(5);
  await expect(page.locator('#panel-choices .choice')).toHaveCount(3);
  await page.keyboard.press('Enter'); // the first choice reads the post
  await page.waitForURL(`**/blog/p${n}.html`);
});

test('the about room: the first person tells the bio when asked; esc closes it and stays in the room', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  await walkToThing(page, await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stone').id));
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel-body .scene')).toContainText('gardener');
  await expect(page.locator('#panel')).not.toContainText('I work on infrastructure');
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel')).toContainText('I work on infrastructure');
  // While the panel is open the character stays put.
  const x = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => window.__game.player.x)).toBe(x);
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__game.room)).toBe('about');
});

test('walking off the left end of a room does not leave it', async ({ page }) => {
  await openRoom(page, 'projects');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(900);
  await page.keyboard.up('ArrowLeft');
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__game.room)).toBe('projects');
});

test('the hub has no link signs; in the socials room an animal chats, and "take me" opens its link once', async ({ page, context }) => {
  await gameReady(page);
  expect(await page.evaluate(() => window.__game.things.some((t) => t.link))).toBe(false);
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  const sign = await page.evaluate(() => window.__game.things.find((t) => t.link === 'github'));
  expect(sign.kind).toBe('linksign');
  await walkToThing(page, sign.id);
  await expect(page.locator('#hint')).toContainText('↑ github');
  const popups = [];
  context.on('page', (p) => popups.push(p));
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel-choices .choice').first()).toContainText('take me to his github');
  expect(popups.length).toBe(0); // a chat first, no tab yet
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel')).toBeHidden();
  await page.waitForTimeout(150);
  await page.keyboard.press('ArrowUp'); // straight back: the link is not opened twice
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  expect(popups.length).toBe(1);
  await popups[0].waitForLoadState('commit').catch(() => {});
  expect(popups[0].url()).toContain('github.com/ardaakman');
});

test('walking into the bush by the pond rustles it and hides you in the leaves', async ({ page }) => {
  await gameReady(page);
  const bush = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'bush'));
  await walkTo(page, bush.x + bush.w / 2);
  await page.waitForFunction(() => window.__game.inBush === true, null, { timeout: 2000 });
  await walkTo(page, bush.x - 30);
  await page.waitForFunction(() => window.__game.inBush === false, null, { timeout: 2000 });
});

test('the page is readable at once, over a still picture, while the game loads', async ({ page }) => {
  // Hold the game library back so the loading screen stays up long enough to see.
  let release;
  const held = new Promise((r) => { release = r; });
  await page.route('**/vendor/kaplay.mjs', async (r) => { await held; await r.continue(); });
  await page.goto('/');
  const loading = page.locator('#loading');
  await expect(loading).toBeVisible();
  await expect(loading).toContainText('loading');
  await stillPage(page);
  release();
  await page.waitForFunction(() => window.__game?.ready === true);
  await expect(loading).toBeHidden();
});

test('the canvas keeps a whole-number scale on resize', async ({ page }) => {
  await gameReady(page);
  for (const [w, h] of [[900, 600], [1600, 1000], [1281, 777]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(100);
    const s = await page.evaluate(() => document.querySelector('canvas#game').getBoundingClientRect().width / 320);
    expect(Number.isInteger(s)).toBe(true);
  }
});

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 3, viewport: { width: 390, height: 844 } });
  test('gets the same page, and a tap on a door walks there and goes in', async ({ page }) => {
    await gameReady(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await expect(page.locator('#tip')).toBeHidden(); // there are no keys to teach
    await clickThing(page, 'door-about', 'tap');
    await page.waitForFunction(() => window.__game.room === 'about' && window.__game.ready);
  });
  test('the picture follows the traveller', async ({ page }) => {
    await gameReady(page);
    await expect(page.locator('#labels a', { hasText: 'projects' })).toHaveClass(/off/);
    const box = await page.locator('#stage').boundingBox();
    await page.touchscreen.tap(box.x + box.width - 12, box.y + box.height * 0.3); // open air: just walk
    await expect(page.locator('#labels a', { hasText: 'projects' })).not.toHaveClass(/off/);
  });
});

test('held keys are let go when the window loses focus', async ({ page }) => {
  await gameReady(page);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(100);
  const x = await page.evaluate(() => window.__game.player.x);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__game.player.x)).toBe(x);
  await page.keyboard.up('ArrowRight');
});

test('frames that land exactly on the physics step boundary do not crash the engine', async ({ page }) => {
  test.setTimeout(60000);
  // Kaplay 3001.0.19 reads a cleared position when a frame leaves exactly one fixed step (20 ms)
  // over. Frames exactly 40 ms apart do that. Kaplay catches the error and shows its own error
  // screen, so watch the console and check the game still moves.
  // The page drives the frames and mirrors the engine's clock. When asked to, it picks the next
  // frame's time so that the engine's rest time lands on that exact spot.
  await page.addInitScript(() => {
    const FIXED = 1 / 50;
    let t = 0, P = 0, real = 0;
    const steps = (p) => { let rest = 0, last = null; while (p > FIXED) { p -= FIXED; if (p < FIXED) rest = p; last = rest; } return [p, last]; };
    window.__traps = 0;
    window.__frames = 0;
    window.__trap = false;
    // Like a real browser, every callback asked for in a frame runs in that one frame with one
    // time (Playwright's waits use frames too, so this keeps the copy of the clock exact).
    let queue = [];
    window.requestAnimationFrame = (cb) => {
      queue.push(cb);
      if (queue.length === 1) setTimeout(frame, 4);
      return queue.length;
    };
    const frame = () => {
      let next = t + 1000 / 60;
      if (window.__trap) {
        // Exact hits are float coincidences: try a few step counts, nudged by float ulps, and on
        // a miss take an uneven frame so the leftover time changes before the next try.
        next = t + 7 + (window.__frames++ % 13) * 0.731;
        search: for (let n = 1; n <= 3; n++) {
          const aim = (real + (n * FIXED - P)) * 1000;
          const ulp = aim * 2 ** -52;
          for (let k = -64; k <= 64; k++) {
            const cand = aim + k * ulp;
            if (cand <= t + 5) continue;
            if (steps(P + Math.min(cand / 1000 - real, 0.25))[1] === 0) { next = cand; window.__traps++; break search; }
          }
        }
      }
      t = next;
      const ze = Math.min(t / 1000 - real, 0.25);
      real = t / 1000;
      [P] = steps(P + ze);
      const run = queue;
      queue = [];
      for (const cb of run) cb(t);
    };
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.moving === false, null, { timeout: 20000 });
  await page.evaluate(() => { window.__trap = true; });
  await page.waitForFunction(() => window.__traps >= 3, null, { timeout: 40000 });
  await page.evaluate(() => { window.__trap = false; });
  const x0 = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(800);
  await page.keyboard.up('ArrowRight');
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => window.__game.player.x)).toBeGreaterThan(x0 + 10);
});

test('the whole character stays on screen at both ends of a room', async ({ page }) => {
  await gameReady(page);
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowLeft');
  expect(await page.evaluate(() => window.__game.player.x)).toBeGreaterThanOrEqual(6); // the 12 px sprite's left edge is on screen
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(5000);
  await page.keyboard.up('ArrowRight');
  const [x, w] = await page.evaluate(() => [window.__game.player.x, window.__game.width]);
  expect(x).toBeLessThanOrEqual(w - 6);
});

test('sitting on the bench shows how to get up, and the socials hint sits over the moth', async ({ page }) => {
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(700); // to the railing at the walkway edge
  await page.keyboard.up('ArrowLeft');
  await page.waitForFunction(() => window.__game.hint !== null);
  const [mothX, hintX] = await page.evaluate(() => [window.__game.moth.home.x, window.__game.hint.x]);
  expect(Math.abs(mothX - hintX)).toBeLessThanOrEqual(2);
  const bench = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'bench'));
  await walkTo(page, bench.x + bench.w / 2);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#hint')).toHaveText('← → get up');
  // ...placed above the bench, clear of the sitting traveller's head.
  const [hintTop, headTop] = await page.evaluate(() => {
    const c = document.getElementById('game').getBoundingClientRect();
    const scale = c.width / 320;
    return [document.getElementById('hint').getBoundingClientRect().bottom, c.top + (window.__game.player.y - 14) * scale];
  });
  expect(hintTop).toBeLessThanOrEqual(headTop);
});

test('an unknown room address is corrected to the hub address', async ({ page }) => {
  await page.goto('/#/nope');
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => location.hash)).toBe('#/');
});

test('a failed game load leaves the still picture and the whole page', async ({ page }) => {
  await page.route('**/game/scenery.js', (r) => r.abort());
  await page.goto('/');
  await expect(page.locator('#stage')).toHaveClass(/failed/);
  await stillPage(page);
});

// ---------- the pond at the hub's right end, and the secret island ----------
const roomReady = (page, r) => page.waitForFunction((room) => window.__game.room === room && window.__game.ready && window.__game.moving === false, r, { timeout: 15000 });

// A running jump: hold the direction and jump.
async function jumpAboard(page, dir) {
  const key = dir > 0 ? 'ArrowRight' : 'ArrowLeft';
  await page.keyboard.down(key);
  await page.keyboard.down('Space');
  await page.waitForTimeout(450);
  await page.keyboard.up('Space');
  await page.keyboard.up(key);
}

test('walking past the projects gate and through the bush, the view scrolls right to the pond', async ({ page }) => {
  await gameReady(page);
  const bush = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'bush'));
  await walkTo(page, bush.x - 6);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.cam)).toBe(160);
  const boat = await thing(page, 'island');
  await walkTo(page, boat.x - 40);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.__game.cam)).toBeGreaterThan(300);
});

test('secret: a jump from the jetty onto the boat sails to the island, and the boat brings you back', async ({ page }) => {
  await gameReady(page);
  const boat = await thing(page, 'island');
  await walkTo(page, boat.x - 26);
  await jumpAboard(page, 1);
  await page.waitForFunction(() => location.hash === '#/island', null, { timeout: 8000 });
  await roomReady(page, 'island');
  const back = await page.evaluate(() => window.__game.things.find((t) => t.to === 'hub'));
  expect(back.kind).toBe('boat');
  // You ride where you landed, not in the middle of the boat.
  expect(await page.evaluate(() => [window.__game.stoodAt === window.__game.castOffAt, window.__game.stoodAt !== 26])).toEqual([true, true]);
  const x = await page.evaluate(() => window.__game.player.x);
  expect(x).toBeGreaterThan(back.x + back.w); // put ashore, not left on the boat
  await walkTo(page, back.x + back.w + 26);
  await jumpAboard(page, -1);
  await page.waitForFunction(() => location.hash === '#/', null, { timeout: 8000 });
  await roomReady(page, 'hub');
  expect(await page.evaluate(() => [window.__game.stoodAt === window.__game.castOffAt, window.__game.stoodAt !== 26])).toEqual([true, true]);
  const px = await page.evaluate(() => window.__game.player.x);
  expect(px).toBeLessThan(boat.x); // back on the jetty
  expect(px).toBeGreaterThan(boat.x - 60);
  expect(await page.evaluate(() => window.__game.cam)).toBeGreaterThan(300); // looking at the pond
});

test('secret: falling in the water is harmless, you climb back onto the jetty', async ({ page }) => {
  await gameReady(page);
  const boat = await thing(page, 'island');
  await walkTo(page, boat.x - 26);
  await page.keyboard.down('ArrowRight'); // walk off the end without jumping
  await page.waitForFunction(() => window.__game.splashes > 0, null, { timeout: 5000 });
  await page.keyboard.up('ArrowRight');
  await roomReady(page, 'hub');
  const [x, y] = await page.evaluate(() => [window.__game.player.x, window.__game.player.y]);
  expect(x).toBeLessThan(boat.x);
  expect(y).toBeLessThanOrEqual(148.5);
  expect(await page.evaluate(() => window.__game.room)).toBe('hub');
});

test('secret: down the hole by the shovel to the burrow, and back up out of the same hole', async ({ page }) => {
  await openRoom(page, 'island');
  await roomReady(page, 'island');
  const hole = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'hole'));
  await walkTo(page, hole.x + hole.w / 2);
  await expect(page.locator('#hint')).toContainText('↓');
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => location.hash === '#/burrow', null, { timeout: 8000 });
  await roomReady(page, 'burrow');
  const exit = await page.evaluate(() => window.__game.things.find((t) => t.to === 'island'));
  expect(exit.kind).toBe('hole');
  await walkTo(page, exit.x + exit.w / 2);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => location.hash === '#/island', null, { timeout: 8000 });
  await roomReady(page, 'island');
  const x = await page.evaluate(() => window.__game.player.x);
  expect(Math.abs(x - (hole.x + hole.w / 2))).toBeLessThan(30); // out of the same hole
});

test('a bat in the burrow flies off when you walk under it', async ({ page }) => {
  await openRoom(page, 'burrow');
  await roomReady(page, 'burrow');
  const bat = await page.evaluate(() => window.__game.bats[0]);
  expect(bat.flying).toBe(false);
  await walkTo(page, bat.homeX);
  await expect.poll(() => page.evaluate(() => window.__game.bats[0].flying)).toBe(true);
  await expect.poll(() => page.evaluate(() => window.__game.sound.played.includes('flap'))).toBe(true);
});

test('the burrow holds my current interests', async ({ page }) => {
  await openRoom(page, 'burrow');
  await roomReady(page, 'burrow');
  const find = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'interest'));
  await walkTo(page, find.x + find.w / 2);
  await expect(page.locator('#hint')).toContainText(find.item.name);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel')).toContainText(find.item.name);
});

// ---------- first visit: the controls are taught in the world ----------
test('a first-time visitor is shown how to walk, then how to jump, and never again', async ({ page }) => {
  await gameReady(page);
  await expect(page.locator('#tip')).toBeVisible();
  await expect(page.locator('#tip')).toContainText('←');
  await walkTo(page, (await page.evaluate(() => window.__game.player.x)) + 40);
  await expect(page.locator('#tip')).toContainText('space');
  await page.keyboard.press('Space');
  await expect(page.locator('#tip')).toBeHidden();
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.moving === false);
  await page.waitForTimeout(300);
  await expect(page.locator('#tip')).toBeHidden();
});

test('up jumps when there is nothing to open, and WASD moves too', async ({ page }) => {
  await gameReady(page);
  const y0 = await page.evaluate(() => window.__game.player.y);
  await page.keyboard.down('ArrowUp'); // held: a full jump (a tap is a short hop)
  await page.waitForFunction((y) => window.__game.player.y < y - 15, y0, { timeout: 2000 });
  await page.keyboard.up('ArrowUp');
  await page.waitForFunction(() => window.__game.player.y >= 147.5);
  const x0 = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('d');
  await page.waitForTimeout(400);
  await page.keyboard.up('d');
  expect(await page.evaluate(() => window.__game.player.x)).toBeGreaterThan(x0 + 20);
});

test('a tap of space is a short hop, a held space a full jump', async ({ page }) => {
  await gameReady(page);
  const apex = async (hold) => {
    await page.evaluate(() => { window.__apex = 999; const f = () => { window.__apex = Math.min(window.__apex, window.__game.player.y); requestAnimationFrame(f); }; f(); });
    if (hold) { await page.keyboard.down('Space'); await page.waitForTimeout(500); await page.keyboard.up('Space'); }
    else await page.keyboard.press('Space');
    await page.waitForTimeout(900);
    return 148 - (await page.evaluate(() => window.__apex));
  };
  const tap = await apex(false);
  const full = await apex(true);
  expect(tap).toBeLessThan(20);
  expect(full).toBeGreaterThan(34);
});

test('the boat hint shows while you stand on the jetty, and on the shore', async ({ page }) => {
  await gameReady(page);
  const boat = await thing(page, 'island');
  await walkTo(page, boat.x - 44);
  await expect(page.locator('#hint')).toContainText('jump aboard');
  await openRoom(page, 'island');
  await roomReady(page, 'island');
  const back = await page.evaluate(() => window.__game.things.find((t) => t.to === 'hub'));
  await walkTo(page, back.x + back.w + 40);
  await expect(page.locator('#hint')).toContainText('jump aboard');
});

test('the walk tip still shows first when a visit starts in another room', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  const exit = await exitOf(page);
  await walkTo(page, exit.x + exit.w / 2);
  await page.keyboard.press('ArrowUp');
  await roomReady(page, 'hub');
  await expect(page.locator('#tip')).toContainText('walk');
});

test('walking and jumping anywhere counts: no walk tip in the hub afterwards', async ({ page }) => {
  await openRoom(page, 'island');
  await roomReady(page, 'island');
  await walkTo(page, 200);
  await page.keyboard.down('Space'); await page.waitForTimeout(300); await page.keyboard.up('Space');
  await page.waitForTimeout(600);
  await page.goto('/#/');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'hub' && window.__game.moving === false);
  await page.waitForTimeout(300);
  await expect(page.locator('#tip')).toBeHidden();
});

test('the hammock has its own words', async ({ page }) => {
  await openRoom(page, 'island');
  await roomReady(page, 'island');
  const h = await page.evaluate(() => window.__game.things.find((t) => t.hammock));
  await walkTo(page, h.x + h.w / 2);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel')).not.toContainText('Rest a while');
});

// ---------- sound ----------
test('sound starts on the first key press, and the waves get louder at the pond', async ({ page }) => {
  await gameReady(page);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__game.sound?.running === true, null, { timeout: 3000 });
  const far = await page.evaluate(() => window.__game.sound.waves);
  const boat = await thing(page, 'island');
  await walkTo(page, boat.x - 30);
  const near = await page.evaluate(() => window.__game.sound.waves);
  expect(far).toBeLessThan(0.1);
  expect(near).toBeGreaterThan(0.8);
});

test('the sound button mutes, and the choice is remembered', async ({ page }) => {
  await gameReady(page);
  await expect(page.locator('#sound-toggle')).toHaveText('sound on');
  await page.click('#sound-toggle');
  await expect(page.locator('#sound-toggle')).toHaveText('sound off');
  expect(await page.evaluate(() => window.__game.sound.on)).toBe(false);
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  await expect(page.locator('#sound-toggle')).toHaveText('sound off');
  expect(await page.evaluate(() => window.__game.sound.on)).toBe(false);
});

// What the sound asked for, newest last.
const played = (page) => page.evaluate(() => [...window.__game.sound.played]);
const count = (list, name) => list.filter((n) => n === name).length;

test('steps rustle in the bush and knock on the wooden jetty', async ({ page }) => {
  await gameReady(page);
  const bush = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'bush'));
  await walkTo(page, bush.x + bush.w + 8); // in one side and out the other
  // A rustle stepping in, more while pushing through, and one stepping out.
  await expect.poll(async () => count(await played(page), 'rustle')).toBeGreaterThanOrEqual(4);
  await walkTo(page, 445); // on the jetty
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(400);
  await page.keyboard.up('ArrowLeft');
  await expect.poll(() => played(page)).toContain('wood');
});

test('the door creaks going in, and again coming out in the room', async ({ page }) => {
  await gameReady(page);
  const door = await thing(page, 'about');
  await walkTo(page, door.x + door.w / 2);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__game.room === 'about' && window.__game.ready && window.__game.moving === false);
  expect(count(await played(page), 'creak')).toBe(2);
  expect(await played(page)).not.toContain('whoosh');
});

test('a villager answers when you talk and the page turns; the bench creaks as you sit', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  await walkToThing(page, await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stone').id));
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect.poll(() => played(page)).toEqual(expect.arrayContaining(['talk', 'page']));
  await page.keyboard.press('Escape');
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  const bench = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'bench'));
  await walkTo(page, bench.x + bench.w / 2);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => played(page)).toContain('sit');
});

test('a bug pops with a pop', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  const popped = () => page.evaluate(() => window.__game.critters.some((c) => c.dead));
  for (let i = 0; i < 24 && !(await popped()); i++) {
    const [px, cx] = await page.evaluate(() => {
      const g = window.__game;
      const c = g.critters.filter((b) => !b.dead).sort((a, b) => Math.abs(a.x - g.player.x) - Math.abs(b.x - g.player.x))[0];
      return [g.player.x, c.x];
    });
    const side = cx > px ? -9 : 9;
    if (Math.abs(cx + side - px) > 3) await walkTo(page, cx + side);
    await page.keyboard.press(cx > px ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press('x');
    await page.waitForTimeout(320);
  }
  expect(await popped()).toBe(true);
  await expect.poll(() => played(page)).toContain('pop');
});

test('turning the sound back on gives a little blip', async ({ page }) => {
  await gameReady(page);
  await page.click('#sound-toggle');
  await page.click('#sound-toggle');
  await expect(page.locator('#sound-toggle')).toHaveText('sound on');
  expect((await played(page)).at(-1)).toBe('blip');
});

// ---------- blog pages ----------
test('a blog post shares the look of the home page, and leads back to the blog room', async ({ page }) => {
  await page.goto('/');
  const look = () => page.evaluate(() => { const c = getComputedStyle(document.body); return [c.backgroundColor, c.color, c.fontFamily]; });
  const home = await look();
  await page.goto('/blog/how-do-models-vote.html');
  expect(await look()).toEqual(home);
  await page.click('.garden-back');
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'blog');
});

// Read the first post from the blog room; return to the creature that holds it.
async function readFirstPost(page) {
  await openRoom(page, 'blog');
  await page.waitForFunction(() => window.__game.moving === false);
  const stele = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stele'));
  await walkToThing(page, stele.id);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel-choices')).toBeVisible(); // the chat opens on the game's next frame
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/blog\/.+\.html$/);
  return stele;
}
const besideIt = async (page, stele) => {
  await page.waitForFunction(() => window.__game?.ready === true && window.__game.room === 'blog' && window.__game.moving === false);
  const [x, cx] = await page.evaluate((id) => {
    const t = window.__game.things.find((o) => o.id === id);
    return [window.__game.player.x, t.x + t.w / 2];
  }, stele.id);
  expect(Math.abs(x - cx)).toBeLessThan(24);
};

test('esc on a post rides back to the blog room, beside the creature that holds the post', async ({ page }) => {
  const stele = await readFirstPost(page);
  await page.keyboard.press('Escape');
  await besideIt(page, stele);
});

test('the browser back button from a post also comes back beside its creature', async ({ page }) => {
  const stele = await readFirstPost(page);
  await page.goBack();
  await besideIt(page, stele);
});

test('people roam the about room, far from where they started', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  const people = () => page.evaluate(() => window.__game.things.filter((t) => t.person).map((t) => t.x));
  const x0 = await people();
  expect(x0.length).toBeGreaterThan(0);
  await expect.poll(async () => (await people()).some((x, i) => Math.abs(x - x0[i]) > 30), { timeout: 15000 }).toBe(true);
});

test('the animals in the socials room wander too', async ({ page }) => {
  await openRoom(page, 'socials');
  await page.waitForFunction(() => window.__game.moving === false);
  const animals = () => page.evaluate(() => window.__game.things.filter((t) => t.creature).map((t) => t.x));
  const x0 = await animals();
  expect(x0.length).toBe(3);
  await expect.poll(async () => (await animals()).some((x, i) => Math.abs(x - x0[i]) > 10), { timeout: 15000 }).toBe(true);
});

test('a wolf roams the blog room', async ({ page }) => {
  await openRoom(page, 'blog');
  await roomReady(page, 'blog');
  const x0 = await page.evaluate(() => window.__game.wolf.x);
  await expect.poll(() => page.evaluate((x) => Math.abs(window.__game.wolf.x - x), x0), { timeout: 15000 }).toBeGreaterThan(10);
});

test('on the island the waves break with a crash of surf', async ({ page }) => {
  await openRoom(page, 'island');
  await roomReady(page, 'island');
  await page.keyboard.press('ArrowRight'); // sound starts on the first key
  await expect.poll(() => page.evaluate(() => window.__game.sound.played.includes('surf')), { timeout: 20000 }).toBe(true);
});

test('the wolf chats: choices in the box, up and down to pick, a woof for hello and two for a pet', async ({ page }) => {
  await openRoom(page, 'blog');
  await roomReady(page, 'blog');
  await walkToThing(page, 'wolf');
  await expect(page.locator('#hint')).toContainText('say hi');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  const choices = page.locator('#panel-choices .choice');
  await expect(choices).toHaveCount(3);
  await expect(choices.nth(0)).toContainText('how you doing, leah?');
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel-body')).toContainText('Woof!');
  await page.keyboard.press('ArrowDown');
  await expect(choices.nth(1)).toHaveClass(/sel/);
  await page.keyboard.press('Enter');
  await expect(page.locator('#panel-body')).toContainText('Woof woof!');
  await expect.poll(() => page.evaluate(() => window.__game.sound.played.filter((s) => s === 'woof').length)).toBeGreaterThanOrEqual(4);
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();
});

test('a box with one answer has no choices', async ({ page }) => {
  await openRoom(page, 'burrow');
  await roomReady(page, 'burrow');
  const find = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'interest'));
  await walkTo(page, find.x + find.w / 2);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel-choices')).toBeHidden();
});

test('the veiled figure in the blog room offers secrets: ask what kind, then read, or walk away', async ({ page }) => {
  await openRoom(page, 'blog');
  await roomReady(page, 'blog');
  const holder = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stele'));
  expect(holder.person).toBe('scholar');
  await walkToThing(page, holder.id);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel-body')).toContainText('veiled figure');
  await expect(page.locator('#panel-body')).toContainText('great secrets about how the world works');
  const choices = page.locator('#panel-choices .choice');
  await expect(choices).toHaveCount(3);
  await page.keyboard.press('2'); // what kind of secrets?
  await expect(page.locator('#panel-body')).toContainText('ballots');
  await expect(page.locator('#panel')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__game.sound.played.filter((s) => s === 'talk').length)).toBeGreaterThanOrEqual(2);
  await page.keyboard.press('3'); // i'd rather stay ignorant
  await expect(page.locator('#panel')).toBeHidden();
  expect(await page.evaluate(() => location.hash)).toBe('#/blog');
  await page.keyboard.press('ArrowUp');
  await page.locator('#panel-choices .choice').first().click(); // tell me your secrets
  await page.waitForURL(/\/blog\/how-do-models-vote\.html$/);
});

test('every character in every room opens a chat with a scene, a line and a goodbye', async ({ page }) => {
  for (const room of ['about', 'blog', 'socials']) {
    await openRoom(page, room);
    await roomReady(page, room);
    const ids = await page.evaluate(() => window.__game.things.filter((t) => t.person || t.creature || t.kind === 'wolf').map((t) => t.id));
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      await walkToThing(page, id);
      await page.keyboard.press('ArrowUp');
      await expect(page.locator('#panel-body .scene'), `${room}/${id}`).toBeVisible();
      await expect(page.locator('#panel-body .say'), `${room}/${id}`).toBeVisible();
      const n = await page.locator('#panel-choices .choice').count();
      expect(n, `${room}/${id}`).toBeGreaterThanOrEqual(2);
      await page.keyboard.press(String(n)); // the last choice says goodbye
      await expect(page.locator('#panel'), `${room}/${id}`).toBeHidden();
    }
  }
});

test('a choice can be clicked with the mouse, after hovering over the others', async ({ page }) => {
  await openRoom(page, 'blog');
  await roomReady(page, 'blog');
  await walkToThing(page, 'wolf');
  await page.keyboard.press('ArrowUp');
  const choices = page.locator('#panel-choices .choice');
  await choices.nth(0).hover();
  await choices.nth(1).hover();
  await expect(choices.nth(1)).toHaveClass(/sel/);
  await choices.nth(1).click();
  await expect(page.locator('#panel-body')).toContainText('Woof woof!');
});

// ---------- a personal site first ----------
test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('everything there is to read is on the page', async ({ page }) => {
    await page.goto('/');
    await stillPage(page);
    await expect(page.locator('#writing a').first()).toHaveAttribute('href', '/blog/how-do-models-vote.html');
  });
});

test('a click on a door walks there and goes in, and the link under the picture comes back', async ({ page }) => {
  await gameReady(page);
  await clickThing(page, 'gate-projects');
  await page.waitForFunction(() => window.__game.room === 'projects' && window.__game.ready && window.__game.moving === false);
  await page.click('#back');
  await page.waitForFunction(() => window.__game.room === 'hub' && window.__game.ready);
  await expect(page.locator('#back')).toBeHidden();
});

test('every way out of the garden has its name over it, and the name is a link', async ({ page }) => {
  await gameReady(page);
  await expect(page.locator('#labels a')).toHaveText(['about', 'socials', 'blog', 'projects']);
  await page.click('#labels a:has-text("socials")');
  await page.waitForFunction(() => window.__game.room === 'socials' && window.__game.ready);
  await expect(page.locator('#labels a')).toHaveCount(0);
});

test('a click on the boat makes the running jump aboard', async ({ page }) => {
  await gameReady(page);
  await walkTo(page, 380);
  await page.waitForTimeout(700);
  await clickThing(page, 'boat-island');
  await page.waitForFunction(() => window.__game.room === 'island' && window.__game.ready, null, { timeout: 12000 });
  expect(await page.evaluate(() => window.__game.splashes)).toBe(0);
});

test('an arrow key takes over from a click', async ({ page }) => {
  await gameReady(page);
  await clickThing(page, 'gate-projects');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowLeft', { delay: 80 });
  await page.waitForTimeout(100);
  const x = await page.evaluate(() => window.__game.player.x);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.__game.player.x)).toBe(x);
});

test('tab moves on from the garden to the links', async ({ page }) => {
  await gameReady(page);
  expect(await page.evaluate(() => document.activeElement.id)).toBe('game');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement.tagName)).toBe('A');
});

test('past the garden the arrow keys scroll the page, and the garden rests in silence', async ({ page }) => {
  await gameReady(page);
  await page.evaluate(() => document.getElementById('hello').scrollIntoView({ behavior: 'instant' }));
  await page.waitForFunction(() => document.activeElement !== document.getElementById('game'));
  const [y, x] = await page.evaluate(() => [scrollY, window.__game.player.x]);
  await page.keyboard.press('ArrowUp');
  await expect.poll(() => page.evaluate(() => scrollY)).toBeLessThan(y);
  expect(await page.evaluate(() => window.__game.player.x)).toBe(x);
  expect(await page.evaluate(() => window.__game.sound.waves)).toBe(0);
});

test('a section link scrolls the page and leaves the garden where it was', async ({ page }) => {
  await openRoom(page, 'about');
  await page.waitForFunction(() => window.__game.moving === false);
  await page.click('.top a:has-text("projects")');
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => [location.hash, window.__game.room, scrollY > 200])).toEqual(['#work', 'about', true]);
  await page.goto('/#work');
  await page.reload();
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => [location.hash, window.__game.room])).toEqual(['#work', 'hub']);
});

test('from far down the page, a room link brings the garden back into view', async ({ page }) => {
  await gameReady(page);
  await page.evaluate(() => document.getElementById('hello').scrollIntoView({ behavior: 'instant' }));
  await page.waitForTimeout(200);
  await page.evaluate(() => { location.hash = '#/blog'; });
  await page.waitForFunction(() => window.__game.room === 'blog' && window.__game.ready && window.__game.moving === false);
  await expect(page.locator('#stage')).toBeInViewport({ ratio: 0.9 });
});

test('a chat opened with a click starts on its first answer, wherever the mouse rests', async ({ page }) => {
  await openRoom(page, 'blog');
  await page.waitForFunction(() => window.__game.moving === false);
  const holder = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stele').id);
  await clickThing(page, holder);
  await expect(page.locator('#panel')).toBeVisible({ timeout: 10000 });
  await page.waitForTimeout(400);
  await expect(page.locator('#panel-choices .choice').first()).toHaveClass(/sel/);
  await page.locator('#panel-choices .choice').nth(1).hover();
  await expect(page.locator('#panel-choices .choice').nth(1)).toHaveClass(/sel/);
});

// ---------- where am I ----------
const here = (page) => page.locator('.top nav a[aria-current]');

test('in every room the menu, the sign and the tab say where you are', async ({ page }) => {
  await gameReady(page);
  await expect(here(page)).toHaveText(['home']);
  await expect(page.locator('#title')).toBeHidden();
  for (const [room, entry] of [['about', ['about']], ['projects', ['projects']], ['blog', ['blog']], ['burrow', ['interests']], ['socials', []], ['island', []]]) {
    await page.evaluate((r) => { location.hash = `#/${r}`; }, room);
    await page.waitForFunction((r) => window.__game.room === r && window.__game.ready, room);
    await expect(here(page)).toHaveText(entry);
    await expect(page.locator('#title')).toBeVisible();
    await expect(page.locator('#title')).toHaveText(room);
    await expect(page).toHaveTitle(`${room} · Arda Akman`);
  }
  await page.click('.top nav a:has-text("home")');
  await page.waitForFunction(() => window.__game.room === 'hub' && window.__game.ready);
  await expect(here(page)).toHaveText(['home']);
  await expect(page).toHaveTitle('Arda Akman');
});

test('down the page the menu stays in sight and marks the section you are reading', async ({ page }) => {
  await gameReady(page);
  for (const name of ['about', 'projects', 'interests']) {
    await page.click(`.top nav a:has-text("${name}")`);
    await expect(here(page)).toHaveText([name]);
    await expect(here(page)).toBeInViewport();
  }
  await page.click('.top nav a:has-text("home")');
  await expect(here(page)).toHaveText(['home']);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('blog pages mark blog in the menu', async ({ page }) => {
  for (const url of ['/blog/', '/blog/how-do-models-vote.html']) {
    await page.goto(url);
    await expect(here(page)).toHaveText(['blog']);
  }
});

test('a link in the box has one unbroken underline', async ({ page }) => {
  await openRoom(page, 'projects');
  await page.waitForFunction(() => window.__game.moving === false);
  await clickThing(page, await page.evaluate(() => window.__game.things.find((t) => t.kind === 'shrine').id));
  await expect(page.locator('#panel')).toBeVisible({ timeout: 10000 });
  await expect(page.locator('#panel-body .links a').first()).toHaveText('visit ↗');
  await expect(page.locator('#panel-body .links a').first().locator('.tw')).toHaveCount(1);
});

test('sound is off for a new visitor, and stays silent while they play', async ({ browser }) => {
  const page = await (await browser.newContext()).newPage(); // without the tests' own setting
  await gameReady(page);
  await expect(page.locator('#sound-toggle')).toHaveText('sound off');
  await page.keyboard.press('ArrowRight', { delay: 200 });
  expect(await page.evaluate(() => window.__game.sound.on)).toBe(false);
  await page.context().close();
});

test('coming back from a post goes straight to the blog room, never through the garden', async ({ page }) => {
  await page.route('**/vendor/kaplay.mjs', async (r) => { await new Promise((res) => setTimeout(res, 1500)); await r.continue(); });
  await page.goto('/blog/how-do-models-vote.html');
  await page.click('.garden-back');
  await page.waitForSelector('#stage');
  await expect(page.locator('#poster')).toBeHidden();
  await expect(here(page)).toHaveText(['blog']);
  await page.waitForFunction(() => window.__game?.ready === true);
  expect(await page.evaluate(() => window.__game.room)).toBe('blog');
  await expect(page.locator('#poster')).toBeHidden();
});
