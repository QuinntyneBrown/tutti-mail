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

test('a reply with a file needs no pointer, and Tab goes from who to what about', async ({ browser }) => {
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
  // Send is the next stop after the words.
  await page.keyboard.press('Tab');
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
