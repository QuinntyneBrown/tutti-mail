// Drives the moments and runs axe on every mock: node docs/mocks/check.mjs (after npm ci)
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { SCREENS } from './screens.mjs';

const at = (screen, state = '', theme = 'light') => {
  const url = new URL('app.html', import.meta.url);
  url.search = new URLSearchParams({ screen, state, theme });
  return url.href;
};
const browser = await chromium.launch();
const failures = [];
const step = async (name, run, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...options });
  try {
    await run(await context.newPage(), context);
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${error.message.split("\n").slice(0, 40).join('\n     ')}`);
  }
  await context.close();
};
const count = (page) => page.locator('.rows .row:not(.row--gone)').count();

await step('J, E and Z: move, archive, undo', async (page) => {
  await page.goto(at('inbox'));
  const before = await count(page);
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm2');
  await page.keyboard.press('e');
  assert.equal(await count(page), before - 1);
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm3', 'focus moves to the next conversation');
  await page.getByRole('status').getByText('Conversation archived.').waitFor();
  await page.keyboard.press('z');
  assert.equal(await count(page), before);
});
await step('? opens the shortcut sheet and Esc closes it', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('?');
  await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 0);
});
await step('Ctrl K opens the command palette', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'Command palette' }).waitFor();
});
await step('G then S goes to starred', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('g');
  await page.keyboard.press('s');
  await page.waitForURL(/screen=starred/);
});
await step('swipe right archives, a short swipe does nothing', async (page, context) => {
  await page.goto(at('inbox'));
  const touch = await context.newCDPSession(page);
  const swipe = async (dx) => {
    const box = await page.locator('.row').first().boundingBox();
    const [x, y] = [box.x + 90, box.y + box.height / 2];
    const send = (type, px) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] });
    await send('touchStart', x);
    for (let i = 1; i <= 8; i++) await send('touchMove', x + (dx * i) / 8);
    await send('touchEnd');
  };
  const before = await count(page);
  await swipe(40);
  assert.equal(await count(page), before);
  await swipe(240);
  await page.waitForFunction((n) => document.querySelectorAll('.rows .row:not(.row--gone)').length === n, before - 1);
}, { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
await step('reduced motion leaves no long animation', async (page) => {
  await page.goto(at('inbox', 'arrive'));
  assert.ok((await page.locator('.row--arriving').evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))) < 0.01);
});

for (const theme of ['light', 'dark']) {
  for (const width of [360, 1280]) {
    await step(`axe WCAG 2.2 AA, every screen, ${width}px ${theme}`, async (page) => {
      const found = [];
      for (const [screen, state] of SCREENS.flatMap(([, items]) => items)) {
        await page.goto(at(screen, state, theme));
        await page.evaluate(() => document.fonts.ready);
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        for (const v of violations) found.push(`${screen} ${state}: ${v.id} ${v.nodes[0].target} (${v.nodes.length})`);
      }
      assert.ok(!found.length, '\n' + found.join('\n'));
    }, { viewport: { width, height: 780 } });
  }
}
await browser.close();
console.log(failures.length ? `\n${failures.length} failed.` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
