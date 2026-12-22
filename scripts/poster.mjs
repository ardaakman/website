// Takes the garden's still pictures (site/game/garden*.png) from the running game. Run it after
// changing how the hub looks: npm run poster
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const port = 4199;
const server = spawn('node', ['scripts/serve.mjs', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 500));
const browser = await chromium.launch();
try {
  for (const [time, file] of [['day', 'garden'], ['evening', 'garden-evening']]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(`http://127.0.0.1:${port}/?time=${time}`);
    await page.waitForFunction(() => window.__game?.ready && window.__game.moving === false);
    await page.waitForTimeout(1500);
    const shot = (scale) => page.evaluate((s) => {
      const c = document.createElement('canvas');
      c.width = 320 * s; c.height = s === 1 ? 180 : 168 * s;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      g.drawImage(document.getElementById('game'), 0, 0, 320 * s, 180 * s);
      return c.toDataURL('image/png').split(',')[1];
    }, scale);
    writeFileSync(`site/game/${file}.png`, Buffer.from(await shot(1), 'base64'));
    if (time === 'day') writeFileSync('site/game/garden-og.png', Buffer.from(await shot(4), 'base64'));
  }
} finally {
  await browser.close();
  server.kill();
}
