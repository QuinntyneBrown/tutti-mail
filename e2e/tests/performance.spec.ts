// Fifty thousand messages: the list stays small in the page and quick to use (TM-050, TM-051).
// Budgets are generous against a developer's computer doing other things, and still tight enough to
// catch the app drawing every row or waiting for the server before it moves.
import type { Page } from '@playwright/test';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { MailPage } from '../pages/mail.page';
import { expect, test } from '../support/guard';
import { Client, data, member, signedIn } from '../support/mail';

const COUNT = 50_000;
const BUDGET = { openInbox: 3000, nextRow: 100, archive: 150, changeView: 1000, nextPage: 1000, longestFrame: 150, rowsInPage: 80 };

/** Puts mail straight into the server's database: 50,000 real deliveries would take far too long. */
function seed(accountId: string) {
  const db = new DatabaseSync(path.join(data, 'mail.db'));
  db.exec('PRAGMA busy_timeout = 10000; BEGIN');
  const base = 10_000_000;
  const numbers = `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${COUNT})`;
  db.prepare(
    `${numbers} INSERT INTO messages (id, message_id, from_address, from_name, subject, date, size, file, text, snippet, has_html, has_attachments)
     SELECT ${base} + i, 'load' || i || '@home.arpa', 'tutti@home.arpa', 'Tutti', 'Report ' || i, ? - i * 60000, 100, 'x', 'nightly build result', 'nightly build result', 0, 0 FROM n`,
  ).run(Date.now());
  db.prepare(
    `INSERT INTO entries (num, id, account_id, message, conversation_id, received, read, inbox, sent)
     SELECT id, 'load' || id, ?, id, 'loadc' || id, date, id % 7 <> 0, 1, 0 FROM messages WHERE id > ${base}`,
  ).run(accountId);
  db.exec(`INSERT INTO search (rowid, from_text, recipients, subject, body) SELECT id, 'tutti tutti@home.arpa', '', subject, text FROM messages WHERE id > ${base}`);
  db.exec('COMMIT');
  db.close();
}

/** How long from a key press until the page shows what it should, measured inside the page. */
const after = (page: Page, key: string, shows: string) =>
  page.evaluate(
    ([key, shows]) =>
      new Promise<number>((resolve) => {
        const done = new Function(`return ${shows}`) as () => boolean;
        const from = performance.now();
        const look = () => (done() ? resolve(performance.now() - from) : requestAnimationFrame(look));
        (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
        look();
      }),
    [key, shows],
  );

test('a mailbox of 50,000 messages opens, moves, archives and scrolls within budget', async ({ browser }) => {
  test.setTimeout(180_000);
  const person = await member(browser, 'Archivist');
  const api = await Client.signIn(browser, person);
  seed((await api.call('get', '/api/v1/me')).account.id);
  const { context, page } = await signedIn(browser, person, { serviceWorkers: 'block' });
  const mail = new MailPage(page);
  const spent: Record<string, number> = {};

  let from = Date.now();
  await mail.open();
  await expect(mail.row('Report 1').first()).toBeVisible();
  spent['openInbox'] = Date.now() - from;

  spent['nextRow'] = await after(page, 'j', `document.querySelector('.row--cursor, .row--open')?.textContent.includes('Report 1')`);
  // The server is held back: what is measured is what the person sees.
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/v1/actions', async (route) => {
    await held;
    await route.continue();
  });
  // Until the row starts to leave; the 220 ms it takes to slide away is the animation.
  spent['archive'] = await after(page, 'e', `![...document.querySelectorAll('.row:not(.row--gone) .row__subject')].some((e) => e.textContent.trim() === 'Report 1')`);
  release();

  await page.keyboard.press('g');
  from = Date.now();
  await page.keyboard.press('t');
  await expect(page.getByRole('heading', { level: 1, name: 'Sent' })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('i');
  await expect(mail.row('Report 2').first()).toBeVisible();
  spent['changeView'] = (Date.now() - from) / 2;

  // Scroll far down, page after page, watching for stalls.
  await page.evaluate(() => {
    (window as any).longest = 0;
    let last = performance.now();
    const tick = (now: number) => {
      (window as any).longest = Math.max((window as any).longest, now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const scroller = page.locator('.list__scroll');
  const height = () => scroller.evaluate((element) => element.scrollHeight);
  from = Date.now();
  for (let i = 0; i < 6; i++) {
    const before = await height();
    await scroller.evaluate((element) => (element.scrollTop = element.scrollHeight));
    await page.waitForFunction((before) => document.querySelector('.list__scroll')!.scrollHeight > before, before, { polling: 'raf' });
  }
  spent['nextPage'] = (Date.now() - from) / 6;
  spent['longestFrame'] = await page.evaluate(() => (window as any).longest);
  spent['rowsInPage'] = await mail.rows().count();

  console.log('50,000 messages:', Object.entries(spent).map(([k, v]) => `${k} ${Math.round(v)}`).join(', '));
  for (const [name, budget] of Object.entries(BUDGET)) expect(spent[name], `${name} (budget ${budget})`).toBeLessThanOrEqual(budget);
  await context.close();
});
