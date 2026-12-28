import { D } from './data.mjs';
import { I, href, link, btn, button, avatar, kbd, field, summary, notice, busyButton } from './ui.mjs';
import { files, sidebar } from './mail.mjs';

const KEYS = [['Move', [['Next / previous', ['J', 'K', '↓', '↑']], ['Open', ['↵']], ['Back to list', ['Esc']], ['Go to inbox', ['G', 'I']], ['Go to starred', ['G', 'S']], ['Go to sent', ['G', 'T']], ['Go to drafts', ['G', 'D']], ['Go to all mail', ['G', 'A']]]],
  ['Act', [['Archive', ['E']], ['Bin', ['#']], ['Report spam', ['!']], ['Read / unread', ['U']], ['Star', ['S']], ['Label', ['L']], ['Select', ['X']], ['Undo', ['Z']]]],
  ['Write and find', [['Write', ['C']], ['Reply', ['R']], ['Reply all', ['A']], ['Forward', ['F']], ['Send', ['⌘', '↵']], ['Attach a file', ['⇧', '⌘', 'A']], ['Search', ['/']], ['Command palette', ['⌘', 'K']], ['This sheet', ['?']]]]];
const keysTable = () => `<div class="keys">${KEYS.map(([h, items]) => `<section><h3>${h}</h3><dl>${items.map(([n, k]) => `<div><dt>${n}</dt><dd>${k.map(kbd).join('')}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;

const close = (parent) => `<a class="icon-button" data-close href="${href(parent)}" aria-label="Close" title="Close (Esc)">${I('x')}</a>`;
const submit = (label, danger = false) => `<button type="submit" class="button button--${danger ? 'danger' : 'primary'}">${label}</button>`;

function compose(state) {
  const full = state === 'full';
  const busy = state === 'busy';
  const min = state === 'minimised';
  const invalid = ['invalid','unknown-recipient','missing-recipient'].includes(state);
  // A refused address stays in To as a chip; the banner above Send names it.
  const refused = state === 'invalid' ? '<b>friend@example.com is outside your home.</b> This server only sends to addresses ending in @home.arpa. Remove it to send.' :
    state === 'unknown-recipient' ? 'No one on M5 uses casey@home.arpa. Check the spelling.' : 'Enter at least one recipient.';
  const notices = {
    recovered: notice('info','Draft recovered on this device. Attach your files again before sending.'),
    'forward-failed': notice('warning','One attachment couldn’t be copied.',link('compose','Retry','forward')),
    failed: notice('danger', 'M5 didn’t accept the message. Check the address and retry. Your draft is safe.'),
    conflict: notice('danger','This draft was changed on another device.',link('compose','Keep mine as a new draft') + link('compose','Load the other')),
    offline: notice('warning','Offline. Reconnect to save this draft on M5.',link('compose','Retry')),
    attach: notice('info','Wait for the files to finish uploading.'),
    'upload-failed': notice('danger','energy-use-2026.csv didn’t upload. Remove the file that didn’t upload, or add it again.',link('compose','Remove file')),
    'too-large': notice('danger','family-videos.zip is too large. A message is at most 25 MiB with its files, so it was not added.'),
  };
  const forwarding = state.startsWith('forward');
  const replying = state.startsWith('reply');
  const blank = state === 'new';
  const person = (p, cls = '', name = p.name, mark = '') => `<span class="person${cls}"${mark}>${avatar(p, 'avatar--xs')}<span class="person__name">${name}</span>${btn('x', 'Remove ' + name.split(' ')[0])}</span>`;
  const to = {
    invalid: () => person({name:'friend@example.com', tone:'grey'}, ' person--outside', 'friend@example.com', ' data-refused'),
    'unknown-recipient': () => person({name:'casey@home.arpa', tone:'grey'}, '', 'casey@home.arpa', ' data-refused'),
    'reply-all': () => person(D.people.sam) + person(D.people.avery),
  }[state]?.() ?? (['forward','forward-failed','suggest','missing-recipient','new'].includes(state) ? '' : person(D.people.sam));
  const copies = state === 'copies';
  const recipient = state === 'suggest' ? 'sa' : '';
  const subject = blank ? '' : (replying ? 'Re: ' : forwarding ? 'Fwd: ' : '') +
    ((replying || forwarding) ? 'Furnace filter and the thermostat schedule' : 'Thermostat: weekends are perfect');
  const status = blank ? '' : {saving:'Saving…',offline:'Local draft',conflict:'Two versions',busy:'Sending…'}[state] || 'Draft saved';
  const message = blank ? '\n\nQuinntyne' : forwarding ? `

Quinntyne

---------- Forwarded message ----------
From: Sam Okafor <sam@home.arpa>
Date: 27 December 2026, 06:05
Subject: Furnace filter and the thermostat schedule
To: quinntyne@home.arpa, avery@home.arpa

I swapped the filter and attached the new schedule. Weekends start an hour later now.` : `Thank you for doing the filter.

The later start is great. Could we try 19° at night for a week?

Quinntyne`;
  const title = forwarding ? 'Forward' : { reply:'Reply', 'reply-all':'Reply all' }[state] || 'New message';
  const upload = forwarding || ['attach','attached','upload-failed','too-large'].includes(state);
  return `<section class="composer${full ? ' composer--full' : ''}${min ? ' composer--min' : ''}" role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="description">
    <header class="composer__head"><h2 id="dialog-title">${min ? `<a href="${href('compose')}">${title}</a>` : title}</h2><span class="composer__saved" id="description" role="status">${status === 'Draft saved' ? I('check','icon--sm') : ''}${status}</span>
    ${min ? `<a class="icon-button composer__minimise" href="${href('compose')}" aria-label="Show" title="Show">${I('minus')}</a>` : btn('minus','Minimise')}
    <a class="icon-button composer__size" href="${href('compose',full ? 'default' : 'full')}" aria-label="${full ? 'Exit full screen' : 'Full screen'}">${I(full ? 'minimize-2' : 'maximize-2')}</a>
    ${close('inbox')}</header>
    ${min ? '' : `<form class="composer__sheet" action="${href('mail-toast','with-action')}" novalidate>
      <div class="composer__field${state === 'suggest' ? ' recipients' : ''}"><label for="to">To <span class="sr-only">(required)</span></label>
        ${to}
        <input id="to" value="${recipient}" aria-required="true"${invalid ? ' aria-invalid="true" aria-describedby="to-help"' : ''}>
        ${copies ? '' : `<a class="link" href="${href('compose','copies')}">Cc Bcc</a>`}
        ${state === 'suggest' ? `<div class="suggest recipients__suggest" role="listbox" aria-label="Suggestions for To"><a class="suggest__item suggest__item--active" role="option" aria-selected="true" href="${href('compose')}">${avatar(D.people.sam, 'avatar--sm')}<span>Sam Okafor</span><small>sam@home.arpa</small></a></div>` : ''}</div>
      ${copies ? `<div class="composer__field"><label for="cc">Cc</label>${person(D.people.avery)}<input id="cc"></div><div class="composer__field"><label for="bcc">Bcc</label><input id="bcc"></div>` : ''}
      <div class="composer__field"><label for="subject">Subject</label><input id="subject" maxlength="998" value="${subject}"></div>
      <textarea class="composer__body" aria-label="Message">${state === 'scroll' ? message + '\n\n' + D.mail.map((m) => m[2]+'\n'+m[3]).join('\n\n') : message}</textarea>
      ${state === 'inline-image' ? '<img class="inline-picture" src="../../../design/brand/mark.svg" alt="Tutti Mail envelope">' : ''}
      ${upload ? files(true,state, state === 'forward-failed' ? D.files.slice(0,-1) : D.files) : ''}
      ${notices[state] || ''}
      <div class="banner banner--danger" role="alert" id="to-help"${invalid ? '' : ' hidden'}>${I('circle-alert')}<span>${invalid ? refused : ''}</span></div>
      ${state === 'link' ? '<div class="composer__field"><label for="url">Link</label><input id="url" value="https://example.org/schedule"><button class="button button--secondary" type="button">Add link</button></div>' : ''}
      <footer class="composer__foot">
        ${busy ? busyButton('Sending…') : ['offline','attach','conflict','upload-failed'].includes(state) ? button('Send','primary','send','disabled') : `<button type="submit" class="button button--primary"><span>${state === 'failed' ? 'Retry send' : 'Send'}</span>${I('send')}</button>`}
        ${btn('bold','Bold')}${btn('italic','Italic')}${btn('underline','Underline')}${btn('list','List')}${btn('list-ordered','Numbered list')}${btn('link','Link')}${btn('image','Insert image')}${btn('paperclip','Attach files')}
        <span class="toolbar__spacer"></span>${btn('trash-2','Discard draft')}
      </footer>
    </form>`}
    ${state === 'drop' ? `<div class="drop">${I('upload','icon--lg')}<b>Drop to attach</b><small>Up to 25 MiB for each message</small></div>` : ''}
  </section>`;
}

const decisions = {
    disable: ['Disable Morgan Lee?', 'Morgan will be signed out. Mail stays on M5 until you enable the account again.', 'Disable account','people'],
  signout: ['Sign out here?', 'You will need your password to open mail on this device.', 'Sign out','signin','signed-out'],
};

// The server answers 422 and ends no session (L2-012).
// The owner cannot be disabled or deleted, and resets only other people's passwords (L2-007).
const menus = {
  default: ['Morgan Lee', ['rename','reset-password','disable','delete-account']],
  owner: ['Quinntyne', ['rename']],
  disabled: ['Priya Raman', ['rename','reset-password','enable','delete-account']],
};
const entries = {
  rename: ['rename','pencil','Rename'], 'reset-password': ['reset-password','key-round','Reset password'],
  // Disabling and enabling happen at once.
  disable: ['people','ban','Disable'], enable: ['people','check','Enable'],
  'delete-account': ['delete-account','trash-2','Delete account'],
};

const WRONG_PASSWORD = 'The current password is not right.';

const edits = {
  'add-person': ['Add person','Create a local account for Casey.','address','This address is in use. Choose another one.'],
  rename: ['Rename','Change how Morgan appears in the household.','name','Enter a display name.'],
  'change-password': ['Change password','Changing your password signs out other devices.','new-password','Use at least 10 characters.'],
  'reset-password': ['Reset password','Give Morgan the new password in person.','password','Use at least 10 characters.'],
  'new-token': ['Create token','Choose a name and access for the program.','name','Enter a name for this program.'],
};

function fields(id, state, error) {
  const invalid = state === 'invalid';
  const password = field('New password','',{type:'password',max:256,help:'At least 10 characters.',error});
  const told = (label) => field(label,'',{type:'password',max:256,help:'At least 10 characters. Tell them, and they can change it.',error: label === 'Password' && id === 'reset-password' ? error : ''});
  switch (id) {
    case 'add-person':
      return field('Name','Casey Park',{max:100}) + field('Address',invalid ? 'avery' : 'casey',{max:64,suffix:'@home.arpa',help:'Start with a lowercase letter or digit. Then use a–z, 0–9, dot, dash or underscore.',error}) +
        told('Password');
    case 'rename': return field('Name',invalid ? '' : 'Morgan Lee',{max:100,error});
    case 'change-password': {
      const both = field('Current password','',{type:'password', max:256, error: state === 'wrong-password' ? WRONG_PASSWORD : ''}) + password;
      return state === 'busy' ? `<fieldset class="stack" disabled>${both}</fieldset>` : both;
    }
    case 'reset-password': return told('Password') + (invalid ? button('Use example password','secondary','','data-example-password') : '');
    case 'new-token':
      return field('Name',invalid ? '' : 'tutti-jobs',{max:60,error,help:'Shown on mail this program sends.'}) +
        `<fieldset class="checks"><legend>Access</legend>${[['Read','mail.read','List, search and read this account’s mail'],['Send','mail.send','Send mail as this account'],['Organise','mail.modify','Label, archive, mark read, manage drafts']].map(([name,scope,help],i) =>
          `<label class="check"><input type="checkbox" id="access-${i}"${state === 'no-access' ? ' aria-invalid="true" aria-describedby="access-help"' : i < 2 ? ' checked' : ''}><span><b>${name}</b> <code>${scope}</code><small>${help}</small></span></label>`).join('')}${state === 'no-access' ? '<small id="access-help">Choose at least one permission.</small>' : ''}</fieldset>`;
  }
}

/** Each tick applies at once. A mixed box means only some of the selection has the label. */
function labelList(state) {
  const names = state === 'empty' ? [] : Object.values(D.labels);
  if (state === 'scroll') for (const year of [2025,2024,2023,2022]) names.push(...Object.values(D.labels).map(([name, colour]) => [name + ' · ' + year, colour]));
  const items = names.map(([name, colour], i) => {
    const checked = i === 0 ? 'true' : i === 3 ? 'mixed' : 'false';
    const icon = { true: 'square-check-big', mixed: 'square-minus', false: 'square' }[checked];
    return `<button type="button" class="label-dialog__item" role="checkbox" aria-checked="${checked}">${I(icon)}<span class="tag tag--${colour}">${name}</span></button>`;
  });
  return names.length ? `<div class="label-dialog__list" role="group" aria-label="Labels">${items.join('')}</div>` : '<p class="help">You have no labels yet.</p>';
}

const item = (screen, icon, text, state = 'default') => `<a class="suggest__item" href="${href(screen, state)}">${I(icon)}${text}</a>`;
const action = (icon, text, extra = '') => `<button type="button" class="suggest__item"${extra}>${I(icon)}${text}</button>`;

function panel(id,state) {
  if (id === 'drawer') return sidebar('inbox','default',true);
  if (id === 'shortcuts') return keysTable() + '<p class="help">On Windows, use Ctrl for ⌘. Single-key shortcuts can be turned off in Settings.</p>';
  if (id === 'palette') {
    const none = state === 'no-results';
    const commands = [
      ['compose','pencil','Write','C'], ['mail-toast','archive','Archive this conversation','E','success'],
      ['apply-label','tag','Label','L'], ['compose','reply','Reply','R','reply'],
      ['compose','reply-all','Reply all','A','reply-all'], ['compose','forward','Forward','F','forward'],
      ['inbox','inbox','Go to Inbox','G I'], ['starred','star','Go to Starred','G S'],
      ['sent','send','Go to Sent','G T'], ['drafts','file-text','Go to Drafts','G D'],
      ['archive','archive','Go to All mail (archive)','G A'], ['spam','shield-alert','Go to Spam'],
      ['bin','trash-2','Go to Bin'], ['profile','settings','Settings'], ['shortcuts','keyboard','Keyboard shortcuts','?'],
    ];
    const query = none ? 'cabin keys' : 'arch';
    const option = ([page,icon,title,keys='',to]) => {
      const needs = ['mail-toast','apply-label'].includes(page) ? 'target' : page === 'compose' && to ? 'reading' : '';
      return `<a class="suggest__item"${needs ? ` data-needs="${needs}"` : ''} href="${href(page,to)}">${I(icon)}<span>${title}</span>${keys ? keys.split(' ').map(kbd).join('') : ''}</a>`;
    };
    const matches = commands.filter(([, , title]) => title.toLowerCase().includes(query));
    const empty = '<p role="status">No matching commands. Try fewer words or search mail.</p>' + link('search','Search mail','no-results');
    const search = option(['search','search','Search all mail for “arch”','↵']);
    return `<div class="palette__input">${I('command')}<input aria-label="Type a command or search" placeholder="Type a command or search" value="${query}"></div>
      <div data-results>${none ? empty : matches.map(option).join('').replace('suggest__item"', 'suggest__item suggest__item--active"') + search}</div>
      <template data-commands>${commands.map(option).join('')}</template>
      <template data-search>${search}</template><template data-empty>${empty}</template>`;
  }
  if (id === 'account-menu') return `<div class="menu__list">${menus[state][1].map((key) => item(...entries[key])).join('')}</div>`;
  if (id === 'more') return `<div class="menu__list">${item('compose','reply','Reply','reply')}${item('compose','reply-all','Reply all','reply-all')}${item('compose','forward','Forward','forward')}${action('star','Star',' data-more="star"')}${item('apply-label','tag','Label')}<a class="suggest__item" data-more="spam" href="${href('inbox','idle')}">${I('shield-alert')}Report spam</a>${action('download','Download original',' data-more="download"')}</div>`;
}

export function dialog({ id, title, state, opens_from: parent }) {
  if (id === 'compose') return compose(state);
  let description = 'Press Escape to return to mail.';
  let content = '', actions = '', destination = href(parent);
  const busy = state === 'busy';
  if (id === 'account-menu') title = 'Manage ' + menus[state][0];
  if (id === 'rename') title = 'Rename Morgan Lee';
  if (id === 'reset-password') title = 'Reset password';
  if (id === 'delete-account') {
    title = 'Delete Morgan Lee?';
    description = 'Their account and all of their mail are removed for good. This cannot be undone.';
    destination = href('people');
    actions = link(parent,'Cancel','default','ghost') + (busy ? busyButton('Working…') : submit('Delete account and mail', true));
  } else if (id === 'new-token' && state === 'success') {
    title = 'Copy your token now';
    description = 'It is shown only once. If you lose it, make a new one.';
    content = `<pre class="code code--secret"><code>tmail_••••••••••••-example-only</code>${btn('copy','Copy token')}</pre>`;
    actions = link('apps','I’ve copied it','default','primary');
  } else if (id === 'revoke') {
    // One confirmation, as in Magic Patterns and the app.
    title = 'Revoke tutti-jobs?';
    description = 'Programs using it stop working at once. Mail it already sent stays.';
    destination = href('apps','revoked');
    actions = link(parent,'Keep it','default','ghost') + (busy ? busyButton('Working…') : submit('Revoke token', true));
  } else if (decisions[id]) {
    const [question, warning, action, target, next] = decisions[id];
    const confirm = state !== 'default';
    title = confirm ? question : title;
    description = warning;
    destination = confirm ? href(target,next) : href(id,'confirm');
    actions = link(parent,'Cancel','default','ghost') + (busy ? busyButton('Working…') : submit(confirm ? action : 'Review', confirm));
  } else if (edits[id]) {
    const [action, hint, fieldId, error] = edits[id];
    description = hint;
    const invalid = state === 'invalid';
    content = (state === 'limited' ? notice('warning','Too many tries. Wait 60 seconds, then try again.') : '') + (state === 'no-access' ? summary('access-0','Choose at least one permission.') : invalid ? summary(fieldId,error) : state === 'wrong-password' ? summary('current-password', WRONG_PASSWORD) : '') + fields(id,state,invalid ? error : '');
    actions = link(parent, 'Cancel','default','ghost') + (busy ? busyButton('Saving…') : state === 'limited' ? button('Wait 60 seconds','secondary','clock','disabled') : submit(action));
    if (id === 'new-token') destination = href('new-token','success');
    if (id === 'change-password') destination = href('profile','password-changed');
  } else if (id === 'apply-label') {
    title = 'Labels';
    content = labelList(state);
    actions = link('labels','Manage labels','default','ghost');
  } else content = panel(id,state);
  if (state === 'failed') content = notice('danger', 'M5 didn’t save this change. Check the connection and try again.') + content;
  const variant = {shortcuts:'dialog--wide',drawer:'dialog--drawer',more:'dialog--menu',palette:'palette'}[id] || '';
  return `<div class="scrim"><form class="dialog ${variant}" role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby="description" action="${destination}" novalidate>
    <header class="dialog__head"><h2 id="dialog-title">${title}</h2>${close(parent)}</header>
    <div class="dialog__body stack"${id === 'shortcuts' ? ' tabindex="0" role="region" aria-label="Key bindings"' : ''}>
      <p class="${['delete-account','revoke'].includes(id) || decisions[id] || (edits[id] && !['add-person','rename','reset-password'].includes(id) && (id !== 'new-token' || state === 'success')) ? 'help' : 'sr-only'}" id="description">${description}</p>
      ${content}
    </div>
    ${actions ? `<footer class="dialog__actions">${actions}</footer>` : ''}
  </form></div>`;
}
