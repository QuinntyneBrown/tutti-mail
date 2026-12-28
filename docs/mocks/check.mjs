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

await step('TM-010, TM-012, TM-052: entry examples and connection steps fit at 360 px', async page => {
  for (const id of ['setup', 'signin']) {
    await page.goto(at(id));
    const password = page.locator('#password');
    assert.equal(await password.inputValue(), '');
    assert.equal(await password.getAttribute('placeholder'), '••••••••••••');
    await page.getByRole('button', {name:'Show password'}).click();
    assert.equal(await password.getAttribute('placeholder'), 'Example only');
    await page.getByRole('button', {name:'Hide password'}).click();
    assert.equal(await password.getAttribute('placeholder'), '••••••••••••');
    assert.equal(await page.locator('.field__required:visible').count(), 0);
    assert.equal(await page.locator('.gate input:not([required])').count(), 0);
    if (id === 'setup') {
      await page.fill('#domain', 'mail.home.arpa');
      assert.equal(await page.locator('.field__suffix').innerText(), '@mail.home.arpa');
    }
  }
  for (const state of ['default', 'address', 'alerts', 'install']) {
    await page.goto(at('connect', state));
    await page.getByRole('button', {name:'Copy fingerprint'}).click();
    assert.ok(await page.getByRole('button', {name:'Copied in preview'}).isVisible());
    await page.getByRole('button', {name:'Download certificate'}).click();
    assert.ok(await page.getByText('This preview has no certificate to download.').isVisible());
    const tops = await page.getByRole('tab').evaluateAll(tabs => tabs.map(tab => tab.offsetTop));
    assert.equal(tops.length, 4);
    assert.equal(new Set(tops).size, 1);
    await page.getByRole('tab', {name:'Install'}).focus();
    assert.ok(await page.getByRole('tab', {name:'Install'}).evaluate(tab =>
      tab.getBoundingClientRect().right <= tab.parentElement.getBoundingClientRect().right + 1));
  }
}, {viewport:{width:360, height:900}});

await step('TM-014: revoke only the chosen token and keep the other grants on reload', async page => {
  await page.goto(at('apps', 'long'));
  const rows = page.locator('.page__body .table__row');
  await rows.nth(1).getByText('Revoke').click();
  assert.equal(await page.locator('#dialog-title').innerText(), 'Revoke workflow alerts?');
  await page.keyboard.press('Escape');
  await page.waitForURL(/pages\/apps\//);
  assert.equal(await rows.count(), 20);
  await rows.nth(1).getByText('Revoke').click();
  await page.locator('.dialog [type=submit]').click();
  await page.waitForURL(/pages\/apps\//);
  await page.reload();
  assert.equal(await rows.count(), 19);
  assert.equal(await rows.filter({hasText:'workflow alerts'}).count(), 0);
  assert.match(await rows.first().innerText(), /tutti-jobs/);
});

await step('TM-014: reject blank names and empty access, then show once and list only metadata', async page => {
  await page.goto(at('apps', 'empty'));
  await page.locator('.page__body').getByText('New token').click();
  const submit = () => page.locator('.dialog [type=submit]').click();
  await page.fill('#name', '   ');
  await submit();
  assert.equal(await page.locator('#name[aria-invalid=true]').count(), 1);
  await page.fill('#name', 'Kitchen');
  await page.uncheck('#access-0');
  await page.uncheck('#access-1');
  await submit();
  assert.equal(await page.locator('#access-0[aria-invalid=true]').count(), 1);
  await page.check('#access-2');
  await submit();
  await page.getByRole('button', {name:'Copy token'}).click();
  assert.ok(await page.getByRole('button', {name:'Copied in preview'}).isVisible());
  await page.reload();
  await page.waitForURL(/pages\/apps\//);
  const row = page.locator('.page__body .table__row');
  assert.equal(await row.count(), 1);
  assert.match(await row.innerText(), /Kitchen[\s\S]*Never used/);
  assert.deepEqual(await row.locator('.badge').allTextContents(), ['Organise']);
  assert.equal(await page.locator('.code--secret').count(), 0);
  await row.getByText('Revoke').click();
  await submit();
  await page.waitForURL(/pages\/apps\/empty/);
  await page.goto(at('new-token', 'busy'));
  assert.ok(await page.locator('#name').isDisabled());
  assert.ok(await page.locator('#access-0').isDisabled());
});

await step('TM-012: the invalid reset can recover with an example, and busy stays blocked', async (page) => {
  await page.goto(at('reset-password', 'invalid'));
  const submit = page.locator('.dialog [type=submit]');
  assert.ok(await submit.isDisabled());
  await page.getByRole('button', { name: 'Use example password' }).click();
  assert.ok(await submit.isEnabled());
  await submit.click();
  await page.waitForURL(/pages\/people\//);
  assert.match(await page.locator('.table--log li').first().innerText(), /Password reset/);
  await page.goto(at('add-person', 'busy'));
  assert.ok(await page.locator('#name').isDisabled());
  await page.locator('.dialog').evaluate(form => form.requestSubmit());
  assert.ok(await page.locator('.dialog [aria-busy=true]').isDisabled());
});

await step('TM-011: the owner can only rename themselves and the first member survives dismissal', async (page) => {
  await page.goto(at('people', 'owner-only'));
  await page.getByRole('button', { name: 'Manage Quinntyne' }).click();
  assert.deepEqual(await page.locator('.menu__list a').allTextContents(), ['Rename']);
  await page.getByRole('link', { name: 'Rename' }).click();
  assert.equal(await page.locator('#name').inputValue(), 'Quinntyne');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'Add a person' }).click();
  await page.fill('#address', 'avery');
  await page.fill('#password', 'x'.repeat(10));
  await page.locator('.dialog [type=submit]').click();
  await page.getByRole('button', { name: 'Manage Casey Park' }).click();
  assert.equal(await page.locator('#dialog-title').innerText(), 'Manage Casey Park');
  await page.keyboard.press('Escape');
  await page.waitForURL(/people\/owner-only/);
  assert.equal(await page.locator('.page__body .table:not(.table--log) li').count(), 2);
  assert.equal(await page.getByText(/only person here/).count(), 0);
});

await step('TM-011, TM-015: manage the selected account and keep the latest 30 actions', async (page) => {
  await page.goto(at('people', 'long'));
  const manage = (name) => page.getByRole('button', { name: 'Manage ' + name, exact: true }).click();
  const choose = (name) => page.getByRole('dialog').getByRole('link', { name, exact: true }).click();
  const submit = () => page.locator('.dialog [type=submit]').click();
  await manage('Sam Okafor');
  assert.equal(await page.locator('#dialog-title').innerText(), 'Manage Sam Okafor');
  await choose('Rename');
  assert.equal(await page.locator('#name').inputValue(), 'Sam Okafor');
  await page.fill('#name', '   ');
  assert.ok(await page.locator('.dialog [type=submit]').isDisabled());
  await page.fill('#name', 'Sam O');
  await submit();
  const row = page.locator('.table__row').filter({ has: page.locator('button[aria-label="Manage Sam O"]') });
  assert.match(await row.innerText(), /sam@home.arpa/);
  await manage('Sam O');
  await choose('Disable');
  assert.match(await row.innerText(), /Disabled/);
  await manage('Sam O');
  await choose('Enable');
  assert.match(await row.innerText(), /Member/);
  await manage('Sam O');
  await choose('Delete account');
  assert.equal(await page.locator('#dialog-title').innerText(), 'Delete Sam O?');
  await submit();
  await page.waitForURL(/pages\/people\//);
  assert.equal(await row.count(), 0);
  const log = page.locator('.table--log li');
  assert.equal(await log.count(), 30);
  assert.match(await log.first().innerText(), /Account deleted[\s\S]*sam@home.arpa/);
});

await step('TM-011, TM-012: refuse invalid and duplicate accounts, then recover without logging passwords', async (page) => {
  await page.goto(at('add-person'));
  const submit = page.locator('.dialog [type=submit]');
  assert.equal((await page.inputValue('#password')).length, 12);
  await page.fill('#address', '.casey');
  assert.ok(await submit.isDisabled());
  await page.fill('#address', 'avery');
  await page.fill('#password', 'x'.repeat(9));
  await submit.click();
  assert.equal(await page.locator('#password').getAttribute('aria-invalid'), 'true');
  await page.fill('#password', 'x'.repeat(10));
  await submit.click();
  assert.equal(await page.locator('#address').getAttribute('aria-invalid'), 'true');
  await page.fill('#address', 'casey');
  await submit.click();
  await page.getByRole('button', { name: 'Manage Casey Park' }).click();
  await page.getByRole('link', { name: 'Reset password' }).click();
  assert.equal((await page.inputValue('#password')).length, 12);
  await page.fill('#password', '');
  await submit.click();
  assert.equal(await page.locator('#password').getAttribute('aria-invalid'), 'true');
  await page.fill('#password', 'x'.repeat(10));
  assert.equal(await page.locator('#password').getAttribute('aria-invalid'), null);
  await page.locator('#password').evaluate(input => { input.value = 'x'.repeat(257); });
  await submit.click();
  assert.equal(await page.locator('#password').getAttribute('aria-invalid'), 'true');
  await page.fill('#password', 'x'.repeat(256));
  await submit.click();
  await page.waitForURL(/pages\/people\//);
  assert.match(await page.locator('.table--log li').first().innerText(), /Password reset[\s\S]*casey@home.arpa/);
  assert.doesNotMatch(await page.locator('.table--log').innerText(), /xxxxxxxxxx/);
});

await step('TM-041 L2-048: Enter opens the first row, rapid archive and Undo keep reader and focus together', async page => {
  await page.goto(at('inbox', 'idle'));
  await page.keyboard.press('Enter');
  await page.waitForURL(/conversation\/program/);
  for (const [key, id] of [['e','m2'], ['e','m3'], ['z','m2']]) {
    await page.keyboard.press(key);
    const row = page.locator('.row--open:has(.row__link:focus)');
    assert.equal(await row.count(), 1);
    assert.equal(await row.getAttribute('data-id'), id);
    assert.ok((await page.locator('.thread__subject').innerText()).includes(await row.locator('.row__subject').innerText()));
  }
  for (const key of ['e','j','z']) await page.keyboard.press(key);
  assert.equal(await page.locator('.row--cursor').getAttribute('data-id'), 'm4');
});
await step('TM-041 L2-049: filter, recover from no matches and run a command with single keys off', async page => {
  await page.goto(at('mail'));
  await page.getByRole('switch', { name: 'Single-key shortcuts' }).click();
  await page.keyboard.press('Control+k');
  const input = page.getByLabel('Type a command or search');
  await input.fill('missing command');
  assert.equal(await page.locator('.palette .suggest__item:visible').count(), 0);
  await input.fill('GO TO');
  await input.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForURL(/pages\/starred\//);
  await page.goto(at('palette', 'no-results'));
  await input.fill('shortcuts');
  await input.press('Enter');
  await page.getByRole('dialog', {name:'Keyboard shortcuts'}).waitFor();
  for (const key of ['Tab','Tab','Shift+Tab']) {
    await page.keyboard.press(key);
    assert.equal(await page.locator('[role=dialog] :focus').count(), 1);
  }
  await page.keyboard.press('Escape');
  await page.waitForURL(/pages\/inbox\//);
});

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
await step('TM-043, L2-008, L2-052: blocked or failed devices keep the notification switch off, and enabled notifications persist', async (page) => {
  for (const [screen, state] of [['notifications', 'blocked'], ['permission', 'warning'], ['permission', 'danger']]) {
    await page.goto(at(screen, state));
    const toggle = page.getByRole('switch', { name: 'Tell me about new mail' });
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-checked'), 'false', `${screen} ${state}`);
  }
  await page.goto(at('notifications'));
  const toggle = page.getByRole('switch', { name: 'Tell me about new mail' });
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.reload();
  assert.equal(await toggle.getAttribute('aria-checked'), 'true');
  await page.goto(at('permission', 'success'));
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
  assert.equal(await page.locator('.page__body > .banner--success').count(), 0);
  await page.goto(at('notifications'));
  assert.equal(await toggle.getAttribute('aria-checked'), 'false');
});
await step('L2-028, L2-034, L2-048: Z invokes only Undo toast actions and ignores non-undo notices', async (page) => {
  for (const state of ['info', 'warning', 'danger', 'delivered', 'undone', 'already-sent', 'send-failed']) {
    await page.goto(at('mail-toast', state));
    await page.keyboard.press('z');
    assert.match(page.url(), new RegExp(`/mail-toast/${state}\\.html`), state);
  }
  await page.goto(at('mail-toast', 'with-action'));
  await page.keyboard.press('z');
  await page.waitForURL(/\/compose\/default\.html/);
  await page.goto(at('mail-toast', 'stacked'));
  await page.keyboard.press('z');
  await page.waitForURL(/\/inbox\/default\.html/);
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

await step('L2-010, L2-012: Change password enforces 10–256 characters and current password checks', async (page) => {
  await page.goto(at('change-password'));
  assert.equal(await page.locator('#current-password').getAttribute('maxlength'), '256');
  assert.equal(await page.locator('#new-password').getAttribute('maxlength'), '256');
  await page.locator('#current-password').fill('example-current');
  await page.locator('#new-password').fill('123456789');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/change-password\/invalid\.html/);
  // Oversized (>256) new password injected past maxlength is also refused.
  await page.locator('#current-password').fill('example-current');
  await page.locator('#new-password').evaluate((el) => { el.removeAttribute('maxlength'); el.value = 'x'.repeat(257); });
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/change-password\/invalid\.html/);
  // Missing current password reports wrong-password without ending sessions.
  await page.locator('#new-password').fill('1234567890');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/change-password\/wrong-password\.html/);
  await page.locator('#current-password').fill('example-current');
  await page.locator('#new-password').fill('1234567890');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await page.waitForURL(/profile\/password-changed\.html/);
});
await step('L2-008, L2-042: Profile invalid clears on input, and saved name and signature persist into Write', async (page) => {
  await page.goto(at('profile', 'invalid'));
  const save = page.getByRole('button', { name: 'Save changes' });
  const name = page.locator('#display-name');
  assert.ok(await save.isDisabled());
  await name.fill('Quinntyne Brown');
  assert.ok(await save.isEnabled());
  assert.equal(await name.getAttribute('aria-invalid'), null);
  assert.ok(await page.locator('a[href="#display-name"]').isHidden());
  await name.fill('   ');
  assert.ok(await save.isDisabled());
  await name.fill('Quinntyne Brown');
  await page.getByRole('textbox', { name: 'Signature' }).fill('Sent from the shed');
  await save.click();
  await page.waitForURL(/profile\/success\.html/);
  assert.equal(await page.locator('#display-name').inputValue(), 'Quinntyne Brown');
  assert.equal(await page.locator('.profile b').textContent(), 'Quinntyne Brown');
  assert.equal(await page.getByRole('textbox', { name: 'Signature' }).inputValue(), 'Sent from the shed');
  await page.goto(at('compose', 'new'));
  assert.match(await page.getByRole('textbox', { name: 'Message' }).inputValue(), /Sent from the shed/);
});
await step('L2-008, L2-027, L2-044, L2-047: Mail and Appearance choices recover from invalid, persist and carry to lists and sends', async (page) => {
  await page.goto(at('mail', 'invalid'));
  const zone = page.locator('#zone');
  await zone.selectOption('UTC');
  assert.equal(await zone.getAttribute('aria-invalid'), null);
  assert.ok(await page.locator('a[href="#zone"]').isHidden());
  await page.getByLabel('Time to undo a send').selectOption('30 seconds');
  await page.reload();
  assert.equal(await page.getByLabel('Time to undo a send').inputValue(), '30 seconds');
  await page.goto(at('compose'));
  await page.locator('.composer__foot button[type="submit"]').click();
  await page.waitForURL(/mail-toast\/with-action\.html/);
  await page.getByText('Sending in 30 seconds…').waitFor();

  await page.goto(at('mail'));
  assert.equal(await zone.inputValue(), 'UTC');
  await page.getByLabel('Time to undo a send').selectOption('Off');
  await page.goto(at('compose'));
  await page.locator('.composer__foot button[type="submit"]').click();
  await page.waitForURL(/mail-toast\/delivered\.html/);

  await page.goto(at('appearance'));
  await page.getByRole('switch', { name: 'Group replies into conversations' }).click();
  await page.reload();
  assert.equal(await page.getByRole('switch', { name: 'Group replies into conversations' }).getAttribute('aria-checked'), 'false');
  await page.goto(at('inbox'));
  assert.equal(await page.locator('.row__count').count(), 0);
  assert.equal(await count(page), 14);
  await page.goto(at('label'));
  assert.equal(await page.locator('.row__count').count(), 0);
  assert.equal(await count(page), 3);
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
await step('L2-048: single-key shortcuts turned off stay off, Esc exits Settings to Inbox, and R/A/F need an open thread', async (page) => {
  await page.goto(at('mail'));
  for (const key of ['r', 'a', 'f']) await page.keyboard.press(key);
  assert.match(page.url(), /\/mail\/default\.html/);
  await page.getByRole('switch', { name: 'Single-key shortcuts' }).click();
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/inbox\/default\.html/);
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
