// The walking path, on an empty server: set up, sign in, read, reply, compose, send, undo, search.
// Traces to L2-071 (TM-016) for local startup and account switching.
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, newPassword, rememberOwner, signedIn, type Person } from '../support/mail';

test.describe.configure({ mode: 'serial' });

const owner: Person = { localPart: 'quinntyne', name: 'Quinntyne', address: 'quinntyne@home.arpa', password: newPassword() };

// TM-010
test('the first run creates the owner and opens an empty inbox', async ({ page }) => {
  const mail = new MailPage(page);
  await page.goto('/');
  await expect(mail.title()).toHaveText('Set up your mail');

  await page.getByLabel('Your name').fill(owner.name);
  await page.getByLabel('Address').fill(owner.localPart);
  await page.getByLabel('Password', { exact: true }).fill('short');
  await page.getByRole('button', { name: 'Create my mail server' }).click();
  await expect(page.getByText('Use at least 10 characters.')).toBeVisible();

  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Create my mail server' }).click();

  await expect(mail.title()).toHaveText('Your mail server is ready');
  await expect(page.getByText('https://testbox.local:')).toBeVisible();
  rememberOwner(owner);
  await page.getByRole('button', { name: 'Open my inbox' }).click();

  await expect(mail.title()).toHaveText('Inbox');
  await expect(page.getByRole('heading', { name: 'No mail yet' })).toBeVisible();
});

// TM-016, TM-012
test('a fresh local browser opens the owner inbox without showing the password form', async ({ page }) => {
  const mail = new MailPage(page);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector('input[type="password"]')) document.documentElement.dataset['askedForPassword'] = 'yes';
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('/');
  await expect(mail.title()).toHaveText('Inbox');
  await expect(page.locator('html')).not.toHaveAttribute('data-asked-for-password', 'yes');
  const current = async () => (await page.request.get('/api/v1/session')).json();
  const session = await current();
  expect(session.account.address).toBe(owner.address);
  await page.reload();
  await expect(mail.title()).toHaveText('Inbox');
  expect((await current()).csrfToken).toBe(session.csrfToken);

  await page.getByRole('button', { name: /^Account/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(mail.title()).toHaveText('Welcome back');
  await page.goto('/');
  await expect(mail.title()).toHaveText('Welcome back');
});

// TM-016, TM-042
test('a fresh local browser keeps a bookmarked mail view on a phone-sized screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/sent');
  await expect(new MailPage(page).title()).toHaveText('Sent');
  await expect(page).toHaveURL(/\/sent$/);
});

// TM-012, TM-016
test('a person signs in, and a wrong password says nothing about the address', async ({ page }) => {
  const mail = new MailPage(page);
  await page.goto('/signin');
  await expect(mail.title()).toHaveText('Welcome back');

  await page.getByLabel('Address').fill(owner.address);
  await page.getByLabel('Password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText('That address and password don’t match.');

  await page.getByLabel('Password', { exact: true }).fill(owner.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(mail.title()).toHaveText('Inbox');
});

// TM-023, TM-024, TM-028, TM-029, TM-031, TM-040
test('read, reply, write, send, undo and search', async ({ browser }) => {
  const sam = await member(browser, 'Sam Okafor');
  const samApi = await Client.signIn(browser, sam);
  const { page } = await signedIn(browser, owner);
  const mail = new MailPage(page);
  await mail.open();
  await expect(mail.title()).toHaveText('Inbox');

  // New mail arrives by itself and is unread.
  await samApi.send([owner.address], 'Furnace filter', 'I swapped the filter and attached nothing.');
  const row = mail.row('Furnace filter');
  await expect(row).toHaveClass(/row--unread/);
  await expect(row).toContainText('Sam Okafor');

  // Read.
  await mail.openRow('Furnace filter');
  await expect(mail.thread().getByRole('heading', { name: 'Furnace filter' })).toBeVisible();
  await expect(mail.thread()).toContainText('I swapped the filter');
  await expect(row).not.toHaveClass(/row--unread/);

  // Reply, with a short undo so that the test can wait for delivery.
  await mail.thread().getByRole('button', { name: 'Reply', exact: true }).last().click();
  await expect(mail.composer()).toContainText('Sam Okafor');
  await mail.composer().getByRole('textbox', { name: 'Message' }).fill('Thank you for doing the filter.');
  await expect(mail.composer()).toContainText('Draft saved');
  await mail.send();
  await expect(mail.toast()).toContainText(/Sending in \d+ seconds/);
  await mail.toast().getByRole('button', { name: /Undo/ }).click();

  // Undone: it is a draft again, open, and nobody has it.
  await expect(mail.composer().getByRole('textbox', { name: 'Message' })).toContainText('Thank you for doing the filter.');
  expect((await samApi.call('get', '/api/v1/messages?label=inbox')).items).toHaveLength(0);
  await mail.send();
  await expect(mail.toast()).toContainText('Message sent', { timeout: 20_000 });
  await expect(mail.thread()).toContainText('Thank you for doing the filter.');
  await expect.poll(async () => (await samApi.call('get', '/api/v1/messages?label=inbox')).items.length).toBe(1);

  // Write a new message.
  await page.getByRole('link', { name: 'Write' }).or(page.getByRole('button', { name: 'Write' })).first().click();
  await mail.write(sam.address, 'Saturday soil', 'Who is picking up the soil?');
  await mail.send();
  await expect(mail.toast()).toContainText(/Sending in \d+ seconds/);
  await expect(mail.toast()).toContainText('Message sent', { timeout: 20_000 });
  await page.getByRole('link', { name: 'Sent' }).click();
  await expect(mail.row('Saturday soil')).toContainText('To Sam Okafor');

  // Search.
  await mail.search('from:sam filter');
  await expect(mail.row('Furnace filter')).toBeVisible();
  await expect(mail.row('Saturday soil')).toHaveCount(0);
  await mail.search('boiler warranty');
  await expect(page.getByRole('heading', { name: 'No results for “boiler warranty”' })).toBeVisible();
});
