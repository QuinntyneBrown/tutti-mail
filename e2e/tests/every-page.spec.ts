// Every page passes axe (WCAG 2.2 AA) in both themes and fits a 360 px screen (TM-041, TM-042).
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from '../support/guard';
import { Client, member, owner, signedIn } from '../support/mail';

async function check(page: Page, what: string) {
  await page.evaluate(() => document.fonts.ready);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`), what).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${what} scrolls sideways`).toBeLessThanOrEqual(0);
}

const PAGES = ['/inbox', '/starred', '/sent', '/drafts', '/all', '/spam', '/bin', '/search?q=nothing', '/settings/profile', '/settings/appearance', '/settings/mail', '/settings/notifications', '/labels', '/people', '/apps', '/connect'];

for (const colorScheme of ['light', 'dark'] as const)
  for (const width of [360, 1280]) {
    test(`every page at ${width}px, ${colorScheme}`, async ({ browser }) => {
      test.setTimeout(120_000);
      // The owner sees every page, People included.
      const me = owner();
      const sender = await Client.signIn(browser, await member(browser, 'Casey'));
      await sender.send([me.address], `Page check ${width} ${colorScheme}`, 'A line to read.');
      const { context, page } = await signedIn(browser, me, { colorScheme, viewport: { width, height: 780 }, reducedMotion: 'reduce' });
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.getByRole('heading').first()).toBeAttached();
        await page.waitForLoadState('load');
        await expect(page.locator('.row--skeleton')).toHaveCount(0);
        await check(page, path);
      }
      await page.goto('/inbox');
      await page.locator('.row__link', { hasText: `Page check ${width} ${colorScheme}` }).click();
      await expect(page.getByRole('region', { name: 'Conversation' }).getByText('A line to read.')).toBeVisible();
      await check(page, 'conversation');
      await page.getByRole('button', { name: 'Reply' }).last().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await check(page, 'composer');
      await context.close();

      const anonymous = await browser.newContext({ ignoreHTTPSErrors: true, colorScheme, viewport: { width, height: 780 }, baseURL: test.info().project.use.baseURL });
      const door = await anonymous.newPage();
      await door.goto('/signin');
      await expect(door.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
      await check(door, 'sign in');
      await anonymous.close();
    });
  }
