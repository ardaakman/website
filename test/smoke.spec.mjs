import { test, expect } from '@playwright/test';

const GUIDE = '← → move · space jump · x strike · ↑ read / enter · ↓ descend · esc close';

async function gameReady(page) {
  await page.goto('/');
  await page.waitForFunction(() => window.__game?.ready === true);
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

test('game page loads clean with the guide and toggle', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await gameReady(page);
  await expect(page.locator('canvas#game')).toBeVisible();
  await expect(page.locator('#guide')).toHaveText(GUIDE);
  await expect(page.locator('#mode-toggle')).toHaveText('simple mode');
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

test('tablet leads to the about room, whose first stone holds the bio', async ({ page }) => {
  await gameReady(page);
  await walkTo(page, 48);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => location.hash === '#/about' && window.__game.room === 'about');
  await page.waitForFunction(() => window.__game.ready === true);
  const stoneX = await page.evaluate(() => window.__game.things.find((t) => t.kind === 'stone').x + 8);
  await walkTo(page, stoneX);
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('I build backend systems');
  // While the panel is open the character stays put.
  const x = await page.evaluate(() => window.__game.player.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => window.__game.player.x)).toBe(x);
  await page.keyboard.press('Escape');
  await expect(page.locator('#panel')).toBeHidden();
  await page.goBack();
  await page.waitForFunction(() => window.__game.room === 'hub');
});

test('gate leads to the projects room with one shrine per project', async ({ page }) => {
  await gameReady(page);
  await walkTo(page, 222);
  await page.keyboard.press('ArrowUp');
  await page.waitForFunction(() => window.__game.room === 'projects' && window.__game.ready);
  expect(await page.evaluate(() => window.__game.things.filter((t) => t.kind === 'shrine').length)).toBe(1);
});

test('striking a crystal opens its link once', async ({ page, context }) => {
  await gameReady(page);
  await walkTo(page, 86);
  const popups = [];
  context.on('page', (p) => popups.push(p));
  await page.keyboard.down('Space');
  await page.waitForTimeout(170);
  await page.keyboard.press('x');
  await page.keyboard.press('x');
  await page.keyboard.up('Space');
  await page.waitForTimeout(800);
  expect(popups.length).toBe(1);
  await popups[0].waitForLoadState('commit').catch(() => {});
  expect(popups[0].url()).toContain('github.com/ardaakman');
});

test('lift descends to the blog room', async ({ page }) => {
  await gameReady(page);
  await walkTo(page, 172);
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => window.__game.room === 'blog' && window.__game.ready);
  expect(await page.evaluate(() => window.__game.things.map((t) => t.kind))).toContain('engraving');
});

test('simple mode toggle goes to the simple page and remembers it', async ({ page }) => {
  await gameReady(page);
  await page.click('#mode-toggle');
  await page.waitForURL('**/simple.html');
  expect(await page.evaluate(() => localStorage.getItem('mode'))).toBe('simple');
  await page.goto('/');
  await page.waitForURL('**/simple.html');
  await page.click('#mode-toggle');
  await page.waitForFunction(() => window.__game?.ready === true);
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
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  test('starts in simple mode', async ({ page }) => {
    await page.goto('/');
    await page.waitForURL('**/simple.html');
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

test('a failed game load falls back to the simple page', async ({ page }) => {
  await page.route('**/game/scenery.js', (r) => r.abort());
  await page.goto('/');
  await page.waitForURL('**/simple.html');
});
