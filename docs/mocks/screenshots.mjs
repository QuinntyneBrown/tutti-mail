// Screenshots every mock: node docs/mocks/screenshots.mjs <output-dir> [filter] (after npm ci)
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { SCREENS } from './screens.mjs';

const out = path.resolve(process.argv[2] ?? 'mock-screenshots');
const filter = process.argv[3];
const sizes = { 360: 780, 768: 1024, 1280: 800, 1920: 1080 };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const problems = [];
for (const [width, height] of Object.entries(sizes)) {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: +width, height }, reducedMotion: 'reduce', hasTouch: +width < 800, isMobile: +width < 800 });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${page.url()}: ${e.message}`));
    page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
    page.on('request', (r) => r.url().startsWith('file:') || problems.push(`outside request: ${r.url()}`));
    for (const [screen, state] of SCREENS.flatMap(([, items]) => items)) {
      const name = `${screen}${state ? '-' + state : ''}`;
      if (filter && !new RegExp(filter).test(name)) continue;
      const url = new URL('app.html', import.meta.url);
      url.search = new URLSearchParams({ screen, state, theme });
      await page.goto(url.href);
      await page.evaluate(() => document.fonts.ready);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (wide > 0) problems.push(`${name} ${width} ${theme}: scrolls sideways by ${wide}px`);
      // Anything a person could click that is cut off by the window edge.
      const cut = await page.evaluate(() => [...document.querySelectorAll('button, a, input, select')]
        .filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).visibility === 'visible' && !e.closest('.subnav, .tabs, .row__under, .sidebar') && (r.right > innerWidth + 1 || r.left < -1); })
        .map((e) => e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30)));
      if (cut.length) problems.push(`${name} ${width} ${theme}: off screen: ${cut.join(', ')}`);
      await page.screenshot({ path: path.join(out, `${name}--${width}-${theme}.png`), animations: 'disabled' });
    }
    await context.close();
  }
}
await browser.close();
console.log(problems.join('\n') || 'No problems found.');
