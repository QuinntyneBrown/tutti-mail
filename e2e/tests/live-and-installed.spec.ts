// Traces to: L2-037, L2-050, L2-052
// Two tabs stay in step, notifications wait to be asked for, and the app installs (TM-031, TM-043).
import type { Route } from '@playwright/test';
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, owner, signedIn } from '../support/mail';

// TM-031: delay the real subscription until after delivery, so the stream cannot replay it.
test('an inbox catches mail delivered before the event stream opens', async ({ browser }) => {
  const person = await member(browser, 'Opening');
  const { context, page } = await signedIn(browser, person);
  const sender = await Client.signIn(browser, owner());
  const stream = Promise.withResolvers<Route>();
  await page.route('**/api/v1/events', (route) => stream.resolve(route), { times: 1 });
  try {
    const mail = new MailPage(page);
    await mail.open();
    await expect(page.getByRole('heading', { name: 'No mail yet' })).toBeVisible();
    await sender.send([person.address], 'While connecting', 'Hello');
    await expect.poll(async () => {
      const inbox = await page.request.get('/api/v1/conversations?label=inbox');
      return (await inbox.json()).items.length;
    }).toBe(1);
    await (await stream.promise).continue();
    await Promise.all([
      expect(mail.row('While connecting')).toBeVisible({ timeout: 2000 }),
      expect(page.getByRole('link', { name: 'Inbox 1', exact: true })).toBeVisible({ timeout: 2000 }),
    ]);
  } finally {
    await sender.close();
    await context.close();
  }
});

// TM-031: a slow first page must not replace a newer one after a live delivery.
test('a late inbox response cannot erase a new arrival', async ({ browser }) => {
  const person = await member(browser, 'Slow read');
  const { context, page } = await signedIn(browser, person);
  const sender = await Client.signIn(browser, owner());
  const firstPage = Promise.withResolvers<() => Promise<void>>();
  await page.route('**/api/v1/conversations?*', async (route) => {
    const response = await route.fetch();
    firstPage.resolve(() => route.fulfill({ response }));
  }, { times: 1 });
  try {
    const connected = page.waitForResponse('**/api/v1/events');
    const mail = new MailPage(page);
    await mail.open();
    const deliverOldPage = await firstPage.promise;
    await connected;
    await sender.send([person.address], 'Newer than the page', 'Hello');
    await expect(mail.row('Newer than the page')).toBeVisible({ timeout: 2000 });
    const received = page.waitForEvent('requestfinished', (request) => request.url().includes('/conversations?'));
    await deliverOldPage();
    await received;
    await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await expect(mail.row('Newer than the page')).toBeVisible();
  } finally {
    await sender.close();
    await context.close();
  }
});

test('mail and actions show in every open tab without reloading', async ({ browser }) => {
  const person = await member(browser, 'Tabs');
  const { context, page } = await signedIn(browser, person);
  const second = await context.newPage();
  const [one, two] = [new MailPage(page), new MailPage(second)];
  await one.open();
  await two.open();
  await expect(second.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();

  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Just arrived', 'x');
  await expect(one.row('Just arrived')).toBeVisible();
  await expect(two.row('Just arrived')).toBeVisible();

  await page.keyboard.press('j');
  await page.keyboard.press('e');
  await expect(two.row('Just arrived')).toHaveCount(0);

  await page.getByRole('button', { name: /^Account/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(second.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await context.close();
});

test('notifications are asked for only when turned on', async ({ browser }) => {
  const person = await member(browser, 'Notify');
  const { context, page } = await signedIn(browser, person);
  // Stands in for the browser's own prompt, which a test cannot click.
  await context.addInitScript(() => {
    const log: string[] = ((window as any).asked = []);
    class Fake {
      static permission: NotificationPermission = 'default';
      static async requestPermission() {
        log.push('asked');
        return (Fake.permission = 'granted');
      }
      constructor(title: string, options: NotificationOptions) {
        log.push(`${title}: ${options.body}`);
      }
      close() {}
    }
    (window as any).Notification = Fake;
  });
  const asked = () => page.evaluate(() => (window as any).asked as string[]);
  await page.goto('/inbox');
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).first().click();
  await page.getByRole('link', { name: 'Notifications' }).click();
  expect(await asked()).toEqual([]);
  const toggle = page.getByRole('switch', { name: 'Tell me about new mail' });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  expect(await asked()).toEqual(['asked']);

  // A tab that is not being looked at says what arrived.
  await page.evaluate(() => (document.hasFocus = () => false));
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Look here', 'x');
  await expect.poll(asked).toContain(`${owner().name}: Look here`);
  await context.close();
});

test('the app can be installed and opens without the server', async ({ browser }) => {
  const person = await member(browser, 'Install');
  const { context, page } = await signedIn(browser, person);
  await page.goto('/inbox');
  const manifest = await (await context.request.get((await page.locator('link[rel=manifest]').getAttribute('href'))!)).json();
  expect(manifest).toMatchObject({ name: 'Tutti Mail', display: 'standalone', start_url: '/inbox' });
  expect(manifest.icons.map((i: any) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons) expect((await context.request.get(`/${icon.src.replace(/^\//, '')}`)).ok(), icon.src).toBe(true);
  // TM-044: the tab icons are served as pictures, not as the app's fallback page.
  for (const link of await page.locator('link[rel=icon]').all()) {
    const href = (await link.getAttribute('href'))!;
    const answer = await context.request.get(`/${href}`);
    expect(answer.headers()['content-type'], href).toMatch(/^image\//);
  }
  await expect(page.locator('link[rel=icon][href="favicon.ico"]')).toHaveCount(1);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).some((name) => name.includes('assets')))).toBe(true);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // Mail itself is never kept by the worker: only the app.
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => r.url)))).flat().filter((u) => u.includes('/api/')))).toEqual([]);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('img, svg, h1, p').first()).toBeVisible();
  await expect(page.getByText(/Can’t reach/).first()).toBeVisible();
  await context.close();
});
