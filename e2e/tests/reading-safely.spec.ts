// Hostile mail: nothing in it can run, send, fetch or restyle anything in the app (TM-032, TM-033).
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, member, signedIn } from '../support/mail';
import { smtpSend } from '../support/smtp';

const HOSTILE = `
<style>body, .app, * { display: none !important; background: red }</style>
<link rel="stylesheet" href="https://tracker.invalid/a.css">
<script>window.top.document.title = 'taken'; fetch('https://tracker.invalid/s')</script>
<p id="words">Ordinary words survive.</p>
<img src="https://tracker.invalid/pixel.png" alt="pixel" onerror="window.parent.postMessage('ran', '*')">
<img src="/api/v1/session" alt="own">
<form action="/api/v1/session" method="post"><input name="password" type="password"><button>Sign in again</button></form>
<a href="javascript:window.top.location='https://tracker.invalid'">click me</a>
<div style="position:fixed; inset:0; z-index:99999; background:url(https://tracker.invalid/b.png)">overlay</div>
<iframe src="https://tracker.invalid/frame"></iframe>
<meta http-equiv="refresh" content="0; url=https://tracker.invalid/m">
<svg onload="window.top.name='svg'"></svg>`;

test('script, forms, remote images and styles in mail stay out of the app', async ({ browser }) => {
  const reader = await member(browser, 'Reader');
  const program = await member(browser, 'Program');
  const api = await Client.signIn(browser, program);
  const { token } = await api.call('post', '/api/v1/tokens', { name: 'hostile', scopes: ['mail.send'] });
  await smtpSend(program.address, token, reader.address, 'You have won', HOSTILE);

  const { context, page } = await signedIn(browser, reader);
  const requests: string[] = [];
  const failures: string[] = [];
  context.on('request', (request) => requests.push(request.url()));
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('dialog', (dialog) => failures.push(`dialog: ${dialog.message()}`));
  const mail = new MailPage(page);
  await mail.open();
  await mail.openRow('You have won');

  const frame = page.locator('iframe.message__frame');
  await expect(frame).toBeVisible();
  // No scripts, no forms, no same origin: the frame can reach neither the app nor its cookies.
  const sandbox = (await frame.getAttribute('sandbox'))!;
  for (const token of ['allow-scripts', 'allow-forms', 'allow-same-origin', 'allow-top-navigation']) expect(sandbox).not.toContain(token);
  const inside = page.frameLocator('iframe.message__frame');
  await expect(inside.getByText('Ordinary words survive.')).toBeVisible();
  await expect(inside.locator('script, form, input, button, iframe, link, meta[http-equiv="refresh"], svg, [onerror]')).toHaveCount(0);
  await expect(inside.locator('a[href^="javascript:"]')).toHaveCount(0);
  await expect(page.getByText('are not loaded')).toBeVisible();
  await page.waitForTimeout(500);

  expect(requests.filter((url) => url.includes('tracker.invalid'))).toEqual([]);
  expect(failures).toEqual([]);
  await expect(page).not.toHaveTitle('taken');
  // The app is still there, in its own colours, and the message's overlay covers only the message.
  await expect(page.getByRole('button', { name: 'Archive' }).first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('rgb(255, 0, 0)');
  await page.getByRole('button', { name: 'Archive' }).first().click();
  await expect(mail.row('You have won')).toHaveCount(0);

  // Opened directly, the message is still sandboxed by its own policy.
  const id = (await (await context.request.get('/api/v1/messages?limit=1')).json()).items[0].id;
  const direct = await context.request.get(`/api/v1/messages/${id}/frame`);
  expect(direct.headers()['content-security-policy']).toMatch(/default-src 'none'.*sandbox/);
  await context.close();
});
