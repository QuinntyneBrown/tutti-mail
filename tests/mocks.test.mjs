// Traces to: L2-038, L2-045, L2-046, L2-047
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../docs/mocks/' + path, import.meta.url), 'utf8');

test('TM-040, TM-042, TM-045: gallery links open standalone, themed mail states from disk', () => {
  const { screens } = JSON.parse(read('manifest.json'));
  const gallery = read('index.html');
  const requirements = read('../requirements.md');
  const details = read('../specs/L2.md');
  for (const id of ['setup', 'signin', 'inbox', 'conversation', 'search', 'compose', 'palette', 'shortcuts', 'apps', 'people', 'labels', 'connect']) {
    assert.ok(screens.some((screen) => screen.id === id), id);
  }
  for (const { id, kind, states, requirements: ids, opens_from, route, not_applicable = {} } of screens) {
    if (kind === 'page') assert.ok(route.startsWith('/'), id);
    else assert.ok(screens.some((s) => s.id === opens_from && s.kind === 'page'), id);
    assert.ok(ids.some((req) => req.startsWith('L2-')) && ids.some((req) => req.startsWith('TM-')), id);
    assert.ok(ids.every((req) => req.startsWith('L2-') ? details.includes('## ' + req + ':') : requirements.includes('### ' + req + ' ')), id);
    const required = { page: ['default', 'loading', 'empty', 'error'], dialog: ['default', 'busy', 'invalid'], notification: ['info', 'success', 'warning', 'danger'] };
    for (const name of required[kind]) assert.ok(states.includes(name) || not_applicable[name]?.trim(), id + '/' + name);
    for (const state of states) {
      const path = `${kind}s/${id}/${state}.html`;
      assert.ok(gallery.includes(`href="${path}"`), path);
      const html = read(path);
      for (const [key, value] of Object.entries({ screen: id, kind, state, requirements: ids.join(' ') })) {
        assert.ok(html.includes(`name="mock:${key}" content="${value}"`), path);
      }
      assert.equal(html.match(/<h1\b/g)?.length, 1, path);
      assert.match(html, /<main\b[^>]*id="main"/, path);
      assert.match(html, /class="mock-bar"/, path);
      assert.doesNotMatch(html, /(?:src|href)="(?:https?:|\/\/)|app\.html\?/, path);
      for (const asset of ['tokens.css', 'ui.css', 'mock.css', 'mock.js']) assert.ok(html.includes('../../assets/' + asset), path);
      for (const sibling of states) assert.ok(html.includes(`href="${sibling}.html"`), path);
      if (kind === 'dialog') {
        assert.match(html, /inert aria-hidden="true"/, path);
        assert.match(html, /role="dialog" aria-modal="true"/, path);
        assert.match(html, /autofocus/, path);
      }
      if (kind === 'notification') assert.match(html, /role="(?:status|alert)" aria-live=/, path);
    }
  }
});

// Traces to: L2-032, L2-034
test('TM-025: each folder offers its own actions, and Bin and Spam confirm before emptying', () => {
  const list = (path) => read(path).match(/<section class="list"[^>]*>([\s\S]*?)<\/section>/)[1];
  const offers = (html, name) => new RegExp(`aria-label="${name}(?: \\([^)]*\\))?"`).test(html);
  const only = (folder, present, absent) => {
    for (const state of ['default', 'selected']) {
      const html = list(`pages/${folder}/${state}.html`);
      for (const name of present) assert.ok(offers(html, name), `${folder}/${state} offers ${name}`);
      for (const name of absent) assert.ok(!offers(html, name), `${folder}/${state} must not offer ${name}`);
    }
  };
  only('bin', ['Restore', 'Delete for good'], ['Archive', 'Bin']);
  only('spam', ['Not spam'], ['Report spam']);
  only('drafts', [], ['Archive', 'Star', 'Report spam']);
  for (const folder of ['bin', 'spam']) {
    assert.match(list(`pages/${folder}/default.html`), new RegExp(`href="[^"]*confirm\\.html">(?:<[^>]+>)*Empty ${folder}<`), folder);
    assert.match(list(`pages/${folder}/confirm.html`), /Delete for good<[\s\S]*Keep</, folder);
    assert.match(read(`pages/${folder}/failed.html`), /Not everything could be deleted/, folder);
  }
});

// Traces to: L2-038
test('TM-025: Sent, Drafts and an ungrouped Inbox list single messages, never counted conversations', () => {
  for (const page of ['sent/default', 'sent/edge', 'drafts/default', 'drafts/edge', 'inbox/ungrouped']) {
    assert.doesNotMatch(read(`pages/${page}.html`), /class="row__count"/, page);
  }
  assert.match(read('pages/inbox/default.html'), /class="row__count"/, 'a grouped Inbox counts replies');
});

// Traces to: L2-035, L2-036
test('TM-029: the search box keeps its limit and suggests operators, people, labels and subjects', () => {
  const html = read('pages/search/suggest.html');
  assert.match(html, /class="search__input"[^>]*maxlength="500"/);
  for (const heading of ['Narrow by', 'People', 'Labels', 'Subjects']) assert.match(html, new RegExp(`suggest__heading">${heading}<`), heading);
});

// Traces to: L2-040, L2-044
test('TM-027: the reader marks program mail for screen readers, closes earlier messages and offers the original', () => {
  const program = read('pages/conversation/program.html');
  assert.match(program, /class="message__head">(?:(?!<\/header>)[\s\S])*Sent by a program: (?:(?!<\/header>)[\s\S])*tutti-jobs/);
  const collapsed = read('pages/conversation/collapsed.html').match(/<div class="thread__messages">([\s\S]*?)<div class="quick">/)[1];
  assert.equal(collapsed.match(/<details class="message/g)?.length, 2, 'both earlier messages start closed');
  assert.equal(collapsed.match(/<article\b/g)?.length, 1, 'only the latest message is open');
  const more = read('dialogs/more/default.html').match(/role="dialog"[\s\S]*?<\/form>/)[0];
  for (const action of ['Reply', 'Reply all', 'Forward', 'Label', 'Download original']) assert.match(more, new RegExp(`>${action}<`), action);
});

// Traces to: L2-017, L2-042, L2-043, L2-044
test('TM-026: the composer starts, addresses and refuses files as the criteria say', () => {
  const sheet = (state) => read(`dialogs/compose/${state}.html`).match(/<section class="composer[\s\S]*?<\/section>/)[0];
  const blank = sheet('new');
  assert.match(blank, /<input autofocus id="to"/);
  assert.match(blank, />Cc Bcc</);
  assert.match(blank, /<textarea[^>]*>\s*Quinntyne<\/textarea>/);
  assert.doesNotMatch(blank, /class="person"|Draft saved/);
  assert.match(sheet('default'), /id="subject" maxlength="998"/);
  const all = sheet('reply-all');
  assert.match(all, /<textarea autofocus /);
  for (const name of ['Sam Okafor', 'Avery Chen']) assert.match(all, new RegExp(`Remove ${name.split(' ')[0]}"`), name);
  assert.match(sheet('attach'), /Wait for the files to finish uploading\./);
  assert.match(sheet('upload-failed'), /Remove the file that didn’t upload, or add it again\./);
  const big = sheet('too-large');
  assert.match(big, /family-videos\.zip is too large\./);
  assert.doesNotMatch(big.match(/<ul class="files">[\s\S]*?<\/ul>/)[0], /family-videos/);
});

// Traces to: L2-027, L2-028, L2-044, L2-048
test('TM-028: a send reports its countdown, undo, delivery and failure, and only Undo actions answer to Z', () => {
  const toast = (state) => read(`notifications/mail-toast/${state}.html`).match(/<div class="toast-region"[^>]*>([\s\S]*?)<\/div>\s*<template/)[1];
  assert.match(toast('with-action'), /Sending in 8 seconds…[\s\S]*data-undo>Undo</);
  assert.match(toast('success'), /data-undo>Undo</);
  assert.match(toast('stacked'), /data-undo>Undo</);
  for (const state of ['info', 'warning', 'danger', 'delivered', 'undone', 'already-sent', 'send-failed', 'refused']) {
    assert.doesNotMatch(toast(state), /data-undo/, state);
  }
  assert.match(toast('delivered'), /Message delivered to Sam\./);
  assert.match(toast('undone'), /Not sent\. It is a draft again\./);
  assert.match(toast('already-sent'), /It has already been sent\./);
  assert.match(toast('send-failed'), /role="alert"[\s\S]*Not sent\.[\s\S]*It is in your drafts\./);
});

// Traces to: L2-033, L2-034
test('TM-025: labels apply at once, and Manage labels keeps the name limit and says when there are none', () => {
  const picker = (state) => read(`dialogs/apply-label/${state}.html`).match(/role="dialog"[\s\S]*?<\/form>/)[0];
  assert.match(picker('default'), /role="checkbox" aria-checked="true"[\s\S]*role="checkbox" aria-checked="mixed"/);
  assert.match(picker('default'), />Manage labels</);
  assert.doesNotMatch(picker('default'), /type="submit"/);
  assert.match(picker('empty'), /You have no labels yet\./);
  assert.match(picker('failed'), /role="alert"/);

  const page = (state) => read(`pages/labels/${state}.html`).match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(page('default'), /<input[^>]*id="name"[^>]*maxlength="60"/);
  assert.match(page('empty'), /No labels yet\./);
  assert.match(page('edit'), />Cancel</);
  assert.doesNotMatch(page('long'), /Next page/);
});

// Traces to: L2-014
test('TM-014: every token is on one page, and revoking asks once', () => {
  assert.doesNotMatch(read('pages/apps/long.html'), /Next page/);
  // L2-014 names have 1 to 60 characters.
  assert.match(read('dialogs/new-token/default.html'), /<input[^>]*id="name"[^>]*maxlength="60"/);
  const revoke = read('dialogs/revoke/default.html').match(/role="dialog"[\s\S]*?<\/form>/)[0];
  assert.match(revoke, /Revoke tutti-jobs\?[\s\S]*>Keep it<[\s\S]*>Revoke token</);
});

// Traces to: L2-040, L2-044
test('TM-025: More actions is a menu of the message actions, and Reply all addresses everyone', () => {
  const more = read('dialogs/more/default.html').match(/role="dialog"[\s\S]*?<\/form>/)[0];
  assert.match(more, /class="menu__list"/);
  assert.match(more, /href="[^"]*compose\/reply-all\.html"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Reply all</);
});

// Traces to: L2-012
test('TM-012: ending another device keeps this one, and Sign out here leaves at once', () => {
  const main = (state) => read(`pages/profile/${state}.html`).match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(main('default'), /href="[^"]*device-signed-out\.html"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Sign out</);
  assert.match(main('default'), /href="[^"]*signin\/signed-out\.html"[^>]*>(?:<svg[\s\S]*?<\/svg>)?Sign out here</);
  assert.doesNotMatch(main('default'), /dialogs\/signout\//);
  for (const [state, words] of [['device-signed-out', /That device is signed out\./], ['password-changed', /Password changed\. Other devices are signed out\./]]) {
    assert.match(main(state), words);
    assert.match(main(state), /Laptop \(this one\)/);
    assert.doesNotMatch(main(state), /<b>Phone<\/b>/, state);
  }
});

// Traces to: L2-012
test('TM-012: a password change reports the wrong current password, and ends the other devices when it succeeds', () => {
  const dialog = (state) => read(`dialogs/change-password/${state}.html`).match(/role="dialog"[\s\S]*?<\/form>/)[0];
  assert.match(dialog('default'), /action="[^"]*profile\/password-changed\.html"/);
  assert.match(dialog('wrong-password'), /The current password is not right\./);
  assert.match(dialog('wrong-password'), /id="current-password"[^>]*aria-invalid="true"/);
});

// Traces to: L2-013
test('TM-013: a password change that has been blocked says how long to wait and cannot be sent', () => {
  const dialog = read('dialogs/change-password/limited.html').match(/role="dialog"[\s\S]*?<\/form>/)[0];
  assert.match(dialog, /Too many tries\. Wait 60 seconds, then try again\./);
  assert.match(dialog, /<button[^>]*disabled[^>]*>(?:<svg[\s\S]*?<\/svg>)?<span>Wait 60 seconds<\/span>/);
  assert.doesNotMatch(dialog, /type="submit"/);
});

// Traces to: L2-008
test('TM-011: settings keep the name and signature limits, and mail preferences save as they change', () => {
  const profile = read('pages/profile/default.html');
  assert.match(profile, /id="display-name"[^>]*maxlength="100"/);
  assert.match(profile, /aria-label="Signature"[^>]*maxlength="4000"/);
  assert.doesNotMatch(profile.match(/<main\b[\s\S]*?<\/main>/)[0], /aria-label="Bold"/);
  assert.doesNotMatch(read('pages/mail/default.html'), /Save preferences/);
  assert.match(read('pages/mail/submitting.html'), /Saving…/);
});

// Traces to: L2-052
test('TM-043: notification settings explain a blocked or unsupported browser, and lock the switch without support', () => {
  const main = (state) => read(`pages/notifications/${state}.html`).match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(main('blocked'), /This browser blocks notifications from here\./);
  assert.match(main('blocked'), /role="switch" aria-checked="false"/);
  assert.match(main('unsupported'), /This browser cannot show notifications\./);
  assert.match(main('unsupported'), /role="switch"[^>]*disabled/);
});

// Traces to: L2-050
test('TM-031: a reload with no server says it cannot be reached and offers to try again', () => {
  const main = read('pages/inbox/unreachable.html').match(/<main\b[\s\S]*?<\/main>/)[0];
  assert.match(main, /Can’t reach your mail server/);
  assert.match(main, /href="[^"]*inbox\/default\.html"[^>]*>Try again</);
  assert.doesNotMatch(main, /class="row\b/);
});

// Traces to: L2-034
test('TM-025: a refused archive is reported, with nothing to undo', () => {
  const toasts = read('notifications/mail-toast/refused.html').match(/<div class="toast-region"[\s\S]*?<template/)[0];
  assert.match(toasts, /toast--danger" role="alert"/);
  assert.match(toasts, /Conversation could not be archived\./);
  assert.doesNotMatch(toasts, /toast__action/);
});

// Traces to: L2-052
test('TM-043: while the browser blocks or fails to enable notifications, pressing the switch leaves it off', () => {
  for (const page of ['pages/notifications/blocked.html', 'notifications/permission/warning.html', 'notifications/permission/danger.html'])
    assert.match(read(page), /role="switch" aria-checked="false" data-stays-off/, page);
  assert.doesNotMatch(read('pages/notifications/default.html'), /data-stays-off/);
});

// Traces to: L2-050
test('TM-031: an offline banner and the sidebar agree that the server cannot be reached', () => {
  const sidebar = read('notifications/mail-banner/persistent.html').match(/<nav class="sidebar[\s\S]*?<\/nav>/)[0];
  assert.match(sidebar, /Can’t reach M5/);
  assert.doesNotMatch(sidebar, /On your network/);
});

// Traces to: L2-006, L2-008
test('TM-011: the Add a person and Rename fields keep the account name limits', () => {
  for (const state of ['default', 'busy', 'invalid', 'failed']) {
    const add = read(`dialogs/add-person/${state}.html`);
    assert.match(add, /id="name"[^>]*maxlength="100"/, 'add ' + state);
    assert.match(add, /id="address"[^>]*maxlength="64"/, 'add ' + state);
    assert.match(read(`dialogs/rename/${state}.html`), /id="name"[^>]*maxlength="100"/, 'rename ' + state);
  }
});
