// Compares the app with the mocks: seeds a real server with the mocks' example household, then captures
// every screen and state at four widths in both themes, mock on the left and app on the right.
//   node e2e/visual/screens.mjs <output-folder> [name-filter]      (after npm test has built everything)
// It also runs axe on every screen of the app. Not part of npm test.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const out = path.resolve(process.argv[2] ?? 'screen-comparison');
const filter = process.argv[3] && new RegExp(process.argv[3]);
mkdirSync(out, { recursive: true });

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
const [port, smtpPort] = [await freePort(), await freePort()];
const data = mkdtempSync(path.join(tmpdir(), 'tutti-mail-screens-'));
const base = `https://localhost:${port}`;
const server = spawn(
  'dotnet',
  ['server/src/TuttiMail.Server/bin/Release/net10.0/TuttiMail.Server.dll', '--Listen=127.0.0.1', `--Port=${port}`, `--SmtpPort=${smtpPort}`, `--Data=${data}`, '--ComputerName=M5', '--webroot=web/dist/browser'],
  { cwd: root, stdio: 'ignore' },
);
// A run that fails part way still stops its server.
process.on('exit', () => server.kill());
const browser = await chromium.launch({ args: ['--ignore-certificate-errors'] });
const done = async (code) => {
  await browser.close();
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
  rmSync(data, { recursive: true, force: true });
  process.exit(code);
};

const password = `pw-${randomBytes(12).toString('hex')}`;
const newContext = (options = {}) => browser.newContext({ baseURL: base, ignoreHTTPSErrors: true, ...options });
async function client(address) {
  const context = await newContext();
  const answer = address
    ? await context.request.post('/api/v1/session', { data: { address, password } })
    : await context.request.post('/api/v1/setup', { data: { localPart: 'quinntyne', displayName: 'Quinntyne', password } });
  if (!answer.ok()) throw new Error(`sign in: ${answer.status()} ${await answer.text()}`);
  const csrf = (await answer.json()).csrfToken;
  const call = async (method, url, body) => {
    const response = await context.request[method](url, { data: body, headers: { 'X-CSRF-Token': csrf } });
    if (!response.ok()) throw new Error(`${method} ${url}: ${response.status()} ${await response.text()}`);
    return response.headers()['content-type']?.includes('json') ? response.json() : undefined;
  };
  const upload = async (name, mimeType, buffer) =>
    (await (await context.request.post('/api/v1/attachments', { headers: { 'X-CSRF-Token': csrf }, multipart: { file: { name, mimeType, buffer } } })).json()).id;
  return { context, call, upload };
}

for (let i = 0; ; i++) {
  try {
    const probe = await newContext();
    await probe.request.get('/api/v1/health');
    await probe.close();
    break;
  } catch (error) {
    if (i > 100) throw error;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}

const SIZES = { 360: 780, 768: 1024, 1280: 800, 1920: 1080 };
const problems = [];

/** One screen at every width and theme. `prepare` brings a fresh page of the app into the state. */
async function shoot(name, mock, as, prepare, { widths = Object.keys(SIZES).map(Number), axe = true } = {}) {
  if (filter && !filter.test(name)) return;
  for (const width of widths) {
    for (const theme of ['light', 'dark']) {
      const touch = width < 800;
      const options = { viewport: { width, height: SIZES[width] }, reducedMotion: 'reduce', colorScheme: theme, locale: 'en-GB', hasTouch: touch, isMobile: touch, serviceWorkers: 'block' };
      const context = await newContext(options);
      if (as) await context.request.post('/api/v1/session', { data: { address: as, password } });
      const page = await context.newPage();
      page.on('pageerror', (error) => problems.push(`${name} ${width} ${theme}: ${error.message}`));
      let app;
      try {
        await prepare(page, width, context);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (wide > 0) problems.push(`${name} ${width} ${theme}: scrolls sideways by ${wide}px`);
        app = await page.screenshot();
        if (axe) {
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
          for (const v of violations) problems.push(`${name} ${width} ${theme}: axe ${v.id} ${v.nodes[0].target} (${v.nodes.length})`);
        }
      } catch (error) {
        problems.push(`${name} ${width} ${theme}: ${error.message.split('\n')[0]}`);
        app = await page.screenshot().catch(() => null);
      }
      const [screen, state = ''] = mock.split(':');
      const url = new URL('../../docs/mocks/app.html', import.meta.url);
      url.search = new URLSearchParams({ screen, state, theme });
      await page.goto(url.href);
      await page.evaluate(() => document.fonts.ready);
      const drawn = await page.screenshot({ animations: 'disabled' });
      const pair = await context.newPage();
      const scale = width >= 1280 ? 0.5 : 1;
      await pair.setViewportSize({ width: Math.round(width * scale * 2) + 12, height: Math.round(SIZES[width] * scale) });
      const img = (buffer) => `<img width="${width * scale}" src="data:image/png;base64,${buffer?.toString('base64') ?? ''}">`;
      await pair.setContent(`<body style="margin:0;display:flex;gap:12px;background:#f0f">${img(drawn)}${img(app)}</body>`);
      await pair.screenshot({ path: path.join(out, `${name}--${width}-${theme}.png`) });
      await context.close();
    }
  }
}

const open = (path) => async (page) => {
  await page.goto(path);
  await page.locator('.row__link, .empty, .zero, .page, .idle').first().waitFor();
};

// ---------- before anyone exists ----------
await shoot('setup', 'setup', null, async (page) => {
  await page.goto('/');
  await page.getByLabel('Your name').fill('Quinntyne');
  await page.getByLabel('Address').fill('quinntyne');
  await page.getByLabel('Password', { exact: true }).fill('short-one');
  await page.getByRole('button', { name: 'Create my mail server' }).click();
});
await shoot('setup-remote', 'setup:remote', null, async (page) => {
  await page.route('**/api/v1/setup', async (route) => route.fulfill({ json: { ...(await (await route.fetch()).json()), canSetUp: false } }));
  await page.goto('/');
  await page.getByRole('heading', { name: /Finish setup/ }).waitFor();
});

const owner = await client();
const me = 'quinntyne@home.arpa';
const people = { tutti: 'Tutti', avery: 'Avery Chen', sam: 'Sam Okafor', priya: 'Priya Raman', morgan: 'Morgan Lee' };
const accounts = {};
for (const [localPart, displayName] of Object.entries(people)) accounts[localPart] = await owner.call('post', '/api/v1/accounts', { localPart, displayName, password });

await shoot('setup-done', 'setup:done', null, async (page) => {
  // The state right after creating the owner, drawn from the real setup answer.
  let created = false;
  await page.route('**/api/v1/setup', async (route) => {
    if (route.request().method() === 'GET') {
      const real = await (await route.fetch()).json();
      return route.fulfill({ json: created ? real : { ...real, initialized: false, canSetUp: true } });
    }
    created = true;
    const answer = await route.fetch({ url: `${base}/api/v1/session`, method: 'POST', postData: JSON.stringify({ address: me, password }) });
    await route.fulfill({ response: answer, status: 201 });
  });
  await page.goto('/');
  await page.getByLabel('Your name').fill('Quinntyne');
  await page.getByLabel('Address').fill('quinntyne');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create my mail server' }).click();
  await page.getByRole('heading', { name: 'Your mail server is ready' }).waitFor();
});
await shoot('signin', 'signin', null, async (page) => {
  await page.goto('/signin');
  await page.getByLabel('Address').fill(me);
  await page.getByLabel('Password', { exact: true }).fill('example-password');
});
for (const [state, status] of [['error', 401], ['limited', 429]])
  await shoot(`signin-${state}`, `signin:${state}`, null, async (page) => {
    await page.route('**/api/v1/session', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status, json: { status, code: 'x', title: 'x' } }) : route.fallback(),
    );
    await page.goto('/signin');
    await page.getByLabel('Address').fill(me);
    await page.getByLabel('Password', { exact: true }).fill('example-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('alert').first().waitFor();
  });

// ---------- the household's mail, as the mocks draw it ----------
const labels = {};
for (const [name, colour] of [['House', 'green'], ['Receipts', 'yellow'], ['School', 'blue'], ['Garden', 'teal'], ['Tutti runs', 'purple'], ['Travel', 'pink']])
  labels[name] = (await owner.call('post', '/api/v1/labels', { name, colour })).id;

await shoot('inbox-empty', 'inbox:empty', me, open('/inbox'));
await shoot('drafts-empty', 'drafts:empty', me, open('/drafts'));
await shoot('bin-empty', 'bin:empty', me, open('/bin'));
await shoot('apps-empty', 'apps:empty', me, open('/apps'));

const clients = {};
for (const name of Object.keys(people)) clients[name] = await client(`${name}@home.arpa`);
const token = async (from, name, scopes = ['mail.read', 'mail.send', 'mail.modify']) => (await from.call('post', '/api/v1/tokens', { name, scopes })).token;
const tuttiJobs = await token(clients.tutti, 'tutti-jobs');
const alerts = await token(clients.tutti, 'workflow alerts', ['mail.send']);
const asProgram = async (bearer, body) => {
  const context = await newContext();
  const answer = await context.request.post('/api/v1/send', { data: body, headers: { Authorization: `Bearer ${bearer}` } });
  if (!answer.ok()) throw new Error(await answer.text());
  const sent = await answer.json();
  await context.close();
  return sent;
};

const today = new Date();
const at = (daysAgo, time) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, h, m).getTime();
};
const stamps = [];
const mine = async (submission) => (await owner.call('get', `/api/v1/messages/${submission}`)).conversationId;

/** A conversation of `count` messages ending with the one the list shows. */
async function mail(from, subject, text, when, { count = 1, app, label = [], unread, star, attach } = {}) {
  let previous;
  let conversation;
  for (let i = count - 1; i >= 0; i--) {
    const sender = i % 2 ? owner : clients[from];
    const body = { to: [i % 2 ? `${from}@home.arpa` : me], subject: previous ? `Re: ${subject}` : subject, text: i ? 'Can you check the filter when you are down there? The hallway has felt dusty.' : text };
    if (!i && attach) body.attachmentIds = attach;
    if (previous) body.replyToMessageId = previous;
    const before = new Set((await owner.call('get', '/api/v1/messages?limit=200')).items.map((m) => m.id));
    if (app && !i) await asProgram(app, body);
    else await sender.call('post', '/api/v1/send', body);
    const copy = (await owner.call('get', '/api/v1/messages?limit=200')).items.find((m) => !before.has(m.id));
    conversation = copy.conversationId;
    // The next message replies to this one, from the other side's copy of it.
    previous = i ? (await (i % 2 ? clients[from] : owner).call('get', '/api/v1/messages?limit=1')).items[0].id : undefined;
    stamps.push([copy.id, when - i * 3_600_000 * 10]);
  }
  if (label.length) for (const name of label) await owner.call('post', '/api/v1/actions', { action: 'addLabel', conversationIds: [conversation], labelId: labels[name] });
  if (!unread) await owner.call('post', '/api/v1/actions', { action: 'markRead', conversationIds: [conversation] });
  if (star) await owner.call('post', '/api/v1/actions', { action: 'star', conversationIds: [conversation] });
  return conversation;
}

const files = [
  await clients.sam.upload('thermostat-weekends.pdf', 'application/pdf', Buffer.alloc(219_000, 'x')),
  await clients.sam.upload('furnace-filter.jpg', 'image/jpeg', Buffer.alloc(1_890_000, 'x')),
  await clients.sam.upload('energy-use-2026.csv', 'text/csv', Buffer.alloc(32_800, 'x')),
];
const conversations = {};
conversations.compost = await mail('avery', 'Compost bin instructions', 'Greens and browns, roughly half each. Turn it on Sundays.', at(15, '10:00'), { label: ['Garden'] });
conversations.photos = await mail('morgan', 'Photos from the solstice dinner', 'A few of the good ones. The long table one is my favourite.', at(11, '10:00'), { attach: [await clients.morgan.upload('table.jpg', 'image/jpeg', Buffer.alloc(20000, 'x'))] });
conversations.books = await mail('priya', 'Library books due on the 30th', 'Three of them, on the shelf by the door.', at(9, '10:00'), { label: ['School'] });
conversations.summary = await mail('tutti', 'Weekly summary: 14 jobs, 13 succeeded', 'One test job failed on a missing tool and passed on retry. Details inside.', at(5, '09:00'), { app: tuttiJobs, label: ['Tutti runs'] });
conversations.bike = await mail('sam', 'Bike tune-up slots', 'I booked two. Yours is the 10:15 one, bring the lock key.', at(4, '09:00'));
conversations.receipt = await mail('avery', 'Receipt for the dishwasher repair', 'Keeping this here for the warranty. The part is covered for twelve months.', at(3, '09:00'), { label: ['Receipts'], attach: [await clients.avery.upload('receipt.pdf', 'application/pdf', Buffer.alloc(9000, 'x'))] });
conversations.cabin = await mail('morgan', 'Lake cabin dates', 'The second week of August works for us. I will hold it until Friday.', at(1, '11:00'), { count: 6, label: ['Travel'], star: true });
conversations.review = await mail('tutti', 'Review needed: the recipe site job paused', 'The workflow is waiting for you before it replaces the old pages. Open Tutti to approve.', at(1, '14:00'), { app: alerts, label: ['Tutti runs'] });
conversations.parents = await mail('priya', 'Parent evening moved to Thursday', 'Same room, 6:30 instead of 7. They asked that we bring the signed form.', at(1, '18:00'), { label: ['School'] });
conversations.filter = await mail('sam', 'Furnace filter and the thermostat schedule', 'Morning. I swapped the filter. The old one was due, to put it kindly.\n\nI also changed the thermostat so weekends start an hour later. The new schedule is attached, with a photo of the filter size for next time.\n\n- Weekdays: 20° from 06:00\n- Weekends: 20° from 07:00\n- Nights: 17°\n\nShout if the mornings are too cold.\n\nSam', at(0, '06:05'), { count: 2, label: ['House'], unread: true, attach: files });
conversations.soil = await mail('avery', 'Saturday: who is picking up the soil?', 'The nursery closes at four. I can take the small car if someone else has the trailer.', at(0, '06:48'), { count: 4, label: ['Garden'], unread: true, star: true });
conversations.backup = await mail('tutti', 'Nightly backup finished: 3 folders, no errors', 'Photos, documents and the mail store were copied to the basement drive in 6 minutes.', at(0, '07:12'), { app: tuttiJobs, label: ['Tutti runs'], unread: true });

await owner.call('post', '/api/v1/drafts', { to: ['priya@home.arpa'], subject: 'Holiday plan for the plants', text: 'Water the ferns twice a week, the cactus not at all, and' });
await owner.call('post', '/api/v1/drafts', { text: 'Groceries for Sunday: eggs, rice, limes' });
const junk = await mail('morgan', 'You have been selected for a firmware prize', 'Moved here because you marked a similar message as spam.', at(5, '09:00'));
await owner.call('post', '/api/v1/actions', { action: 'spam', conversationIds: [junk] });
const binned = await mail('sam', 'Old Wi-Fi card for the printer', 'Replaced, nothing to keep.', at(18, '09:00'));
await owner.call('post', '/api/v1/actions', { action: 'bin', conversationIds: [binned] });
await owner.call('patch', `/api/v1/accounts/${accounts.morgan.id}`, { disabled: true });
await token(owner, 'kitchen tablet script', ['mail.read']);
await token(owner, 'tutti-jobs');

// The server stamps mail with the time it arrived; set the mocks' times so the pictures can be compared.
const db = new DatabaseSync(path.join(data, 'mail.db'));
db.exec('PRAGMA busy_timeout = 5000');
for (const [id, time] of stamps) {
  db.prepare('UPDATE messages SET date = ? WHERE id = (SELECT message FROM entries WHERE id = ?)').run(time, id);
  db.prepare('UPDATE entries SET received = ? WHERE message = (SELECT message FROM entries WHERE id = ?)').run(time, id);
}
db.close();

const wide = (width) => width >= 1200;
const openSam = async (page, width) => {
  await open('/inbox')(page);
  if (wide(width)) await page.locator('.row__link', { hasText: 'Furnace filter' }).click();
  if (wide(width)) await page.getByRole('heading', { name: /Furnace filter/ }).waitFor();
};
await shoot('inbox', 'inbox', me, openSam);
await shoot('inbox-compact', 'inbox:compact', me, async (page, width) => {
  await owner.call('patch', '/api/v1/account', { settings: { density: 'compact' } });
  await openSam(page, width);
});
await owner.call('patch', '/api/v1/account', { settings: { density: 'comfortable' } });
const reading = async (page) => {
  await page.goto(`/inbox/c/${conversations.filter}`);
  await page.getByRole('heading', { name: /Furnace filter/ }).waitFor();
};
await shoot('conversation', 'conversation', me, reading);
await shoot('attachments', 'attachments', me, async (page) => {
  await reading(page);
  await page.locator('.files').first().scrollIntoViewIfNeeded();
});
for (const [name, url, mock] of [['starred', '/starred', 'starred'], ['sent', '/sent', 'sent'], ['drafts', '/drafts', 'drafts'], ['archive', '/all', 'archive'], ['spam', '/spam', 'spam'], ['bin', '/bin', 'bin'], ['label', `/label/${labels.Garden}`, 'label']])
  await shoot(name, mock, me, open(url));
await shoot('bulk', 'bulk', me, async (page) => {
  await open('/inbox')(page);
  for (const i of [0, 2, 3]) await page.locator('.row__pick').nth(i).click();
});

const composing = async (page) => {
  await open('/inbox')(page);
  await page.keyboard.press('c');
  const composer = page.getByRole('dialog');
  await composer.getByRole('combobox', { name: 'To' }).fill('sam@home.arpa');
  await composer.getByRole('combobox', { name: 'To' }).press('Enter');
  await composer.getByLabel('Subject').fill('Thermostat: weekends are perfect');
  await composer.getByRole('textbox', { name: 'Message' }).fill('Thank you for doing the filter.\n\nThe later start is great. Could we try 19° at night for a week?\n\nQuinntyne');
  return composer;
};
const clearDrafts = async () => {
  for (const draft of (await owner.call('get', '/api/v1/drafts')).items)
    if (draft.content.subject?.startsWith('Thermostat')) await owner.call('delete', `/api/v1/drafts/${draft.id}`);
};
await shoot('compose', 'compose', me, async (page) => {
  await composing(page);
  await page.getByText('Draft saved').waitFor();
});
await clearDrafts();
await shoot('compose-full', 'compose:full', me, async (page, width) => {
  await composing(page);
  if (width >= 768) await page.getByRole('button', { name: 'Full screen' }).click();
  await page.getByText('Draft saved').waitFor();
});
await clearDrafts();
await shoot('compose-attach', 'compose:attach', me, async (page) => {
  await composing(page);
  await page.getByTestId('attach').setInputFiles([
    { name: 'thermostat-weekends.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(219_000) },
    { name: 'furnace-filter.jpg', mimeType: 'image/jpeg', buffer: Buffer.alloc(1_890_000) },
    { name: 'energy-use-2026.csv', mimeType: 'text/csv', buffer: Buffer.alloc(32_800) },
  ]);
  await page.getByText('Draft saved').waitFor();
});
await clearDrafts();
await shoot('compose-drop', 'compose:drop', me, async (page) => {
  await composing(page);
  await page.locator('dialog.composer').evaluate((element) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['x'], 'a.txt'));
    element.dispatchEvent(new DragEvent('dragenter', { dataTransfer: transfer, bubbles: true }));
  });
});
await clearDrafts();
await shoot('compose-refused', 'compose:refused', me, async (page) => {
  const composer = await composing(page);
  await composer.getByRole('combobox', { name: 'To' }).fill('friend@example.com');
  await composer.getByRole('combobox', { name: 'To' }).press('Enter');
  await composer.getByRole('button', { name: 'Send' }).click();
  await composer.getByRole('alert').waitFor();
});
await clearDrafts();

await shoot('inbox-suggest', 'inbox:suggest', me, async (page) => {
  await open('/inbox')(page);
  await page.getByRole('combobox', { name: 'Search mail' }).fill('sa');
  await page.getByRole('option').first().waitFor();
});
await shoot('search', 'search', me, open('/search?q=from%3Asam'));
await shoot('search-empty', 'search:empty', me, open('/search?q=boiler%20warranty'));
await shoot('palette', 'palette', me, async (page) => {
  await reading(page);
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox', { name: 'Type a command or search' }).fill('arch');
});
await shoot('shortcuts', 'shortcuts', me, async (page) => {
  await open('/inbox')(page);
  await page.keyboard.press('?');
  await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor();
});

await shoot('inbox-loading', 'inbox:loading', me, async (page) => {
  await page.route('**/api/v1/conversations?*', () => {});
  await page.goto('/inbox');
  await page.locator('.row--skeleton').first().waitFor();
});
await shoot('inbox-error', 'inbox:error', me, async (page) => {
  await page.route('**/api/v1/conversations?*', (route) => route.fulfill({ status: 500, json: { status: 500, code: 'internal', title: 'x' } }));
  await page.goto('/inbox');
  await page.getByRole('heading', { name: 'Mail didn’t load' }).waitFor();
});
await shoot('inbox-offline', 'inbox:offline', me, async (page, width, context) => {
  await openSam(page, width);
  await context.setOffline(true);
  await page.locator('.banner--warning').waitFor();
});
await shoot('inbox-zero', 'inbox:zero', 'priya@home.arpa', async (page) => {
  // Priya has mail, and has just archived it all.
  await clients.priya.call('post', '/api/v1/send', { to: ['priya@home.arpa'], subject: 'Note to self', text: 'x' });
  await open('/inbox')(page);
  while (await page.locator('.row__link').count()) {
    await page.keyboard.press('j');
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
  }
  await page.getByRole('heading', { name: 'All quiet at home' }).waitFor();
  await page.getByRole('button', { name: 'Dismiss' }).click();
});
await shoot('inbox-undo', 'inbox:undo', me, async (page, width) => {
  await owner.call('post', '/api/v1/actions', { action: 'moveToInbox', conversationIds: Object.values(conversations) });
  await openSam(page, width);
  await page.locator('.row__link').first().focus();
  await page.keyboard.press('j');
  await page.keyboard.press('e');
  await page.locator('.toast').waitFor();
  await page.waitForTimeout(600);
});
await owner.call('post', '/api/v1/actions', { action: 'moveToInbox', conversationIds: Object.values(conversations) });
await shoot('inbox-sending', 'inbox:sending', me, async (page) => {
  const composer = await composing(page);
  await composer.getByRole('button', { name: 'Send' }).click();
  await page.locator('.toast').waitFor();
});
await new Promise((resolve) => setTimeout(resolve, 11_000));
await shoot('inbox-drawer', 'inbox:drawer', me, async (page) => {
  await open('/inbox')(page);
  await page.getByRole('button', { name: 'Open mailboxes' }).click();
}, { widths: [360] });

for (const [name, url, mock] of [
  ['settings', '/settings/profile', 'settings'],
  ['settings-appearance', '/settings/appearance', 'settings:appearance'],
  ['settings-mail', '/settings/mail', 'settings:mail'],
  ['settings-notifications', '/settings/notifications', 'settings:notifications'],
  ['labels', '/labels', 'labels'],
  ['people', '/people', 'people'],
  ['apps', '/apps', 'apps'],
  ['connect', '/connect', 'connect'],
])
  await shoot(name, mock, me, open(url));
await shoot('apps-new', 'apps:new', me, async (page) => {
  await open('/apps')(page);
  await page.getByRole('button', { name: 'New token' }).click();
  await page.getByLabel('Name').fill('tutti-jobs');
});
await shoot('apps-created', 'apps:created', me, async (page) => {
  await open('/apps')(page);
  await page.getByRole('button', { name: 'New token' }).click();
  await page.getByLabel('Name').fill('screen capture');
  await page.getByRole('button', { name: 'Create token' }).click();
  await page.getByRole('dialog', { name: 'Copy your token now' }).waitFor();
  // Never a real token in a picture.
  await page.getByTestId('token').evaluate((e) => (e.textContent = 'tmail_••••••••••••-example-only'));
});
await shoot('apps-revoke', 'apps:revoke', me, async (page) => {
  await open('/apps')(page);
  await page.getByRole('button', { name: 'Revoke' }).last().click();
});

console.log(problems.join('\n') || 'No problems found.');
await done(problems.length ? 1 : 0);
