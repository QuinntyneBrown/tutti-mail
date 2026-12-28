// Takes the pictures in the root README from the real app: seeds a new server with an example household,
// then captures six views into docs/images.
//   node e2e/visual/readme.mjs      (after npm test has built everything)
// Not part of npm test.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = fileURLToPath(new URL('../..', import.meta.url));
const out = path.join(root, 'docs/images');

const freePort = () =>
  new Promise((resolve) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
const [port, smtpPort] = [await freePort(), await freePort()];
const data = mkdtempSync(path.join(tmpdir(), 'tutti-mail-readme-'));
const base = `https://localhost:${port}`;
const server = spawn(
  'dotnet',
  ['server/src/TuttiMail.Server/bin/Release/net10.0/TuttiMail.Server.dll', '--Listen=127.0.0.1', `--Port=${port}`, `--SmtpPort=${smtpPort}`, `--Data=${data}`, '--ComputerName=M5', '--webroot=web/dist/browser'],
  { cwd: root, stdio: 'ignore' },
);
// A run that fails part way still stops its server.
process.on('exit', () => server.kill());
// The browser reaches the server by the example computer name, which the sidebar shows; nothing is looked up.
const appBase = `https://m5.local:${port}`;
const browser = await chromium.launch({ args: ['--ignore-certificate-errors', '--host-resolver-rules=MAP m5.local 127.0.0.1'] });

const password = `pw-${randomBytes(12).toString('hex')}`;
const newContext = (options = {}) => browser.newContext({ baseURL: base, ignoreHTTPSErrors: true, ...options });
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
  const upload = async (name, mimeType, size) =>
    (await (await context.request.post('/api/v1/attachments', { headers: { 'X-CSRF-Token': csrf }, multipart: { file: { name, mimeType, buffer: Buffer.alloc(size, 'x') } } })).json()).id;
  return { call, upload };
}

// ---------- the household and its mail ----------
const owner = await client();
const me = 'quinntyne@home.arpa';
const people = { tutti: 'Tutti', avery: 'Avery Chen', sam: 'Sam Okafor', priya: 'Priya Raman', morgan: 'Morgan Lee', ines: 'Inês Duarte' };
const clients = {};
for (const [localPart, displayName] of Object.entries(people)) {
  await owner.call('post', '/api/v1/accounts', { localPart, displayName, password });
  clients[localPart] = await client(`${localPart}@home.arpa`);
}
const labels = {};
for (const [name, colour] of [['House', 'green'], ['Receipts', 'yellow'], ['School', 'blue'], ['Garden', 'teal'], ['Tutti runs', 'purple'], ['Travel', 'pink']])
  labels[name] = (await owner.call('post', '/api/v1/labels', { name, colour })).id;

const jobs = (await clients.tutti.call('post', '/api/v1/tokens', { name: 'tutti-jobs', scopes: ['mail.send'] })).token;
const asProgram = async (body) => {
  const context = await newContext();
  const answer = await context.request.post('/api/v1/send', { data: body, headers: { Authorization: `Bearer ${jobs}` } });
  if (!answer.ok()) throw new Error(await answer.text());
  await context.close();
};

const today = new Date();
const at = (daysAgo, time) => {
  const [h, m] = time.split(':').map(Number);
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() - daysAgo, h, m).getTime();
};
const stamps = [];
const hour = 3_600_000;

/** A conversation of `count` messages ending with the one the list shows. */
async function mail(from, subject, text, when, { count = 1, program, label, unread, star, attach } = {}) {
  let previous;
  let conversation;
  for (let i = count - 1; i >= 0; i--) {
    const sender = i % 2 ? owner : clients[from];
    const body = { to: [i % 2 ? `${from}@home.arpa` : me], subject: previous ? `Re: ${subject}` : subject, text: i ? 'Can you check the filter when you are down there? The hallway has felt dusty.' : text };
    if (!i && attach) body.attachmentIds = attach;
    if (previous) body.replyToMessageId = previous;
    const before = new Set((await owner.call('get', '/api/v1/messages?limit=200')).items.map((m) => m.id));
    if (program && !i) await asProgram(body);
    else await sender.call('post', '/api/v1/send', body);
    const copy = (await owner.call('get', '/api/v1/messages?limit=200')).items.find((m) => !before.has(m.id));
    conversation = copy.conversationId;
    // The next message replies to this one, from the other side's copy of it.
    previous = i ? (await (i % 2 ? clients[from] : owner).call('get', '/api/v1/messages?limit=1')).items[0].id : undefined;
    stamps.push([copy.id, when - i * 3 * hour]);
  }
  const act = (action, extra) => owner.call('post', '/api/v1/actions', { action, conversationIds: [conversation], ...extra });
  if (label) await act('addLabel', { labelId: labels[label] });
  if (!unread) await act('markRead');
  if (star) await act('star');
  return conversation;
}

// Older mail first, so that it arrives in the order it is dated.
await mail('ines', 'Boiler service certificate', 'The engineer left this on the counter. Next service is due in eleven months. I put a copy in the house folder too.', new Date(2025, 10, 12, 10, 0).getTime(), {
  label: 'House',
  attach: [await clients.ines.upload('boiler-certificate.pdf', 'application/pdf', 84_000)],
});
const older = [
  ['morgan', 'Ferry tickets for the spring', 'Booked, and forwarded to the glovebox folder.', 'Travel'],
  ['avery', 'Seed order', 'Beans, chard and two kinds of tomato.', 'Garden'],
  ['sam', 'Spare key', 'It is back on the hook by the door.'],
  ['priya', 'Swimming timetable', 'Lessons move to Wednesdays from next term.', 'School'],
  ['ines', 'Borrowing the ladder', 'Saturday morning, if that suits you.'],
  ['avery', 'Receipt for the kettle', 'Keeping this here for the warranty.', 'Receipts'],
  ['morgan', 'Photos from the dinner', 'A few of the good ones.'],
  ['sam', 'Router restarted', 'It has been steady since.', 'House'],
  ['priya', 'Library books', 'Three of them, on the shelf by the door.', 'School'],
  ['avery', 'Compost bin instructions', 'Greens and browns, roughly half each.', 'Garden'],
  ['ines', 'Recycling week', 'Glass goes out on Tuesday this time.'],
  ['sam', 'Bike tune-up slots', 'I booked two. Yours is the 10:15 one.'],
  ['morgan', 'Lake cabin dates', 'The second week of August works for us.', 'Travel'],
  ['priya', 'Piano practice chart', 'Printed and on the fridge.'],
  ['avery', 'Dishwasher repair', 'The part is covered for twelve months.', 'Receipts'],
  ['sam', 'Smoke alarm batteries', 'All three changed.', 'House'],
  ['morgan', 'Window measurements', 'Kitchen and hall, both written down.', 'House'],
];
for (const [i, [from, subject, text, label]] of older.entries())
  await mail(from, subject, text, at(18 - i, '10:00'), { label, unread: i === older.length - 1 });
await mail('priya', 'Parent evening moved to Thursday', 'Same room, 6:30 instead of 7. They asked that we bring the signed form.', at(1, '18:00'), { label: 'School' });
await mail('ines', 'Parcel left with me', 'A long flat box for you. It is in my porch whenever you like.', at(1, '19:45'), { unread: true });
await mail('morgan', 'Tyres, and whether we need them before the trip', 'The front two are close to the line. The back two will do.', at(1, '21:10'), { label: 'Travel' });
const filter = await mail('sam', 'Furnace filter and the thermostat schedule', 'Morning. I swapped the filter. The old one was due, to put it kindly.\n\nI also changed the thermostat so weekends start an hour later. The new schedule is attached, with a photo of the filter size for next time.\n\n- Weekdays: 20° from 06:00\n- Weekends: 20° from 07:00\n- Nights: 17°\n\nShout if the mornings are too cold.\n\nSam', at(0, '06:05'), {
  count: 2,
  label: 'House',
  attach: [
    await clients.sam.upload('thermostat-weekends.pdf', 'application/pdf', 219_000),
    await clients.sam.upload('furnace-filter.jpg', 'image/jpeg', 1_890_000),
    await clients.sam.upload('energy-use-2026.csv', 'text/csv', 32_800),
  ],
});
await mail('avery', 'Saturday: who is picking up the soil?', 'The nursery closes at four. I can take the small car if someone else has the trailer.', at(0, '06:48'), { count: 4, label: 'Garden', unread: true, star: true });
await mail('tutti', 'Nightly backup finished: 3 folders, no errors', 'Photos, documents and the mail store were copied to the basement drive in 6 minutes.', at(0, '07:12'), { program: true, label: 'Tutti runs', unread: true });
await mail('priya', 'Lunch money and the field trip form 🚌', 'Form is on the fridge. It needs a signature by Friday.', at(0, '07:30'), { label: 'School', unread: true });
await mail('ines', '', 'On my way, five minutes!', at(0, '07:41'), { unread: true });
await owner.call('post', '/api/v1/drafts', { to: ['priya@home.arpa'], subject: 'Holiday plan for the plants', text: 'Water the ferns twice a week, the cactus not at all, and' });

// The server stamps mail with the time it arrived; date it as a morning's mail would be.
const db = new DatabaseSync(path.join(data, 'mail.db'));
db.exec('PRAGMA busy_timeout = 5000');
for (const [id, time] of stamps) {
  db.prepare('UPDATE messages SET date = ? WHERE id = (SELECT message FROM entries WHERE id = ?)').run(time, id);
  db.prepare('UPDATE entries SET received = ? WHERE message = (SELECT message FROM entries WHERE id = ?)').run(time, id);
}
db.close();

// ---------- the pictures ----------
const DESKTOP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5 };
const PHONE = { viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };

async function shoot(name, device, colorScheme, prepare, address = me) {
  const context = await newContext({ ...device, baseURL: appBase, colorScheme, reducedMotion: 'reduce', locale: 'en-GB', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.clock.setFixedTime(at(0, '09:00'));
  // Sign in from a page of the app, so that the cookie belongs to the name the browser uses.
  await page.goto(`${appBase}/api/v1/health`);
  const status = await page.evaluate(async (body) => (await fetch('/api/v1/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status, JSON.stringify({ address, password }));
  if (status !== 200) throw new Error(`sign in: ${status}`);
  await prepare(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, `${name}.png`), animations: 'disabled' });
  await context.close();
}
const inbox = async (page) => {
  await page.goto('/inbox');
  await page.locator('.row__link').first().waitFor();
};
const openFilter = async (page) => {
  await inbox(page);
  await page.locator('.row__link', { hasText: 'Furnace filter' }).click();
  await page.getByRole('heading', { name: /Furnace filter/ }).waitFor();
  await page.mouse.move(0, 0);
};

await shoot('inbox-light', DESKTOP, 'light', openFilter);
await shoot('phone-inbox-light', PHONE, 'light', inbox);
await shoot('phone-conversation-dark', PHONE, 'dark', async (page) => {
  await page.goto(`/inbox/c/${filter}`);
  await page.getByRole('heading', { name: /Furnace filter/ }).waitFor();
});
await shoot('search-dark', DESKTOP, 'dark', async (page) => {
  await page.goto('/search?q=boiler');
  await page.locator('.row__link', { hasText: 'Boiler service' }).click();
  await page.getByRole('heading', { name: /Boiler service/ }).waitFor();
});
// The reply leaves a draft behind, so it comes after the pictures that count drafts.
await shoot('reply-light', DESKTOP, 'light', async (page) => {
  await openFilter(page);
  await page.keyboard.press('r');
  const composer = page.getByRole('dialog');
  await composer.getByRole('textbox', { name: 'Message' }).fill('Thank you for doing the filter.\n\nThe later start is great. I drew up the night temperatures: could we try 19° for a week?\n\nQuinntyne');
  await composer.getByTestId('attach').setInputFiles({ name: 'night-temperatures.csv', mimeType: 'text/csv', buffer: Buffer.alloc(12_300, 'x') });
  await composer.getByText('night-temperatures.csv').waitFor();
  await composer.getByText('Draft saved').waitFor();
});
// Priya has mail, and has just archived it all.
await shoot('all-quiet-light', DESKTOP, 'light', async (page) => {
  await clients.priya.call('post', '/api/v1/send', { to: ['priya@home.arpa'], subject: 'Note to self', text: 'x' });
  await inbox(page);
  while (await page.locator('.row__link').count()) {
    await page.keyboard.press('j');
    await page.keyboard.press('e');
    await page.waitForTimeout(300);
  }
  await page.getByRole('heading', { name: 'All quiet at home' }).waitFor();
  // Past the toast that offers to undo.
  await page.reload();
  await page.getByRole('heading', { name: /All quiet at home|No mail yet/ }).waitFor();
}, 'priya@home.arpa');

await browser.close();
server.kill();
await new Promise((resolve) => server.once('exit', resolve));
rmSync(data, { recursive: true, force: true });
