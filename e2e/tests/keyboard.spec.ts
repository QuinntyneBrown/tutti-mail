// Traces to: L2-034, L2-037, L2-048, L2-049, L2-069
// Keyboard actions, Undo and rollback (TM-025, TM-031, TM-040, TM-041).
import type { Route } from '@playwright/test';
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, owner, signedIn } from '../support/mail';

test('move, act, undo and go places with single keys', async ({ browser }) => {
  const person = await member(browser, 'Keys');
  const sender = await Client.signIn(browser, owner());
  for (const subject of ['Third', 'Second', 'First']) await sender.send([person.address], subject, `About ${subject}`);
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.rows()).toHaveCount(3);
  const cursor = page.locator('.row--cursor, .row--open');

  await page.keyboard.press('j');
  await expect(cursor).toContainText('First');
  await page.keyboard.press('j');
  await expect(cursor).toContainText('Second');
  await page.keyboard.press('k');
  await expect(cursor).toContainText('First');

  await page.keyboard.press('e');
  await expect(mail.row('First')).toHaveCount(0);
  await expect(mail.toast()).toContainText('archived');
  await page.keyboard.press('z');
  await expect(mail.row('First')).toHaveCount(1);

  await mail.row('Third').locator('.row__link').focus();
  await page.keyboard.press('Enter');
  await expect(mail.thread().getByRole('heading', { name: 'Third' })).toBeVisible();
  await page.keyboard.press('#');
  await expect(mail.row('Third')).toHaveCount(0);
  await page.keyboard.press('z');
  await expect(mail.row('Third')).toHaveCount(1);

  await page.keyboard.press('Escape');
  await page.keyboard.press('g');
  await page.keyboard.press('t');
  await expect(page).toHaveURL(/\/sent$/);
  await page.keyboard.press('g');
  await page.keyboard.press('i');
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await expect(mail.rows()).toHaveCount(3);

  await page.keyboard.press('j');
  await page.keyboard.press('x');
  await expect(page.locator('.row--checked')).toHaveCount(1);
  await page.keyboard.press('s');
  await expect(page.locator('.row__star--on')).toHaveCount(1);

  await page.keyboard.press('/');
  await expect(page.getByRole('combobox', { name: 'Search mail' })).toBeFocused();
  // Typing in a field is typing, never a shortcut.
  await page.keyboard.type('e#c');
  await expect(mail.rows()).toHaveCount(3);
  await expect(mail.composer()).toHaveCount(0);
  await context.close();
});

test('quick moves keep focus with the cursor between frames (TM-041, TM-046)', async ({ browser }) => {
  const person = await member(browser, 'Quick');
  const sender = await Client.signIn(browser, owner());
  for (const subject of ['Second', 'First']) await sender.send([person.address], subject, subject);
  await sender.close();
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  try {
    await mail.open();
    await expect(mail.rows()).toHaveCount(2);
    // Deliver the next key to the focused element before a timer or frame can run.
    const moves = await page.evaluate(() =>
      ['j', 'j', 'k', 'ArrowDown', 'ArrowUp', 'j'].map((key) => {
        (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
        return document.querySelector('.row--cursor .row__link:focus .row__subject')?.textContent?.trim();
      }),
    );
    expect(moves).toEqual(['First', 'Second', 'First', 'Second', 'First', 'Second']);
    await page.keyboard.press('Enter');
    await expect(mail.thread().getByRole('heading', { name: 'Second' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('two quick archives keep the reading pane with the cursor (TM-041)', async ({ browser }) => {
  const person = await member(browser, 'Triage');
  const sender = await Client.signIn(browser, owner());
  for (const subject of ['Fourth', 'Third', 'Second', 'First']) await sender.send([person.address], subject, subject);
  await sender.close();
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mail.open();
    await mail.row('First').locator('.row__link').click();
    await expect(mail.thread().getByRole('heading', { name: 'First' })).toBeVisible();
    // The route to the second conversation has yet to settle when the second archive starts.
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++)
        (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true, cancelable: true }));
    });
    await expect(mail.rows()).toHaveCount(2);
    await expect(mail.thread().getByRole('heading', { name: 'Third' })).toBeVisible();
    await expect(mail.row('Third').locator('.row__link')).toBeFocused();
    await expect(page.locator('.row--cursor')).toContainText('Third');
  } finally {
    await context.close();
  }
});

test('the palette and the shortcut sheet keep the keyboard inside them', async ({ browser }) => {
  const person = await member(browser, 'Palette');
  const { context, page } = await signedIn(browser, person);
  await page.goto('/inbox');
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();

  await page.keyboard.press('?');
  const sheet = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(sheet).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    // A modal dialog keeps focus off the page behind it.
    expect(await page.evaluate(() => !document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('dialog'))).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  await page.keyboard.press('ControlOrMeta+k');
  const box = page.getByRole('combobox', { name: 'Type a command or search' });
  await expect(box).toBeFocused();
  await box.fill('drafts');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/drafts$/);

  await page.getByRole('button', { name: /^Account/ }).focus();
  await page.keyboard.press('Enter');
  const items = page.getByRole('menuitem');
  await expect(items.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(items.first()).toBeHidden();
  await expect(page.getByRole('button', { name: /^Account/ })).toBeFocused();

  // Single keys can be turned off; the palette and Escape still work.
  await page.goto('/settings/mail');
  await page.getByRole('switch', { name: 'Single-key shortcuts' }).click();
  await expect(page.getByRole('switch', { name: 'Single-key shortcuts' })).toHaveAttribute('aria-checked', 'false');
  await page.goto('/inbox');
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await page.keyboard.press('c');
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+k');
  await expect(box).toBeFocused();
  await context.close();
});

test('an action that the server refuses is taken back and said', async ({ browser }) => {
  const person = await member(browser, 'Rollback');
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Stays put', 'x');
  // Without the app's worker, so that the test can stand in for a server that says no.
  const { context, page } = await signedIn(browser, person, { serviceWorkers: 'block' });
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.row('Stays put')).toBeVisible();

  let answer!: () => void;
  const held = new Promise<void>((resolve) => (answer = resolve));
  await page.route('**/api/v1/actions', async (route) => {
    await held;
    await route.fulfill({ status: 500, json: { status: 500, code: 'internal', title: 'No' } });
  });
  await page.keyboard.press('j');
  await page.keyboard.press('e');
  // Gone before the server has answered...
  await expect(mail.row('Stays put')).toHaveCount(0);
  answer();
  // ...and back, with the reason, when it says no.
  await expect(mail.row('Stays put')).toHaveCount(1);
  await expect(page.locator('.toast--error')).toBeVisible();
  await context.close();
});

test('Undo returns to the restored conversation when a live refresh overlaps it', async ({ browser }) => {
  const person = await member(browser, 'Undo');
  const sender = await Client.signIn(browser, owner());
  const { context, page } = await signedIn(browser, person, { serviceWorkers: 'block' });
  try {
    await sender.send([person.address], 'Older', 'one');
    await sender.send([person.address], 'Newest', 'two');
    const mail = new MailPage(page);
    const undo = Promise.withResolvers<Route>();
    await page.route('**/api/v1/actions', (route) => {
      if (route.request().postDataJSON().action === 'moveToInbox') undo.resolve(route);
      else return route.continue();
    });
    await mail.open();
    await expect(mail.rows()).toHaveCount(2);
    await page.keyboard.press('j');
    await expect(mail.row('Newest').locator('.row__link')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(mail.thread().getByRole('heading', { name: 'Newest' })).toBeVisible();
    await page.keyboard.press('e');
    await expect(mail.thread().getByRole('heading', { name: 'Older' })).toBeVisible();
    await expect(mail.row('Newest')).toHaveCount(0);
    await page.keyboard.press('z');
    const inverse = await undo.promise;

    // Let a live update read the mailbox before the server receives the undo request.
    await sender.send([person.address], 'While waiting', 'three');
    await expect(mail.row('While waiting')).toBeVisible();
    await expect(mail.row('Newest')).toHaveCount(0);

    // The response to Undo and the resulting event each request the current list.
    const first = Promise.withResolvers<Route>();
    const second = Promise.withResolvers<Route>();
    const reads = [first, second];
    await page.route('**/api/v1/conversations?*', (route) => {
      reads.shift()!.resolve(route);
    }, { times: 2 });
    await inverse.continue();
    const [one, two] = await Promise.all([first.promise, second.promise]);
    await one.continue();
    // The completed read must take effect even though another is on the way.
    await expect(mail.row('Newest')).toBeVisible();
    await two.continue();
    await expect(mail.thread().getByRole('heading', { name: 'Newest' })).toBeVisible();
    await expect(mail.row('Newest').locator('.row__link')).toBeFocused();
  } finally {
    await sender.close();
    await context.close();
  }
});
