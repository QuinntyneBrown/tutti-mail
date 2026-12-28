// What a person who lives in mail all day notices first (docs/design/review.md).
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, owner, signedIn } from '../support/mail';

test('a letter written in HTML is shown whole, however short its plain version is', async ({ browser }) => {
  const person = await member(browser, 'Letters');
  const sender = await Client.signIn(browser, owner());
  const rows = Array.from({ length: 12 }, (_, i) => `<tr><td>Jan ${i + 1}</td><td>Something on the calendar</td></tr>`).join('');
  await sender.send([person.address], 'Newsletter', 'Dates inside.', {
    html: `<h1>Winter term</h1><p>${'Term starts soon, and there is much to say about it. '.repeat(8)}</p><table>${rows}</table><p>See you there.</p>`,
  });
  for (const width of [360, 1280]) {
    const { context, page } = await signedIn(browser, person, { viewport: { width, height: 800 } });
    const mail = new MailPage(page);
    await mail.open();
    await mail.openRow('Newsletter');
    const frame = page.locator('iframe.message__frame');
    await expect(frame.contentFrame().getByText('See you there.')).toBeVisible();
    // Nothing is left to scroll to inside the frame, and it does not end in a page of blank space.
    await expect
      .poll(async () => {
        const letter = await frame.contentFrame().locator('body').evaluate((body) => body.getBoundingClientRect().height + 16);
        const shown = (await frame.boundingBox())!.height;
        return shown >= letter && shown < letter * 1.4 + 48;
      })
      .toBe(true);
    await context.close();
  }
});

test('a reply with a file needs no pointer, and Tab goes from who to what about', async ({ browser, browserName }) => {
  const person = await member(browser, 'Hands');
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Send me the list', 'The shopping list, when you can.');
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  const composer = mail.composer();
  await expect(mail.row('Send me the list')).toBeVisible();

  // Who, then what about: nothing in between.
  await page.keyboard.press('c');
  const to = composer.getByRole('combobox', { name: 'To' });
  await expect(to).toBeFocused();
  await page.keyboard.type('someone@home.arpa');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(composer.getByLabel('Subject')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(composer.getByRole('textbox', { name: 'Message' })).toBeFocused();
  // Send is the next stop after the words. Safari reaches buttons with Option and Tab.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(composer.getByRole('button', { name: 'Send' })).toBeFocused();
  await composer.getByRole('button', { name: 'Discard draft' }).press('Enter');
  await expect(composer).toBeHidden();

  await page.keyboard.press('j');
  await page.keyboard.press('Enter');
  await expect(mail.thread().getByRole('heading', { name: 'Send me the list' })).toBeVisible();
  await page.keyboard.press('r');
  await expect(composer.getByRole('textbox', { name: 'Message' })).toBeFocused();
  await page.keyboard.type('Here it is.');
  const chooser = page.waitForEvent('filechooser');
  await page.keyboard.press('ControlOrMeta+Shift+A');
  await (await chooser).setFiles({ name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('eggs') });
  await expect(composer.getByRole('list', { name: 'Attachments' })).toContainText('list.txt');
  await expect(composer.getByRole('progressbar')).toHaveCount(0);
  await composer.getByRole('textbox', { name: 'Message' }).focus();
  await page.keyboard.press('ControlOrMeta+Enter');
  await expect(mail.toast()).toContainText('Sending in');
  await context.close();
});

test('the list is dense, and the row the keyboard is on keeps its sender and time in sight', async ({ browser }) => {
  const person = await member(browser, 'Dense');
  const sender = await Client.signIn(browser, owner());
  for (let i = 12; i; i--) await sender.send([person.address], `Note ${i}`, 'A line of ordinary words for the snippet.');
  const { context, page } = await signedIn(browser, person, { viewport: { width: 1280, height: 800 } });
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.rows()).toHaveCount(12);
  // Eight conversations without scrolling on a small laptop.
  await expect(mail.rows().nth(7)).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('j');
  const row = mail.rows().first();
  await expect(row.locator('.row__actions')).toBeVisible();
  const actions = (await row.locator('.row__actions').boundingBox())!;
  for (const part of ['.row__who', '.row__time', '.row__subject']) {
    const box = (await row.locator(part).boundingBox())!;
    expect(actions.y >= box.y + box.height || actions.x >= box.x + box.width, `${part} is covered`).toBe(true);
  }
  await context.close();
});

test('triage by keyboard never leaves you wondering where you are', async ({ browser }) => {
  const person = await member(browser, 'Triage');
  const sender = await Client.signIn(browser, owner());
  for (let i = 20; i; i--) await sender.send([person.address], `Item ${String(i).padStart(2, '0')}`, `Number ${i}`);
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.rows().first()).toContainText('Item 01');
  const cursor = page.locator('.row--cursor');

  // With nothing pointed at, an action key points first, and acts when pressed again.
  await page.keyboard.press('e');
  await expect(cursor).toContainText('Item 01');
  await expect(mail.row('Item 01')).toHaveCount(1);

  await page.keyboard.press('ArrowDown');
  await expect(cursor).toContainText('Item 02');
  await page.keyboard.press('ArrowUp');
  await expect(cursor).toContainText('Item 01');

  // Undo goes back to what came back.
  await page.keyboard.press('e');
  await expect(cursor).toContainText('Item 02');
  await page.keyboard.press('z');
  await expect(cursor).toContainText('Item 01');
  await expect(cursor.locator('.row__link')).toBeFocused();

  // The same while reading: the pane moves on, and undo brings it back.
  await page.keyboard.press('Enter');
  const thread = mail.thread();
  await expect(thread.getByRole('heading', { name: 'Item 01' })).toBeVisible();
  await page.keyboard.press('e');
  await expect(thread.getByRole('heading', { name: 'Item 02' })).toBeVisible();
  await page.keyboard.press('z');
  await expect(thread.getByRole('heading', { name: 'Item 01' })).toBeVisible();

  // All twenty, one key each.
  for (let i = 1; i <= 20; i++) {
    await expect(cursor).toContainText(`Item ${String(i).padStart(2, '0')}`);
    await page.keyboard.press(i % 4 ? 'e' : '#');
  }
  await expect(mail.rows()).toHaveCount(0);
  await context.close();
});

test('finding, labelling and writing hand the keyboard back where it was', async ({ browser }) => {
  const person = await member(browser, 'Finder');
  const me = await Client.signIn(browser, person);
  await me.call('post', '/api/v1/labels', { name: 'House', colour: 'green' });
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Boiler certificate', 'Keep this.');
  await sender.send([person.address], 'Lunch', 'Soup.');
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.rows()).toHaveCount(2);

  // Find an old message: slash, words, Enter, Enter.
  await page.keyboard.press('/');
  await page.keyboard.type('boiler');
  await page.keyboard.press('Enter');
  await expect(mail.rows().first().locator('.row__link')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(mail.thread().getByRole('heading', { name: 'Boiler certificate' })).toBeVisible();

  // Label it without reaching for the pointer.
  await page.keyboard.press('l');
  await expect(page.getByRole('checkbox', { name: 'House' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(mail.thread().locator('.tag', { hasText: 'House' })).toBeVisible();

  // Writing gives focus back to the row it came from.
  const link = mail.rows().first().locator('.row__link');
  await link.focus();
  await page.keyboard.press('c');
  await expect(mail.composer()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(mail.composer()).toBeHidden();
  await expect(link).toBeFocused();
  await context.close();
});

test('a phone shows no key caps, and nothing found leaves no empty pane beside it', async ({ browser }) => {
  const person = await member(browser, 'Pocket');
  const phone = await signedIn(browser, person, { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
  await phone.page.goto('/inbox');
  await phone.page.getByRole('button', { name: 'Open mailboxes' }).click();
  await expect(phone.page.getByRole('button', { name: 'Write' }).first()).toBeVisible();
  await expect(phone.page.locator('kbd:visible')).toHaveCount(0);

  // TM-042, L2-046: a person chosen stays on the line that says To.
  await phone.page.goto('/inbox');
  await phone.page.locator('.fab').click();
  const composer = phone.page.locator('dialog.composer');
  await composer.getByRole('combobox', { name: 'To' }).fill('someone.long@home.arpa'.slice(0, 7) + '@home.arpa');
  await composer.getByRole('combobox', { name: 'To' }).press('Enter');
  await expect(composer.locator('.person')).toBeVisible();
  // Both positions must come from the same frame while the composer slides up.
  const offset = await composer.getByText('To', { exact: true }).evaluate((label) => {
    const chip = label.closest('.recipients')!.querySelector('.person')!.getBoundingClientRect();
    const to = label.getBoundingClientRect();
    return Math.abs(chip.y + chip.height / 2 - (to.y + to.height / 2));
  });
  expect(offset).toBeLessThan(6);
  await phone.context.close();

  const desk = await signedIn(browser, person, { viewport: { width: 1280, height: 800 } });
  await desk.page.goto('/search?q=nothingatall');
  await expect(desk.page.getByRole('heading', { name: /No results/ })).toBeVisible();
  await expect(desk.page.getByRole('region', { name: 'Conversation' })).toBeHidden();
  await desk.context.close();
});

test('the empty pane says what is waiting, and Enter reads it', async ({ browser }) => {
  const person = await member(browser, 'Arrive');
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Older news', 'x');
  await sender.send([person.address], 'Newest news', 'y');
  const { context, page } = await signedIn(browser, person, { viewport: { width: 1280, height: 800 } });
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.thread()).toContainText(`2 unread. The newest is from ${owner().name}.`);
  await page.keyboard.press('Enter');
  await expect(mail.thread().getByRole('heading', { name: 'Newest news' })).toBeVisible();
  await context.close();
});
