// Expand each example once at authoring time. Opening a mock needs no JS or server.
import { mkdirSync, writeFileSync } from 'node:fs';
import { examples, screens, pathFor } from './catalog.mjs';
import { I, href, link } from './templates/ui.mjs';
import { entry, settings } from './templates/pages.mjs';
import { mailbox, sidebar, topbar, VIEWS } from './templates/mail.mjs';
import { dialog } from './templates/dialogs.mjs';
import { notifications, updates, toast } from './templates/notifications.mjs';

const notes = {
  loading: 'Skeletons appear after 150 ms. Refresh keeps the previous mail visible.',
  arrive: 'New mail appears at the top. Scrolling keeps your place.',
  swipe: 'Swipe past 35% to archive or bin. A shorter swipe springs back.',
  offline: 'Reading remains available. Draft changes wait for reconnection.',
  busy: 'Submitting again is disabled. Close returns to the example behind this dialog.',
  submitting: 'Fields stay locked while M5 saves the change.',
  long: 'Scrolling near the end loads the next page.',
  invalid: 'The summary links to the field that needs attention.',
  stacked: 'Three examples show spacing and dismissal order. The app shows one update at a time.',
};

function review({ title, id, state, states, kind }) {
  const note = notes[state] || (id === 'mail-toast'
    ? 'Held for review. Undo send normally lasts ten seconds. Failures stay until dismissed.'
    : kind === 'dialog' ? 'Tab stays within the dialog. F6 reaches the review controls. Escape returns to the parent page.' : '');
  return `<nav class="mock-bar" aria-label="Mock navigation">
  <a class="mock-bar__home" href="../../index.html" aria-label="All mocks" title="All mocks">${I('house')}</a>
  <span class="mock-bar__screen">${title}</span>
  <ul class="mock-bar__states">
    ${states.map((s) => `<li><a href="${s}.html"${s === state ? ' aria-current="page"' : ''}>${s}</a></li>`).join('\n    ')}
  </ul>
  ${note ? `<details><summary aria-label="Review note">Note</summary><p class="mock-note">${note}</p></details>` : ''}
  <button type="button" data-theme-toggle aria-pressed="false">Dark</button>
  <button type="button" data-chrome-toggle aria-label="Hide mock controls">×</button>
</nav>`;
}

function overlay(example) {
  let html = dialog(example);
  if (example.state === 'busy') html = html.replaceAll('<input ', '<input disabled ').replace('<textarea ', '<textarea readonly ');
  const target = [example.state.startsWith('reply') ? '<textarea ' : '<input [^>]*aria-invalid', '<button type="button" class="label-dialog__item"', '<input (?!disabled)', '<a class="button ', '<a class="icon-button" data-close']
    .map((prefix) => html.match(new RegExp(prefix))?.[0]).find(Boolean);
  if (!target) throw new Error('Missing focus target in ' + example.id);
  return html.replace(target, target.replace(' ', ' autofocus '));
}

function content(example) {
  const modal = example.kind === 'dialog';
  const page = example.opens_from ? screens.find((s) => s.id === example.opens_from) : example;
  const id = page.id;
  const state = example.id === 'permission' && example.state === 'success' ? 'success' : example.opens_from ? 'default' : example.state;
  // The mail shell names its skip link as L2-047 does; the pages before it have no mail to skip to.
  const skip = `<a class="skip-link" href="#main">Skip to ${id === 'setup' || id === 'signin' || state === 'unreachable' ? 'content' : 'mail'}</a>`;
  if (id === 'setup' || id === 'signin') {
    const html = entry(id,state);
    return skip + (state === 'default' ? html.replace('<input ', '<input autofocus ') : html);
  }
  if (state === 'unreachable') return skip + `<main class="unreachable" id="main" tabindex="-1">
  <h1>Can’t reach your mail server</h1>
  <p>Your mail is safe there. Check that the server computer is on and on this network.</p>
  ${link('inbox', 'Try again', 'default', 'primary')}
</main>`;
  const mail = !!VIEWS[id];
  const query = id === 'search' ? (state === 'no-results' ? 'boiler warranty' : state === 'empty' ? '' : state === 'suggest' ? 's' : 'from:sam') : state === 'suggest' ? 's' : '';
  const classes = ['app'];
  if (!mail) classes.push('app--page');
  if (id === 'conversation') classes.push('app--reading');
  // With nothing in the list there is nothing to read, so the list has the room.
  if (mail && ['empty','zero','no-results'].includes(state)) classes.push('app--solo');
  if (state === 'compact') classes.push('app--compact');
  const banner = notifications(example.id,example.state);
  let body = mail ? mailbox(id,state,banner) : settings(page,state,banner);
  // A blocked or failed permission message sits on the ordinary settings page, whose switch must not turn on (L2-052).
  if (example.id === 'permission' && ['warning', 'danger'].includes(example.state)) body = body.replace('aria-checked="false"', 'aria-checked="false" data-stays-off');
  // A banner that says the server is offline has the sidebar say so too, as the app does.
  const connection = example.id === 'mail-banner' && example.state === 'persistent' ? 'offline' : state;
  const showWrite = mail && id !== 'conversation' && state !== 'selected' && example.id !== 'compose';
  return `<div class="${classes.join(' ')}"${modal ? ' inert aria-hidden="true"' : ''}>
  ${skip}
  ${sidebar(id,connection)}
  ${topbar(state,query)}
  <main class="main" id="main" tabindex="-1">${body}</main>
  ${showWrite ? `<a class="fab" href="${href('compose')}" aria-label="Write">${I('pencil')}</a>` : ''}
</div>
${modal ? overlay(example) : ''}`;
}

function documentFor(example) {
  const { kind, id, title, state, requirements } = example;
  const label = title + ' · ' + state.replaceAll('-', ' ');
  const body = content(example)
    .replaceAll(/(nav__item--current")/g, '$1 aria-current="page"')
    .replaceAll(/<a class="icon-button([^"]*)"([^>]+)aria-label="([^"]+)">/g, '<a class="icon-button$1"$2aria-label="$3" title="$3">');
  if (body.includes('undefined')) throw new Error(label);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${label} — Tutti Mail mocks</title>
<meta name="mock:kind" content="${kind}">
<meta name="mock:screen" content="${id}">
<meta name="mock:state" content="${state}">
<meta name="mock:requirements" content="${requirements.join(' ')}">
<meta name="description" content="Tutti Mail · ${label}.">
<link rel="icon" href="../../../design/brand/favicon.svg" type="image/svg+xml">
<script src="../../assets/mock.js"></script>
<link rel="stylesheet" href="../../assets/tokens.css">
<link rel="stylesheet" href="../../assets/ui.css">
<link rel="stylesheet" href="../../assets/mock.css">
</head>
<body>
${body}
<div class="toast-region" role="status" aria-live="polite">${id === 'mail-toast' ? updates(state) : state === 'failed' && ['bin', 'spam'].includes(id) ? toast('Not everything could be deleted. M5 answered with an error.', '', '', 'danger') : state === 'arrive' ? '<span class="sr-only">New mail from Tutti</span>' : ''}</div>
<template id="feedback">${toast('', 'Undo', href('inbox'), 'success', true)}</template>
${review(example)}
</body>
</html>
`.replaceAll(/ +$/gm, '');
}

for (const example of examples) {
  const url = new URL(pathFor(example.id,example.state),import.meta.url);
  mkdirSync(new URL('.',url),{recursive:true});
  writeFileSync(url, documentFor(example));
}
console.log(`${screens.length} screens, ${examples.length} static HTML files`);
