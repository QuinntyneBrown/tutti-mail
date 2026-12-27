// Settings do what they say: labels, filing, tokens, people, passwords and preferences.
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, newPassword, owner, signedIn } from '../support/mail';

test('a label is made, put on mail, renamed and deleted, and the mail stays', async ({ browser }) => {
  const person = await member(browser, 'Filer');
  const sender = await Client.signIn(browser, owner());
  await sender.send([person.address], 'Keep this', 'x');
  const { context, page } = await signedIn(browser, person);
  const mail = new MailPage(page);

  await page.goto('/labels');
  await page.getByRole('textbox', { name: 'Name' }).fill('Garden');
  await page.getByRole('radio', { name: 'teal' }).click();
  await page.getByRole('button', { name: 'Create label' }).click();
  await expect(page.getByRole('button', { name: 'Edit Garden' })).toBeVisible();

  await page.getByRole('link', { name: 'Inbox' }).first().click();
  await expect(mail.row('Keep this')).toBeVisible();
  await page.keyboard.press('j');
  await page.keyboard.press('l');
  const dialog = page.getByRole('dialog', { name: 'Labels' });
  await dialog.getByRole('checkbox', { name: 'Garden' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(mail.row('Keep this').locator('.tag:visible', { hasText: 'Garden' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Mailboxes' }).getByRole('link', { name: 'Garden' }).click();
  await expect(mail.row('Keep this')).toBeVisible();

  await page.goto('/labels');
  await page.getByRole('button', { name: 'Edit Garden' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Allotment');
  await page.getByRole('button', { name: 'Save label' }).click();
  await page.getByRole('button', { name: 'Delete Allotment' }).click();
  await page.getByRole('button', { name: 'Delete label' }).click();
  await expect(page.getByText('No labels yet.')).toBeVisible();
  await page.goto('/inbox');
  await expect(mail.row('Keep this')).toBeVisible();
  await context.close();
});

test('a token is shown once, works, and stops working when revoked', async ({ browser }) => {
  const person = await member(browser, 'Token');
  const { context, page } = await signedIn(browser, person);
  await page.goto('/apps');
  await page.getByRole('button', { name: 'New token' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('tutti-jobs');
  await page.getByRole('button', { name: 'Create token' }).click();
  const token = (await page.getByTestId('token').textContent())!.trim();
  await page.getByRole('button', { name: 'I’ve copied it' }).click();
  await expect(page.getByTestId('token')).toHaveCount(0);
  await expect(page.getByText(token)).toHaveCount(0);

  const program = await browser.newContext({ ignoreHTTPSErrors: true, baseURL: test.info().project.use.baseURL });
  const asProgram = () => program.request.get('/api/v1/messages', { headers: { Authorization: `Bearer ${token}` } });
  expect((await asProgram()).status()).toBe(200);
  await page.getByRole('button', { name: 'Revoke' }).click();
  await page.getByRole('button', { name: 'Revoke token' }).click();
  await expect(page.getByText('No apps connected')).toBeVisible();
  expect((await asProgram()).status()).toBe(401);
  await program.close();
  await context.close();
});

test('the owner adds a person, who signs in and changes the password; disabling ends it', async ({ browser }) => {
  const { context, page } = await signedIn(browser, owner());
  const localPart = `newcomer${Date.now() % 100000}`;
  const [first, second] = [newPassword(), newPassword()];
  await page.goto('/people');
  await page.getByRole('button', { name: 'Add a person' }).click();
  const add = page.getByRole('dialog', { name: 'Add a person' });
  await add.getByRole('textbox', { name: 'Name' }).fill('Newcomer');
  await add.getByRole('textbox', { name: 'Address' }).fill(localPart);
  await add.getByLabel('Password', { exact: true }).fill(first);
  await add.getByRole('button', { name: 'Add person' }).click();
  await expect(page.getByText(`${localPart}@home.arpa`).first()).toBeVisible();

  const person = { localPart, name: 'Newcomer', address: `${localPart}@home.arpa`, password: first };
  const theirs = await signedIn(browser, person);
  const elsewhere = await signedIn(browser, person);
  await theirs.page.goto('/settings/profile');
  await theirs.page.getByRole('button', { name: 'Change password' }).click();
  const change = theirs.page.getByRole('dialog', { name: 'Change password' });
  await change.getByLabel('Current password', { exact: true }).fill(first);
  await change.getByLabel('New password', { exact: true }).fill(second);
  await change.getByRole('button', { name: 'Change password' }).click();
  await expect(change).toHaveCount(0);
  // Other devices are signed out; this one is not.
  expect((await elsewhere.context.request.get('/api/v1/me')).status()).toBe(401);
  expect((await theirs.context.request.get('/api/v1/me')).status()).toBe(200);

  // A signature and a theme are kept, and used.
  await theirs.page.getByRole('textbox', { name: 'Signature' }).fill('Sent from the shed');
  await theirs.page.getByRole('button', { name: 'Save changes' }).click();
  await theirs.page.getByRole('link', { name: 'Appearance' }).click();
  await theirs.page.getByRole('radio', { name: 'Dark' }).click();
  await expect(theirs.page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theirs.page.reload();
  await expect(theirs.page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await theirs.page.goto('/inbox');
  await theirs.page.getByRole('button', { name: 'Write' }).first().click();
  await expect(new MailPage(theirs.page).composer().getByRole('textbox', { name: 'Message' })).toContainText('Sent from the shed');

  await page.getByRole('button', { name: 'Manage Newcomer' }).click();
  await page.getByRole('menuitem', { name: /Disable/ }).click();
  await expect(page.locator('.table__row', { hasText: localPart }).getByText('Disabled', { exact: true })).toBeVisible();
  // Their open tab, left alone, signs itself out when the server next looks at its stream.
  await expect(theirs.page.getByRole('heading', { name: 'Welcome back' })).toBeVisible({ timeout: 25_000 });
  await theirs.context.close();
  await elsewhere.context.close();
  await context.close();
});
