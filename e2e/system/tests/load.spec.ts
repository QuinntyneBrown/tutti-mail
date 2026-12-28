// Fifty thousand messages, each delivered by the released server as any mail is, then timed as a person and
// a program would feel it (TM-029, TM-046). Run with: npm run test:system -- load
import { expect, test } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { MailPage } from '../../pages/mail.page';
import { Api, password } from '../support/api';
import { run, stdioTools } from '../support/programs';
import { local } from '../support/sandbox';
import { Server, serverProgram, work } from '../support/server';

const COUNT = Number(process.env['LOAD_COUNT'] ?? 50_000);
const WORDS = ['boiler', 'garden', 'invoice', 'school', 'holiday', 'printer', 'backup', 'recipe', 'insurance', 'meeting'];

const size = (folder: string): number =>
  readdirSync(folder, { withFileTypes: true }).reduce((sum, e) => sum + (e.isDirectory() ? size(path.join(folder, e.name)) : statSync(path.join(folder, e.name)).size), 0);

// Stopped however the test ends.
const started: Server[] = [];
test.afterAll(async () => {
  for (const server of started) await server.stop();
});

test('a mailbox of 50,000 messages', async ({ browser }) => {
  const rows: [string, string][] = [];
  const note = (name: string, value: string) => {
    rows.push([name, value]);
    console.log(`${name}: ${value}`);
  };
  const server = await Server.create(path.join(work, 'data'));
  started.push(server);
  await server.start();
  const owner = { address: 'quinntyne@home.arpa', password: password() };
  const context = await browser.newContext({ baseURL: server.url, ignoreHTTPSErrors: true });
  const setup = await context.request.post('/api/v1/setup', { data: { localPart: 'quinntyne', displayName: 'Quinntyne', password: owner.password } });
  expect(setup.status()).toBe(201);
  let api = await Api.signIn(server, owner.address, owner.password);
  const robin = { address: 'robin@home.arpa', password: password() };
  await api.post('/api/v1/accounts', { localPart: 'robin', displayName: 'Robin', password: robin.password });
  const robinApi = await Api.signIn(server, robin.address, robin.password);
  const token = await robinApi.token('Load');
  const sender = Api.token(server, token);

  // Deliver them: one in ten is a reply, one in fifty carries a file.
  let next = 0;
  let replyTo = '';
  const began = Date.now();
  const one = async () => {
    for (let i = next++; i < COUNT; i = next++) {
      const word = WORDS[i % WORDS.length];
      const body: Record<string, unknown> = { to: [owner.address], subject: `${word} report ${i}`, text: `The ${word} note number ${i}. ${'Ordinary words of a household message. '.repeat(8)}` };
      if (i % 50 === 0) body['attachmentIds'] = [await sender.upload(`file-${i}.bin`, randomBytes(20_000))];
      if (i % 10 === 9 && replyTo) body['replyToMessageId'] = replyTo;
      const sent = await sender.post('/api/v1/send', body);
      if (i % 10 === 8) replyTo = sent.messageId;
      if (i && i % 10_000 === 0) console.log(`  ${i} accepted, ${Math.round(i / ((Date.now() - began) / 1000))} a second`);
    }
  };
  await Promise.all(Array.from({ length: 8 }, one));
  await expect.poll(async () => (await api.get('/api/v1/messages?limit=1&label=inbox')).total, { timeout: 120_000 }).toBe(COUNT);
  const seconds = (Date.now() - began) / 1000;
  note('delivered', `${COUNT} messages in ${Math.round(seconds)} s (${Math.round(COUNT / seconds)} a second)`);
  note('data folder', `${Math.round(size(server.data) / 1024 / 1024)} MB`);

  /** The median and the worst of five tries. */
  const time = async (name: string, what: () => Promise<unknown>, budget?: number) => {
    const taken: number[] = [];
    for (let i = 0; i < 5; i++) {
      const from = performance.now();
      await what();
      taken.push(performance.now() - from);
    }
    taken.sort((a, b) => a - b);
    note(name, `${Math.round(taken[2])} ms (worst ${Math.round(taken[4])})`);
    if (budget) expect.soft(taken[2], name).toBeLessThan(budget);
  };
  const get = (url: string) => () => api.get(url);
  const search = (q: string) => get(`/api/v1/messages?limit=100&q=${encodeURIComponent(q)}`);

  await server.stop();
  note('start with this mail', `${await server.start()} ms`);
  api = await Api.signIn(server, owner.address, owner.password);
  await time('inbox, first page', get('/api/v1/messages?limit=100&label=inbox'), 500);
  await time('conversations, first page', get('/api/v1/conversations?limit=100&label=inbox'), 500);
  let cursor = '';
  for (let i = 0; i < 100; i++) {
    const page = await api.get(`/api/v1/conversations?limit=200&label=inbox${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }
  await time('conversations, 20,000 down', get(`/api/v1/conversations?limit=100&label=inbox&cursor=${encodeURIComponent(cursor)}`), 500);
  await time('labels with counts', get('/api/v1/labels'), 500);
  // TM-029: 500 ms.
  for (const q of ['boiler', 'report', 'report 49999', '"household message"', 'from:robin subject:garden', 'has:attachment', 'is:unread invoice', 'after:2000-01-01 school', 'nothing-like-this', '%'])
    await time(`search ${q}`, search(q), 500);
  await time('search conversations, common word', get('/api/v1/conversations?limit=100&q=household'), 1000);
  await time('suggestions while typing', get('/api/v1/search/suggestions?q=rep'), 500);

  const tools = await stdioTools(server, await api.token('Load reader', ['mail.read']));
  await time('MCP search_mail', () => tools.call('search_mail', { query: 'boiler', limit: 50 }), 1000);
  await time('MCP list_mail', () => tools.call('list_mail', { limit: 50 }), 1000);
  await tools.close();

  const ids = (await api.get('/api/v1/messages?limit=200&label=inbox')).items.map((m: any) => m.id);
  let from = performance.now();
  await api.post('/api/v1/actions', { action: 'archive', messageIds: ids });
  note('archive 200 at once', `${Math.round(performance.now() - from)} ms`);
  from = performance.now();
  await robinApi.post('/api/v1/send', { to: [owner.address], subject: 'One more', text: 'x' });
  await expect.poll(async () => (await api.get('/api/v1/messages?limit=1&label=inbox')).items[0].subject, { intervals: [20] }).toBe('One more');
  note('one more message, sent to visible', `${Math.round(performance.now() - from)} ms`);

  // In the browser, as a person.
  const signed = await context.request.post('/api/v1/session', { data: owner });
  expect(signed.status()).toBe(200);
  const page = await context.newPage();
  const mail = new MailPage(page);
  from = performance.now();
  await mail.open();
  await expect(mail.row('One more')).toBeVisible();
  note('browser: open the inbox', `${Math.round(performance.now() - from)} ms`);
  from = performance.now();
  await mail.openRow('One more');
  await expect(mail.thread()).toContainText('One more');
  note('browser: open a conversation', `${Math.round(performance.now() - from)} ms`);
  from = performance.now();
  await mail.search('boiler');
  await expect(mail.row(/boiler report/).first()).toBeVisible();
  note('browser: search', `${Math.round(performance.now() - from)} ms`);
  await context.close();

  const file = path.join(work, 'load.backup');
  const [command, args] = local(serverProgram, ['backup', file, `--Data=${server.data}`]);
  from = performance.now();
  expect((await run(command, args)).code).toBe(0);
  note('backup', `${Math.round((performance.now() - from) / 1000)} s, ${Math.round(statSync(file).size / 1024 / 1024)} MB`);
  await server.stop();
  from = performance.now();
  const restored = path.join(work, 'restored');
  const restore = server.command('restore', file, `--Data=${restored}`);
  expect(restore.status, restore.stdout + restore.stderr).toBe(0);
  note('restore', `${Math.round((performance.now() - from) / 1000)} s`);
  const second = await Server.create(restored);
  started.push(second);
  note('start the restored server', `${await second.start()} ms`);
  api = await Api.signIn(second, owner.address, owner.password);
  expect((await api.get('/api/v1/messages?limit=1&label=all')).total).toBe(COUNT + 1);
  expect(second.died).toBe('');
  await second.stop();
  console.log(`\n| Measure | Time or size |\n| --- | --- |\n${rows.map(([a, b]) => `| ${a} | ${b} |`).join('\n')}`);
});
