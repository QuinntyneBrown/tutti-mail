// Traces to: L2-038, L2-046, L2-047, L2-048, L2-049
// Drives the moments and runs axe on every mock: node docs/mocks/check.mjs (after npm ci)
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { examples, mockURL as at } from './catalog.mjs';

const browser = await chromium.launch();
const failures = [];
const step = async (name, run, options = {}) => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce', ...options });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await run(page, context);
    console.log(`ok   ${name}`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name}\n     ${error.message.split("\n").slice(0, 40).join('\n     ')}`);
  }
  await context.close();
};
const count = (page) => page.locator('.rows .row:not(.row--gone)').count();

await step('J, E and Z: move, archive, undo', async (page) => {
  await page.goto(at('inbox'));
  const before = await count(page);
  await page.keyboard.press('j');
  await page.keyboard.press('j');
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm2');
  await page.keyboard.press('e');
  assert.equal(await count(page), before - 1);
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm3', 'focus moves to the next conversation');
  await page.getByRole('status').getByText('Conversation archived.').waitFor();
  await page.keyboard.press('z');
  assert.equal(await count(page), before);
});
await step('L2-038: Select all ticks every loaded row and needs a list', async (page) => {
  for (const state of ['loading', 'empty', 'error']) {
    await page.goto(at('inbox', state));
    assert.ok(await page.getByRole('button', { name: 'Select all' }).isDisabled(), state);
  }
  await page.goto(at('inbox'));
  await page.getByRole('button', { name: 'Select all' }).click();
  await page.getByRole('heading', { name: '12 selected' }).waitFor();
  assert.equal(await page.locator('.row__pick[aria-checked="true"]').count(), 12);
});
await step('L2-038: ticking rows brings up the selection toolbar, and clearing them takes it away', async (page) => {
  const toolbar = page.locator('.list > .toolbar');
  await page.goto(at('inbox'));
  await page.locator('.row__pick').first().click();
  await toolbar.getByRole('heading', { name: '1 selected' }).waitFor();
  assert.ok(await toolbar.getByRole('button', { name: 'Archive' }).isVisible());
  await page.locator('.row__pick').nth(1).click();
  await toolbar.getByRole('heading', { name: '2 selected' }).waitFor();
  await page.locator('.row__pick').first().click();
  await page.locator('.row__pick').nth(1).click();
  await toolbar.getByRole('button', { name: 'Select all' }).waitFor();
  await page.keyboard.press('j');
  await page.keyboard.press('x');
  await toolbar.getByRole('heading', { name: '1 selected' }).waitFor();
  await page.goto(at('inbox', 'selected'));
  await page.locator('.row--checked .row__pick').first().click();
  await toolbar.getByRole('heading', { name: '2 selected' }).waitFor();
  await toolbar.getByRole('button', { name: 'Archive' }).click();
  await toolbar.getByRole('button', { name: 'Select all' }).waitFor();
  await page.keyboard.press('z');
  assert.equal(await page.locator('.row--checked').count(), 0, 'undo brings the rows back unticked');
});
await step('L2-032: unstarring in Starred takes the row out of the list', async (page) => {
  await page.goto(at('starred'));
  const before = await count(page);
  await page.locator('.row__star').first().click();
  assert.equal(await count(page), before - 1);
  await page.goto(at('inbox'));
  const all = await count(page);
  await page.locator('.row__star').first().click();
  assert.equal(await count(page), all, 'other views keep it');
});
await step('L2-038: a view with nothing in it gives the list the room', async (page) => {
  for (const [screen, state] of [['inbox', 'empty'], ['starred', 'empty'], ['bin', 'empty'], ['label', 'empty'], ['search', 'no-results']]) {
    await page.goto(at(screen, state));
    assert.ok(!(await page.locator('.pane').isVisible()), `${screen} ${state}`);
  }
  await page.goto(at('drafts', 'error'));
  assert.ok(await page.locator('.pane').isVisible(), 'a failed view keeps the pane');
});
await step('L2-032: an empty view hides no other folder’s count', async (page) => {
  const inbox = page.locator('.sidebar .nav__item[title="Inbox"] .nav__count');
  const drafts = page.locator('.sidebar .nav__item[title="Drafts"] .nav__count');
  await page.goto(at('starred', 'empty'));
  assert.equal(await inbox.textContent(), '3');
  assert.equal(await drafts.textContent(), '2');
  await page.goto(at('inbox', 'empty'));
  assert.equal(await inbox.count(), 0, 'an empty Inbox has nothing unread');
  assert.equal(await drafts.textContent(), '2');
});
await step('L2-044: Reply all under a conversation opens a reply to everyone', async (page) => {
  await page.goto(at('conversation'));
  await page.getByRole('button', { name: 'Reply all', exact: true }).click();
  await page.waitForURL(/\/compose\/reply-all\.html/);
});
await step('L2-042: a refused or empty recipient list keeps the message open', async (page) => {
  for (const state of ['invalid', 'unknown-recipient', 'missing-recipient', 'forward']) {
    await page.goto(at('compose', state));
    await page.locator('.composer__foot button[type="submit"]').click();
    assert.match(page.url(), new RegExp(`/compose/${state}\\.html`));
    assert.ok(await page.locator('#to-help').isVisible());
  }
});
await step('L2-042: a corrected or typed address sends, and a wrong one is still refused', async (page) => {
  const send = () => page.locator('.composer__foot button[type="submit"]').click();
  for (const [state, remove] of [['invalid', 'friend@example.com'], ['unknown-recipient', 'casey@home.arpa'], ['forward'], ['missing-recipient']]) {
    await page.goto(at('compose', state));
    if (remove) await page.locator(`[aria-label="Remove ${remove}"]`).click();
    for (const wrong of ['friend@example.com', 'casey']) {
      await page.locator('#to').fill(wrong);
      await send();
      assert.match(page.url(), new RegExp(`/compose/${state}\\.html`), `${state} ${wrong}`);
      assert.ok((await page.locator('#to-help').innerText()).includes(wrong), `${state} names ${wrong}`);
    }
    await page.locator('#to').fill('sam');
    await send();
    await page.waitForURL(/mail-toast\/with-action\.html/);
  }
});
await step('L2-043: removing the file that did not upload frees Send', async (page) => {
  for (const state of ['attach', 'upload-failed']) {
    await page.goto(at('compose', state));
    assert.ok(await page.locator('.composer__foot .button--primary').isDisabled());
    await page.locator('[aria-label="Remove energy-use-2026.csv"]').click();
    await page.locator('.composer__foot .button--primary').click();
    await page.waitForURL(/mail-toast\/with-action\.html/);
  }
});
await step('L2-040: marking the open conversation unread returns to the list', async (page) => {
  await page.goto(at('conversation'));
  assert.equal(await page.locator('.row--open.row--unread').count(), 0, 'an opened conversation is read');
  await page.getByRole('button', { name: 'Mark unread (U)' }).click();
  await page.waitForURL(/\/inbox\/idle\.html/);
  await page.goto(at('search'));
  await page.keyboard.press('u');
  assert.equal(await page.locator('.row--open').count(), 0);
});
await step('L2-039: an operator waits for its value, and anything else runs the search', async (page) => {
  await page.goto(at('search', 'suggest'));
  const box = page.getByRole('searchbox', { name: 'Search mail' });
  await page.getByRole('option', { name: 'subject:' }).click();
  assert.match(page.url(), /\/search\/suggest\.html/);
  assert.equal(await box.inputValue(), 'subject:');
  await page.getByRole('button', { name: 'label:', exact: true }).click();
  assert.equal(await box.inputValue(), 'subject: label:');
  await page.getByRole('option', { name: 'Sam Okafor' }).click();
  await page.waitForURL(/\/search\/default\.html/);
});
await step('L2-039: a result opens with its query, and returning goes back to the results', async (page) => {
  await page.goto(at('search'));
  await page.locator('.rows .row__link').first().click();
  await page.waitForURL(/\/conversation\//);
  const box = page.getByRole('searchbox', { name: 'Search mail' });
  assert.equal(await box.inputValue(), 'from:sam');
  assert.ok(await page.getByRole('link', { name: 'Clear search' }).isVisible());
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/search\/default\.html/);
  assert.equal(await box.inputValue(), 'from:sam');
  await page.locator('.rows .row__link').first().click();
  await page.waitForURL(/\/conversation\//);
  await page.getByRole('button', { name: 'Mark unread (U)' }).click();
  await page.waitForURL(/\/search\/default\.html/);
  assert.equal(await page.locator('.row--open').count(), 0);
});
await step('L2-039: searching for nothing returns to the Inbox', async (page) => {
  await page.goto(at('inbox'));
  await page.getByRole('searchbox', { name: 'Search mail' }).press('Enter');
  await page.waitForURL(/\/inbox\/default\.html\?/);
});
await step('L2-032: deleting for good offers no Undo', async (page) => {
  await page.goto(at('bin'));
  await page.locator('.row').first().hover();
  await page.locator('.row').first().getByRole('button', { name: 'Delete for good' }).click();
  await page.getByRole('status').getByText('Conversation deleted.').waitFor();
  assert.equal(await page.locator('.toast__action').count(), 0);
  await page.keyboard.press('z');
  assert.equal(await count(page), 1);
});
await step('L2-034: a selection toolbar acts on every ticked row, and Undo brings them back', async (page) => {
  await page.goto(at('inbox', 'selected'));
  const before = await count(page);
  await page.locator('.toolbar--selection').getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('status').getByText('3 conversations archived.').waitFor();
  assert.equal(await count(page), before - 3);
  await page.locator('.toast__action').click();
  assert.equal(await count(page), before);
});
await step('L2-032: archiving outside the Inbox keeps the row', async (page) => {
  await page.goto(at('starred'));
  const before = await count(page);
  await page.keyboard.press('j');
  await page.keyboard.press('e');
  await page.getByRole('status').getByText('Conversation archived.').waitFor();
  assert.equal(await count(page), before);
});
await step('L2-033: a mixed label box adds to all, then removes from all', async (page) => {
  await page.goto(new URL('dialogs/apply-label/default.html?chrome=0', import.meta.url).href);
  const garden = page.getByRole('checkbox', { name: 'Garden' });
  await garden.click();
  assert.equal(await garden.getAttribute('aria-checked'), 'true');
  await garden.click();
  assert.equal(await garden.getAttribute('aria-checked'), 'false');
});
await step('L2-033: deleting a label takes it off the list', async (page) => {
  await page.goto(at('labels', 'confirm'));
  await page.getByRole('link', { name: 'Delete label' }).click();
  await page.getByText('Label House deleted. Its mail is kept.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Edit House' }).count(), 0);
});
await step('L2-033: a refused label name stays on the page with its reason', async (page) => {
  const name = page.getByRole('textbox', { name: 'Name' });
  const refused = async (state, button, value, reason) => {
    await page.goto(at('labels', state));
    await name.fill(value);
    await page.getByRole('button', { name: button }).click();
    await page.locator('#name-help').getByText(reason).waitFor();
    assert.equal(await name.getAttribute('aria-invalid'), 'true', value);
    assert.ok(page.url().includes(`/labels/${state}.html`), value);
  };
  for (const [value, reason] of [['  ', 'Give the label a name.'], ['Bin', 'Bin already exists.'], ['ALL', 'ALL already exists.'],
    ['house', 'house already exists.'], ['The "attic"', 'without quotes']]) await refused('default', 'Create label', value, reason);
  await refused('edit', 'Save label', 'Garden', 'Garden already exists.');
  // Typing again takes the reason away, and a label may change the case of its own name.
  await name.fill('house');
  assert.equal(await name.getAttribute('aria-invalid'), null);
  assert.equal(await page.getByRole('radio', { name: 'green' }).getAttribute('aria-checked'), 'true');
  await page.getByRole('button', { name: 'Save label' }).click();
  await page.waitForURL(/labels\/success\.html/);
  // On the invalid page, the summary banner clears on input and updates for another problem.
  await page.goto(at('labels', 'invalid'));
  await name.fill('  ');
  await page.getByRole('button', { name: 'Create label' }).click();
  await page.locator('a[href="#name"]').getByText('Give the label a name.').waitFor();
  await name.fill('Pets');
  assert.ok(await page.locator('a[href="#name"]').isHidden());
});
await step('L2-034, L2-038, L2-040: emptying disables list controls, More acts on the message, and drafts ignore mail keys', async (page) => {
  await page.goto(at('spam'));
  await page.locator('.row').first().hover();
  await page.locator('.row').first().getByRole('button', { name: 'Not spam' }).click();
  assert.ok(await page.getByRole('button', { name: 'Select all' }).isDisabled());
  assert.ok(await page.getByRole('link', { name: 'Empty spam' }).isHidden());
  await page.keyboard.press('z');
  assert.ok(await page.getByRole('button', { name: 'Select all' }).isEnabled());
  assert.ok(await page.getByRole('link', { name: 'Empty spam' }).isVisible());

  await page.goto(at('bin', 'confirm'));
  await page.getByRole('link', { name: 'Delete for good' }).click();
  await page.waitForURL(/\/bin\/empty\.html/);
  await page.getByRole('status').getByText('The bin is empty.').waitFor();
  assert.equal(await page.locator('.toast__action').count(), 0);

  await page.goto(at('apply-label', 'failed'));
  await page.getByRole('checkbox', { name: 'Garden' }).click();
  assert.equal(await page.locator('.dialog .banner--danger').count(), 0);

  await page.goto(at('more'));
  await page.getByRole('link', { name: 'Report spam' }).click();
  await page.waitForURL(/\/inbox\/idle\.html/);
  await page.getByRole('status').getByText('Conversation marked as spam.').waitFor();
  assert.equal(await count(page), 11);
  await page.keyboard.press('z');
  assert.equal(await count(page), 12);

  await page.goto(at('more'));
  await page.getByRole('button', { name: 'Star' }).click();
  await page.waitForURL(/\/conversation\/default\.html/);
  assert.equal(await page.locator('.row--open .row__star').getAttribute('aria-pressed'), 'true');

  await page.goto(at('more'));
  await page.getByRole('button', { name: 'Download original' }).click();
  await page.waitForURL(/\/conversation\/default\.html/);
  await page.getByRole('status').getByText('Original message downloaded.').waitFor();

  await page.goto(at('drafts'));
  await page.keyboard.press('j');
  for (const key of ['s', 'u', 'l']) await page.keyboard.press(key);
  assert.match(page.url(), /\/drafts\/default\.html/);
  assert.equal(await page.locator('.row--unread').count(), 0);
});
await step('L2-049: More actions on a selection opens the command palette', async (page) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(at('inbox', 'selected'));
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('dialog', { name: 'Command palette' }).waitFor();
});
await step('L2-024: a draft is only discarded, not archived or undone', async (page) => {
  await page.goto(at('drafts'));
  await page.keyboard.press('j');
  await page.keyboard.press('e');
  assert.equal(await count(page), 2);
  await page.keyboard.press('#');
  await page.getByRole('status').getByText('Draft discarded.').waitFor();
  assert.equal(await page.locator('.toast__action').count(), 0);
  assert.equal(await count(page), 1);
  await page.locator('.row:not(.row--gone)').hover();
  await page.locator('.row:not(.row--gone)').getByRole('button', { name: 'Discard draft' }).click();
  assert.equal(await count(page), 0);
});
await step('? opens the shortcut sheet and Esc closes it', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('?');
  await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).waitFor();
  await page.keyboard.press('Escape');
  await page.waitForURL('**/inbox/default.html*');
  assert.equal(await page.getByRole('dialog').count(), 0);
});
await step('L2-048: with nothing pointed at, an action key only points', async (page) => {
  await page.goto(at('inbox', 'idle'));
  const before = await count(page);
  await page.keyboard.press('e');
  assert.equal(await count(page), before);
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm1');
  await page.keyboard.press('e');
  assert.equal(await count(page), before - 1);
});
await step('L2-048: in the composer, the sheet\u2019s keys attach a file and open the palette', async (page) => {
  await page.goto(at('compose'));
  await page.keyboard.press('Control+Shift+A');
  await page.waitForURL(/\/compose\/attach\.html/);
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'Command palette' }).waitFor();
});
await step('Ctrl K opens the command palette', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('Control+k');
  await page.getByRole('dialog', { name: 'Command palette' }).waitFor();
});
await step('G then S goes to starred', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('g');
  await page.keyboard.press('s');
  await page.waitForURL(/\/starred\/default\.html/);
});
await step('L2-048: A replies to all, and R replies', async (page) => {
  for (const [key, state] of [['a', 'reply-all'], ['r', 'reply']]) {
    await page.goto(at('conversation'));
    await page.keyboard.press(key);
    await page.waitForURL(new RegExp(`/compose/${state}\\.html`));
  }
});
await step('L2-048: G then T opens Sent and keeps the theme', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('g');
  await page.keyboard.press('t');
  await page.waitForURL(/\/sent\/default\.html\?.*theme=light/);
});
await step('L2-048: G is forgotten after 1.5 seconds', async (page) => {
  await page.clock.install();
  await page.goto(at('inbox'));
  await page.keyboard.press('g');
  await page.clock.runFor(1600);
  await page.keyboard.press('s');
  await page.clock.runFor(100);
  assert.match(page.url(), /\/inbox\/default\.html/);
});
await step('swipe right archives, a short swipe does nothing', async (page, context) => {
  await page.goto(at('inbox'));
  const touch = await context.newCDPSession(page);
  const swipe = async (dx) => {
    const box = await page.locator('.row').first().boundingBox();
    const [x, y] = [box.x + 90, box.y + box.height / 2];
    const send = (type, px) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] });
    await send('touchStart', x);
    for (let i = 1; i <= 8; i++) await send('touchMove', x + (dx * i) / 8);
    await send('touchEnd');
  };
  const before = await count(page);
  await swipe(40);
  assert.equal(await count(page), before);
  await swipe(240);
  await page.waitForFunction((n) => document.querySelectorAll('.rows .row:not(.row--gone)').length === n, before - 1);
}, { viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true });
await step('TM-043: a blocked browser keeps the notification switch off', async (page) => {
  for (const [screen, state] of [['notifications', 'blocked'], ['permission', 'warning']]) {
    await page.goto(at(screen, state));
    const toggle = page.getByRole('switch', { name: 'Tell me about new mail' });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-checked'), 'false', `${screen} ${state}`);
  }
});
await step('reduced motion leaves no long animation', async (page) => {
  await page.goto(at('inbox', 'arrive'));
  assert.ok((await page.locator('.row--arriving').evaluate((e) => parseFloat(getComputedStyle(e).animationDuration))) < 0.01);
});


await step('TM-040: content and state navigation are present without JavaScript', async (page) => {
  await page.goto(at('inbox'));
  assert.equal(await count(page), 12);
  await page.getByRole('navigation', { name: 'Mock navigation' }).getByText('compact').click();
  await page.locator('.app--compact').waitFor();
}, { javaScriptEnabled: false });

await step('TM-041: tab through page, dialog, and undo notification', async (page) => {
  await page.goto(at('inbox'));
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('.skip-link:focus').count());
  await page.keyboard.press('c');
  await page.locator('#to:focus').waitFor();
  await page.keyboard.press('Shift+Tab');
  assert.ok(await page.locator('[role=dialog] :focus').count());
  await page.keyboard.press('Escape');
  await page.waitForURL('**/inbox/default.html*');
  await page.goto(at('mail-toast', 'with-action'));
  await page.locator('.toast__action').focus();
  await page.keyboard.press('Tab');
  assert.ok(await page.locator('[data-dismiss]:focus').count());
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await page.locator('.composer').waitFor();
});

await step('TM-042: review controls carry theme to siblings and hide on request', async (page) => {
  const url = new URL(at('inbox'));
  url.searchParams.delete('chrome');
  await page.goto(url.href);
  await page.locator('[data-theme-toggle]').click();
  await page.locator('.mock-bar a[href="loading.html"]').click();
  await page.locator('html[data-theme="dark"]').waitFor();
  await page.locator('[data-chrome-toggle]').click();
  assert.ok(await page.locator('.mock-bar').isHidden());
});

await step('L2-010: Change password refuses a short password and stays open', async (page) => {
  await page.goto(at('change-password'));
  await page.locator('#current-password').fill('example-current');
  await page.locator('#new-password').fill('123456789');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/change-password\/invalid\.html/);
  await page.locator('#current-password').fill('example-current');
  await page.locator('#new-password').fill('1234567890');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/profile\/password-changed\.html/);
});
await step('L2-008: a blank display name cannot be saved', async (page) => {
  await page.goto(at('profile'));
  const save = page.getByRole('button', { name: 'Save changes' });
  await page.locator('#display-name').fill('   ');
  assert.ok(await save.isDisabled());
  await page.locator('#display-name').fill('Quinntyne');
  assert.ok(await save.isEnabled());
});
await step('L2-047: a theme and density hold after a reload, and System follows the device', async (page) => {
  const start = new URL(at('appearance'));
  start.searchParams.delete('theme');
  await page.goto(start.href);
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.getByRole('radio', { name: 'Compact' }).click();
  await page.reload();
  assert.equal(await page.getByRole('radio', { name: 'Dark' }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.getByRole('radio', { name: 'Compact' }).getAttribute('aria-checked'), 'true');
  assert.equal(await page.locator('.app--compact').count(), 1);
  await page.getByRole('radio', { name: 'System' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), null);
  // The colour changes over a short transition, so wait for it to arrive.
  const shade = (dark) => page.waitForFunction((want) => (getComputedStyle(document.body).backgroundColor.match(/\d+/g).slice(0, 3).reduce((sum, part) => sum + +part, 0) < 200) === want, dark);
  await shade(false);
  await page.emulateMedia({ colorScheme: 'dark' });
  await shade(true);
}, { colorScheme: 'light' });
await step('L2-048: single-key shortcuts turned off stay off', async (page) => {
  await page.goto(at('mail'));
  await page.getByRole('switch', { name: 'Single-key shortcuts' }).click();
  await page.goto(at('inbox'));
  const before = await count(page);
  await page.keyboard.press('j');
  await page.keyboard.press('e');
  assert.equal(await page.locator('.row--cursor').count(), 0);
  assert.equal(await count(page), before);
});

const audits = [];
for (const theme of ['light', 'dark']) {
  for (const width of [360, 1280]) {
    audits.push(step(`axe WCAG 2.2 AA, every screen, ${width}px ${theme}`, async (page) => {
      const found = [];
      for (const { id: screen, state } of examples) {
        await page.goto(at(screen, state, theme));
        await page.evaluate(() => document.fonts.ready);
        // A file page can report loaded before its headings are styled, so wait for two painted frames.
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) found.push(screen + ' ' + state + ': horizontal overflow');
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
        for (const v of violations) found.push(`${screen} ${state}: ${v.id} ${v.nodes[0].target} (${v.nodes.length})`);
      }
      assert.ok(!found.length, '\n' + found.join('\n'));
    }, { viewport: { width, height: 780 } }));
  }
}
await Promise.all(audits);
await browser.close();
console.log(failures.length ? `\n${failures.length} failed.` : '\nAll checks passed.');
process.exit(failures.length ? 1 : 0);
