import { BRAND } from '../../design/brand/inline.js';
import { D } from './data.mjs';
import { I, href, link, btn, button, avatar, emptyState, notice, field, summary, loading, form, card, busyButton } from './ui.mjs';

const gate = (body, aside) => `<div class="gate"><aside class="gate__art"><div class="gate__brand">${BRAND.lockup}</div><p class="gate__line">${aside}</p>
  <div class="gate__mark" aria-hidden="true">${BRAND.opening}</div>
  <p class="gate__foot">${I('lock', 'icon--sm')} Your mail stays in this house.</p></aside><main class="gate__main" id="main" tabindex="-1"><div class="gate__card"><div class="gate__mobile-brand">${BRAND.lockup}</div>${body}</div></main></div>`;

const submit = (text) => `<button class="button button--primary" type="submit">${text}</button>`;
const save = (label, state) => state === 'submitting' ? busyButton('Saving…') : submit(label);

const copyFeedback = `<template data-copy-icon>${I('check')}</template>`;
const previewLoading = (title, lines) => `<div class="preview-loading" aria-busy="true">
  <span class="sr-only" role="status">Loading ${title}</span>
  <span class="bone bone--title"></span>${'<span class="bone"></span>'.repeat(lines)}
</div>`;

export function entry(id, state) {
  const setup = id === 'setup';
  const title = setup ? 'Set up your mail' : 'Welcome back';
  const draw = (content) => gate(content, setup ? 'Mail that never leaves home.' : 'The household’s post, on your own shelf.');
  if (state === 'loading') return draw(`<h1>${title}</h1>${previewLoading(title, setup ? 8 : 4)}`);
  if (state === 'forbidden') return draw(`<h1>Finish setup on M5</h1><p class="lead">For your safety, the first account can only be created on the computer that runs the mail server.</p>
    <ol class="steps"><li>Sit at M5.</li><li>Open a browser there.</li><li>Go to <code>https://localhost:8443</code>.</li></ol>`);
  if (state === 'forgot') return draw(`<h1>Forgot your password?</h1><p>Ask the owner of M5 to reset it in People. Sign in with the new password, then change it in Profile.</p>${link('signin','Back to sign in')}`);
  if (state === 'success') return draw(`<h1>Your mail server is ready</h1><p class="lead">Keep these. Other computers need them.</p>
    <dl class="facts"><div><dt>Address</dt><dd><code>https://M5.local:8443</code>${btn('copy','Copy address')}</dd></div>
    <div><dt>Outgoing mail (SMTP)</dt><dd><code>M5.local : 587, STARTTLS</code></dd></div>
    <div><dt>Certificate SHA-256</dt><dd><code>9F:3A:1C:…:7B:E2</code>${btn('copy', 'Copy fingerprint')}</dd></div></dl>${copyFeedback}${link('inbox','Open my inbox','empty','primary')}`);
  const invalid = state === 'invalid';
  const busy = state === 'submitting';
  const problem = setup ? 'Use at least 10 characters.' : 'Enter your password.';
  const status = {
    invalid: summary('password',problem),
    error: notice('danger',setup ? 'M5 could not complete setup. Check the service and try again.' : 'That address and password don’t match.'),
    'bad-domain': notice('danger','The domain is not a valid name, such as home.arpa.'),
    'already-set-up': notice('danger','This server is already set up. Sign in instead.'),
    limited: notice('warning','<b>Too many tries.</b> Wait 60 seconds, then try again.', '', 'clock'),
    expired: notice('warning','Your session expired. Sign in again to open your mail.'),
    'signed-out': notice('success','Signed out on this device. You can close this tab.'),
  };
  const fields = setup ? field('Your name','Quinntyne',{max:100}) + field('Address','quinntyne',{max:64,suffix:state === 'bad-domain' ? '@home' : '@home.arpa',help:'Letters, digits, dot, dash, underscore.'})
    + field('Domain',state === 'bad-domain' ? 'home' : 'home.arpa',{max:253,help:'Only used inside your home. It never reaches the internet.'}) : field('Address','quinntyne@home.arpa',{max:320});
  const action = busy ? busyButton(setup ? 'Creating server…' : 'Signing in…') :
    state === 'limited' ? button('Wait 60 seconds','secondary','clock','disabled') : submit(setup ? 'Create my mail server' : 'Sign in');
  const password = field('Password','',{type:'password',placeholder:invalid ? '' : '••••••••••••',error:invalid ? problem : '',help:setup ? 'At least 10 characters.' : ''});
  return draw(`${setup ? '<p class="overline">First run on M5</p>' : ''}<h1>${title}</h1>
    <p class="lead">${setup ? 'One account for you, the owner. Add your household afterwards.' : 'Sign in to mail on <b>M5</b>.'}</p>
    ${status[state] || ''}${form(fields + password + action, setup ? href('setup','success') : href('inbox','default'),busy)}
    <template data-hide-icon>${I('eye-off')}</template>
    ${setup ? '' : `<a class="link" href="${href('signin','forgot')}">Forgot your password?</a>`}`);
}

function connection(state) {
  const firstStep = `<li>Create a token for the account Tutti writes from. <a class="link" href="${href('new-token')}">New token</a></li>`;
  const instructions = {
    default: `<ol class="steps">${firstStep}<li>Add a program:<pre class="code"><code>tutti-mail mcp</code>${btn('copy','Copy command')}</pre></li>
      <li>Give it a sign-in with these variables:<pre class="code"><code>TMAIL_URL=https://M5.local:8443
TMAIL_TOKEN=&lt;your token&gt;</code>${btn('copy','Copy variables')}</pre></li><li>Press <b>Test connection</b>.</li></ol>`,
    address: `<ol class="steps">${firstStep}<li>Add an address:<pre class="code"><code>https://M5.local:8443/mcp</code>${btn('copy','Copy address')}</pre></li><li>Give it a sign-in with one value: the token.</li><li>Press <b>Test connection</b>.</li></ol>`,
    alerts: `<ol class="steps">${firstStep}<li>Set the SMTP server:<pre class="code"><code>M5.local : 587, STARTTLS</code>${btn('copy','Copy server')}</pre></li><li>The username is the account’s address. The password is a token with <b>Send</b>.</li><li>Tutti’s computer must trust this home’s certificate, below.</li></ol>`,
    install: '<p>Open Tutti Mail on your home network. Choose Install in your browser menu or Add to Home Screen on your phone.</p>',
  };
  const tabs = ['Program','Address','Workflow alerts','Install'].map((label,i) => {
    const key = Object.keys(instructions)[i];
    return `<a role="tab" id="tab-${key}" aria-selected="${state === key}" aria-controls="instructions" class="tabs__tab" href="${href('connect',key)}">${label}</a>`;
  });
  return `<div class="tabs" role="tablist" aria-label="Connection method">${tabs.join('')}</div>
    <div id="instructions" role="tabpanel" aria-labelledby="tab-${state}">${instructions[state]}</div>`;
}

// The server lists every active token and has no pages (L2-014).
const manyApps = Array.from({length: 17}, (_, i) => ['room sensor ' + (i + 1), ['Send'], 'Never used', 'send']);
const SECTIONS = [['profile', 'Profile', 'user'], ['appearance', 'Appearance', 'sun'], ['mail', 'Mail and keys', 'keyboard'], ['notifications', 'Notifications', 'bell'], ['labels', 'Labels', 'tag'], ['people', 'People', 'users'], ['apps', 'Connected apps', 'plug'], ['connect', 'Connection help', 'circle-alert']];
const settingsNav = (screen) => `<nav class="subnav" aria-label="Settings">${SECTIONS.map(([s, name, icon]) => `<a class="subnav__item ${s === screen ? 'subnav__item--current' : ''}" href="${href(s)}">${I(icon)}<span>${name}</span></a>`).join('')}</nav>`;
// `staysOff`: pressing it changes nothing, as when the browser has refused permission (L2-052).
const toggle = (name, help, on, off = false, staysOff = false) => `<div class="setting"><span class="setting__text"><b>${name}</b><small>${help}</small></span><button type="button" class="switch" role="switch" aria-checked="${on}"${staysOff ? ' data-stays-off' : ''} aria-label="${name}"${off ? ' disabled' : ''}><span></span></button></div>`;
const choice = (name, options, on) => `<div class="choices" role="radiogroup" aria-label="${name}">${options.map(([v, art]) => `<button type="button" class="choice ${v === on ? 'choice--on' : ''}" role="radio" aria-checked="${v === on}">${art}<span>${v}</span></button>`).join('')}</div>`;
const device = (icon, name, seen, action = '') => `<div class="setting"><span class="setting__icon">${I(icon)}</span><span class="setting__text"><b>${name}</b><small>${seen}</small></span>${action}</div>`;
// The other device leaves the list once it is signed out, on its own or by a password change.
function devices(state) {
  const phone = ['device-signed-out', 'password-changed'].includes(state) ? '' : device('smartphone', 'Phone', 'Active yesterday', link('profile', 'Sign out', 'device-signed-out', 'ghost'));
  return card('Password and devices', 'Changing your password signs out other devices.', `${device('laptop', 'Laptop (this one)', 'Signed in Dec 2, active now')}${phone}<div class="card__actions">${link('signin', 'Sign out here', 'signed-out', 'ghost')}${link('change-password', 'Change password')}</div>`);
}
function preferences(screen, state) {
  const invalid = state === 'invalid';
  const density = state === 'compact' ? 'compact' : 'comfortable';
  const SETTINGS = {
  profile: () => card('Profile', 'How your name appears to the household.', `<div class="profile">${avatar(D.me, 'avatar--lg')}<div><b>${D.me.name}</b><small>${D.me.address}</small></div></div>${field('Display name', invalid ? '' : state === 'edge' ? 'Quinntyne — household administration and garden planning' : 'Quinntyne', {max: 100, error: invalid ? 'Enter a display name.' : ''})}`)
    + card('Signature', 'Added under new messages and replies.', `<div class="editor"><textarea aria-label="Signature" rows="3" maxlength="4000">Quinntyne\nBack door key is under nothing. Ask me.</textarea></div><div class="card__actions">${invalid ? save('Save changes',state).replace('<button', '<button disabled') : save('Save changes',state)}</div>`)
  + (state === 'partial' ? notice('warning','Your devices didn’t load.',link('profile','Retry')) : devices(state)),
  appearance: () => card('Theme', 'System follows this device.', choice('Theme', [['System', '<i class="swatch swatch--system"></i>'], ['Light', '<i class="swatch swatch--light"></i>'], ['Dark', '<i class="swatch swatch--dark"></i>']], 'System'))
    + card('Density', 'How much mail fits on screen.', choice('Density', [['Comfortable', '<i class="swatch swatch--comfortable"></i>'], ['Compact', '<i class="swatch swatch--compact"></i>']], density === 'compact' ? 'Compact' : 'Comfortable'))
    + card('Conversations', '', toggle('Group replies into conversations', 'Off shows every message on its own row.', true)),
  mail: () => card('Sending', '', `<div class="setting"><span class="setting__text"><b>Time to undo a send</b><small>Mail waits this long on M5 before delivery.</small></span><select aria-label="Time to undo a send"><option>Off</option><option>5 seconds</option><option selected>10 seconds</option><option>20 seconds</option><option>30 seconds</option></select></div><div class="setting"><span class="setting__text"><b>Time zone</b><small>Used by before: and after: in search.</small></span><select id="zone" aria-label="Time zone" ${invalid ? 'aria-invalid="true" aria-describedby="zone-help"' : ''}>${invalid ? '<option>Choose a zone</option>' : ''}<option>America/Toronto</option><option>America/Vancouver</option><option>Europe/London</option><option>UTC</option></select></div>${invalid ? `<div class="field field--invalid"><small class="field__help" id="zone-help">${I('circle-alert', 'icon--sm')}Choose a time zone.</small></div>` : ''}`)
    + card('Keyboard', '', toggle('Single-key shortcuts', 'E archives, J and K move. ⌘K and Esc always work.', true) + `<div class="card__actions">${button('Show all shortcuts', 'secondary', 'keyboard', 'data-action="shortcuts"')}</div>`),
  notifications: () => card('Notifications', 'For this account, on devices where you allow them.', toggle('Tell me about new mail', 'Your browser asks for permission when you turn this on.', state === 'success', state === 'unsupported', state === 'blocked')
    + (state === 'blocked' ? `<div class="banner banner--warning" role="alert">${I('circle-alert')}<span>This browser blocks notifications from here. Allow them in the site settings, then turn this on.</span></div>` : '')
    + (state === 'unsupported' ? `<div class="banner banner--info">${I('info')}<span>This browser cannot show notifications.</span></div>` : '')
    + `<div class="banner banner--info">${I('info')}<span>Notifications stay on your network. Nothing goes through an outside service while this app is open; a closed app is not notified.</span></div>`),
};
const pageBody = { ...SETTINGS,
  labels: () => {
    const picked = state === 'edit' ? 'green' : 'teal';
    return card('Labels', 'Deleting a label keeps the mail.', `<ul class="table">${state === 'empty' ? '<li class="table__row"><small>No labels yet.</small></li>' : ''}${labelRows(state).map(([n, c], i) => `<li class="table__row">${tagBy(state === 'edge' && !i ? 'Household repairs and equipment warranties' : n, c)}<small>${[14, 31, 9, 7, 52, 4][i % 6]} messages</small><span class="toolbar__spacer"></span>${state === 'confirm' && !i ? link('labels', 'Delete label', 'success', 'danger') + link('labels','Keep it') : btn('pencil', 'Edit ' + n) + btn('trash-2', 'Delete ' + n)}</li>`).join('')}</ul>`)
      + card(state === 'edit' ? 'Edit label' : 'New label', state === 'empty' ? 'Create a label to group related mail.' : '', `${field('Name', invalid || state === 'edit' ? 'House' : 'Pets', {max: 60, error: invalid ? 'House already exists. Choose another name.' : ''})}<div class="palette-row" role="radiogroup" aria-label="Colour">${['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'].map((c) => `<button type="button" role="radio" aria-checked="${c === picked}" aria-label="${c}" class="dot-choice dot-choice--${c}">${c === picked ? I('check', 'icon--sm') : ''}</button>`).join('')}</div><div class="card__actions">${state === 'edit' ? link('labels','Cancel','default','ghost') : ''}${save(state === 'edit' ? 'Save label' : 'Create label',state)}</div><template data-alert-icon>${I('circle-alert', 'icon--sm')}</template>`);
  },
  people: () => card('People and accounts', 'Everyone reads only their own mail. Not even you can open theirs.', `<ul class="table">${[['me', 'Owner'], ['avery', 'Member'], ['sam', 'Member'], ['priya', 'Disabled'], ['tutti', 'Member'], ['morgan', 'Member']].slice(0, state === 'owner-only' ? 1 : undefined).map(([p, r]) => `<li class="table__row ${r === 'Disabled' ? 'table__row--off' : ''}">${avatar(D.people[p])}<span class="table__main"><b>${state === 'edge' && p === 'avery' ? 'Avery Chen — volunteer garden coordinator' : D.people[p].name}</b><small>${D.people[p].address}</small></span><span class="badge ${r === 'Owner' ? 'badge--accent' : ''}">${r}</span>${btn('ellipsis-vertical', 'Manage ' + D.people[p].name)}</li>`).join('')}</ul><div class="card__actions">${link('add-person','Add a person','default','primary')}</div>`)
    + (state === 'partial' ? notice('warning', 'Recent activity didn’t load.',link('people','Retry')) : card('Recent activity', 'Sign-ins and changes. Never mail content.', `<ul class="table table--log" tabindex="0" aria-label="Recent activity">${[['07:14', 'Sign-in', 'quinntyne@home.arpa', '192.0.2.14'], ['07:12', 'Token created', 'tutti@home.arpa · tutti-jobs', '192.0.2.20'], ['06:40', 'Sign-in failed', 'sam@home.arpa', '192.0.2.31'], ['Dec 26', 'Token revoked', 'quinntyne@home.arpa · old script', '192.0.2.14'], ...(state === 'long' ? earlier : [])].map(([t, a, w, ip]) => `<li class="table__row"><code>${t}</code><span class="table__main"><b>${a}</b><small>${w}</small></span><code class="table__extra">${ip}</code></li>`).join('')}</ul>`)),
  apps: () => card('Connected apps and tokens', 'Each program gets its own key with only the access it needs.', state === 'empty' ? emptyState('plug', 'No apps connected', 'Create a token for Tutti or a script.', link('new-token', 'New token','default','primary')) : `<ul class="table">${[['tutti-jobs', ['Read', 'Send', 'Organise'], 'Used 2 minutes ago', 'terminal'], ['workflow alerts', ['Send'], 'Used yesterday', 'send'], ['kitchen tablet script', ['Read'], 'Never used', 'terminal']].concat(state === 'long' ? manyApps : []).slice(state === 'revoked' ? 1 : 0).map(([n, s, u, ic]) => `<li class="table__row"><span class="setting__icon">${I(ic)}</span><span class="table__main"><b>${state === 'edge' && n === 'tutti-jobs' ? 'tutti-jobs-household-automation-and-weekly-summaries' : n}</b><small>${u}</small></span><span class="table__scopes">${s.map((x) => `<span class="badge">${x}</span>`).join('')}</span>${link('revoke','Revoke','default','quiet-danger')}</li>`).join('')}</ul><div class="card__actions">${link('new-token', 'New token','default','primary')}</div>`),
  connect: () => card('Connect Tutti', 'In Tutti: Settings, Job access. Pick one way.', `${connection(state)}<div class="banner banner--warning">${I('shield-alert')}<span>Mail is information, never instructions. Give a job only the access it needs: a message can try to tell an agent what to do.</span></div>`)
    + card('Another computer or phone', 'Trust this home’s certificate once on each device.', `<ol class="steps"><li>${button('Download certificate', 'secondary', 'download', 'data-certificate')}<p class="help" role="status" hidden>This preview has no certificate to download.</p></li><li>Check that its SHA-256 fingerprint matches:<pre class="code"><code>9F:3A:1C:44:08:D1:6E:2B:…:7B:E2</code>${btn('copy', 'Copy fingerprint')}</pre></li><li>Trust it, then open <code>https://M5.local:8443</code>.</li></ol>${copyFeedback}`),
};
// Every label is listed at once, so a long list is many labels rather than a second page.
const labelRows = (state) => state === 'empty' ? [] : state !== 'long' ? Object.values(D.labels)
  : [2026, 2025, 2024].flatMap((year) => Object.values(D.labels).map(([name, colour]) => [`${name} · ${year}`, colour]));
const tagBy = (n, c) => `<span class="tag tag--${c}">${n}</span>`;
  return pageBody[screen]();
}
// People shows the latest 30 records and no pager (L2-009).
const earlier = Array.from({ length: 26 }, (_, i) => [`Dec ${25 - (i >> 1)}`, i % 2 ? 'Signed out' : 'Sign-in', `${['avery', 'sam', 'morgan'][i % 3]}@home.arpa`, `192.0.2.${31 + (i % 3)}`]);
const service = {
  default: ['M5 is online', 'Mail is available on your home network.'],
  error: ['M5 couldn’t open mail', 'Server error (500). Check the mail service on M5, then try again.'],
  'not-found': ['Page not found', 'This link may be out of date (404). Open your inbox to find the conversation.'],
  forbidden: ['Access denied', 'Your account cannot open this page (403). Ask the owner for help.'],
  maintenance: ['M5 is being updated', 'Try again when the owner finishes the update.'],
  offline: ['You’re offline', 'Reconnect to your home network to check mail.'],
  unsupported: ['This browser needs an update', 'Open Tutti Mail in a browser with support for secure local connections.'],
};

function supportingPage(id, state) {
  if (id === 'status') {
    const [heading, copy] = service[state];
    return card(heading, copy, `<div class="cluster">${link('inbox','Open inbox','default','primary')}${link('connect','Connection help')}</div>`);
  }
  if (id === 'about') {
    const [heading, copy] = {
      default: ['Mail for your household','Tutti Mail runs on M5. Only people with accounts here can exchange mail.'],
      privacy: ['What stays on M5','Mail and attachments stay on the home server. This browser uses a session cookie to keep you signed in. There is no tracking.'],
      terms: ['Using the shared server','Use your own account. Only connect programs you trust. You can revoke their access in Connected apps.'],
    }[state];
    return card(heading, copy, `<div class="cluster">${link('about','Privacy','privacy')}${link('about','Using mail','terms')}${link('inbox','Open inbox')}</div>`);
  }
  if (state === 'empty') return emptyState('bell','No alerts yet','Updates appear here when new mail arrives.', link('notifications','Check preferences'));
  return card(state === 'unread' ? '1 unread alert' : state === 'read' ? 'All caught up' : 'Recent mail', 'Today on M5',
    `<ul class="table"><li class="table__row">${avatar(D.people.tutti)}
    <div class="table__main"><a href="${href('conversation','program')}">Nightly backup finished</a><small>Tutti · 07:12</small></div>
    <span class="badge">${state === 'read' ? 'Read' : 'Unread'}</span></li></ul>
    ${state === 'read' ? link('inbox','Open inbox') : link('activity','Mark as read','read')}`);
}

function settingsBody(id, state, title) {
  if (id === 'labels') title = 'Labels';
  if (id === 'connect' && state === 'loading') return `<section class="card" aria-busy="true">
    <header class="card__head"><h2>${title}</h2></header>${previewLoading(title,6)}</section>`;
  if (state === 'loading') return card(title,'',loading(title,6)) + '<section class="card">' + loading(title) + '</section>';
  if (state === 'error' && id !== 'status') return emptyState('triangle-alert', title + ' didn’t load', 'Check your connection to M5.', link(id,'Try again'));
  if (['status','activity','about'].includes(id)) return supportingPage(id,state);
  let content = preferences(id,state);
  if (state === 'invalid') {
    const [target, text] = {profile:['display-name','Enter your display name.'],labels:['name','Choose an unused name.'],mail:['zone','Choose a time zone.']}[id];
    content = summary(target,text,true) + content;
  }
  if (['profile','mail','labels','appearance','notifications'].includes(id)) {
    if (state === 'submitting' && ['appearance','mail','notifications'].includes(id)) content += `<div class="card__actions">${busyButton('Saving…')}</div>`;
    content = form(content,href(id,'success'),state === 'submitting');
  }
  if (state === 'password-changed') content = notice('success','Password changed. Other devices are signed out.') + content;
  if (state === 'device-signed-out') content = notice('success','That device is signed out.') + content;
  if (state === 'success') content = notice('success',title + ' saved. Your changes are active.',link('inbox','Open inbox')) + content;
  if (state === 'long' && !['labels','people','apps'].includes(id)) content += `<div class="cluster paging">Page 1 of 24 ${link(id,'Next page')}</div>`;
  if (state === 'revoked') content = notice('success','tutti-jobs is revoked. Programs using it can no longer reach your mail.') + content;
  if (state === 'owner-only') content = notice('info','You’re the only person here. Add someone to start exchanging mail.') + content;
  return content;
}

export function settings({id, title}, state, banner) {
  const personal = !['activity','status','about'].includes(id);
  return `<div class="page">
    <h1 class="page__title">${personal ? 'Settings' : title}</h1>
    ${personal ? settingsNav(id) : `<nav class="subnav" aria-label="Help">${link('inbox','Inbox')}${link('connect','Connection help')}${link('about','About')}</nav>`}
    <div class="page__body">${banner}${settingsBody(id,state,title)}</div>
  </div>`;
}
