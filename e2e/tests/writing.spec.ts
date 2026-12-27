// Writing: formatting, images, attachments, chips, drafts and refusals (TM-027 to TM-031).
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, signedIn } from '../support/mail';

const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpcZgAAAABJRU5ErkJggg==', 'base64');

test('formatting, a picture in the text, and files added or dropped all arrive', async ({ browser }) => {
  const writer = await member(browser, 'Writer');
  const friend = await member(browser, 'Zebedee');
  // Suggestions come from people the writer can write to.
  const { context, page } = await signedIn(browser, writer);
  const mail = new MailPage(page);
  await mail.open();
  await page.getByRole('button', { name: 'Write' }).first().click();
  const composer = mail.composer();

  const to = composer.getByRole('combobox', { name: 'To' });
  await to.fill(friend.localPart.slice(0, 9));
  await page.getByRole('option', { name: new RegExp(friend.address) }).click();
  await expect(composer.locator('.person')).toContainText('Zebedee');
  await composer.getByLabel('Subject').fill('With everything');

  const body = composer.getByRole('textbox', { name: 'Message' });
  await body.click();
  await composer.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type('Strong words');
  await composer.getByRole('button', { name: 'Bold' }).click();
  await page.keyboard.type(' and plain ones.');

  await composer.getByTestId('image').setInputFiles({ name: 'dot.png', mimeType: 'image/png', buffer: PIXEL });
  await expect(body.locator('img')).toHaveCount(1);
  await composer.getByTestId('attach').setInputFiles({ name: 'list.txt', mimeType: 'text/plain', buffer: Buffer.from('eggs') });
  await expect(composer.getByRole('list', { name: 'Attachments' })).toContainText('list.txt');
  await composer.evaluate((dialog) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['dropped'], 'dropped.txt', { type: 'text/plain' }));
    for (const type of ['dragenter', 'dragover', 'drop']) dialog.dispatchEvent(new DragEvent(type, { dataTransfer: transfer, bubbles: true, cancelable: true }));
  });
  await expect(composer.getByRole('list', { name: 'Attachments' })).toContainText('dropped.txt');
  await expect(composer.getByRole('progressbar')).toHaveCount(0);
  // Styled here too, before any received message with files has ever been shown.
  await expect(composer.getByRole('listitem').filter({ hasText: 'list.txt' })).toHaveCSS('display', 'flex');
  await mail.send();
  await expect(mail.toast()).toContainText('Sending in');
  // Ten seconds to change your mind, then it is delivered.
  const reader = await Client.signIn(browser, friend);
  await expect.poll(async () => (await reader.call('get', '/api/v1/messages')).items.length, { timeout: 25_000 }).toBe(1);

  const { context: other, page: inbox } = await signedIn(browser, friend);
  const received = new MailPage(inbox);
  await received.open();
  await received.openRow('With everything');
  const inside = inbox.frameLocator('iframe.message__frame');
  await expect(inside.locator('b, strong')).toHaveText('Strong words');
  await expect(inside.locator('img[src^="data:image/png"]')).toHaveCount(1);
  const files = inbox.getByRole('list', { name: 'Attachments' });
  await expect(files).toContainText('list.txt');
  await expect(files).toContainText('dropped.txt');

  // Forwarding carries the files along.
  await inbox.getByRole('button', { name: 'Forward' }).last().click();
  await expect(received.composer().getByRole('list', { name: 'Attachments' })).toContainText('dropped.txt');
  await context.close();
  await other.close();
});

test('a draft is saved while writing and is there after closing the tab', async ({ browser }) => {
  const person = await member(browser, 'Drafter');
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  await page.getByRole('button', { name: 'Write' }).first().click();
  await mail.composer().getByLabel('Subject').fill('Half a thought');
  await mail.composer().getByRole('textbox', { name: 'Message' }).fill('to be finished');
  await expect(mail.composer().getByText('Draft saved')).toBeVisible();
  await page.close();

  const again = await context.newPage();
  await again.goto('/drafts');
  const drafts = new MailPage(again);
  await drafts.openRow('Half a thought');
  await expect(drafts.composer().getByRole('textbox', { name: 'Message' })).toHaveText('to be finished');

  // A second device changes it: neither copy is lost.
  const api = await Client.signIn(browser, person);
  const draft = (await api.call('get', '/api/v1/drafts')).items[0];
  await api.call('put', `/api/v1/drafts/${draft.id}`, { revision: draft.revision, content: { ...draft.content, text: 'from the other device' } });
  await drafts.composer().getByRole('textbox', { name: 'Message' }).fill('typed here');
  await expect(drafts.composer().getByText('changed on another device')).toBeVisible();
  await drafts.composer().getByRole('button', { name: 'Keep mine as a new draft' }).click();
  await expect.poll(async () => (await api.call('get', '/api/v1/drafts')).items.length).toBe(2);
  await context.close();
});

test('an address outside the house is refused and the message is kept', async ({ browser }) => {
  const person = await member(browser, 'Outside');
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);
  await mail.open();
  await page.getByRole('button', { name: 'Write' }).first().click();
  await mail.write('friend@example.com', 'Hello out there', 'Anyone?');
  await mail.send();
  await expect(mail.composer().getByRole('alert')).toContainText('friend@example.com');
  await expect(mail.composer().getByRole('textbox', { name: 'Message' })).toHaveText('Anyone?');
  await context.close();
});

test('losing the server says so, keeps what was written and saves it on return', async ({ browser }) => {
  const person = await member(browser, 'Offline');
  // Without the app's worker: its requests do not go offline with the test's.
  const { context, page } = await signedIn(browser, person, { serviceWorkers: 'block' });
  const mail = new MailPage(page);
  await mail.open();
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
  await page.getByRole('button', { name: 'Write' }).first().click();
  await context.setOffline(true);
  await mail.composer().getByLabel('Subject').fill('Written in the dark');
  await expect(page.locator('.banner--warning').first()).toBeVisible();
  await context.setOffline(false);
  const api = await Client.signIn(browser, person);
  await expect.poll(async () => (await api.call('get', '/api/v1/drafts')).items.map((d: any) => d.content.subject), { timeout: 20_000 }).toEqual(['Written in the dark']);
  await context.close();
});
