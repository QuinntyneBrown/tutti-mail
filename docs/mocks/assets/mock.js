/* Renders every mock screen from the URL: app.html?screen=inbox&state=…&theme=…&density=…
   This is a design mock, not app code. */
(() => {
  const q = new URLSearchParams(location.search);
  const screen = q.get('screen') || 'inbox';
  const state = q.get('state') || '';
  const theme = q.get('theme');
  const density = q.get('density') || 'comfortable';
  const D = window.DATA;

  const I = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${window.ICONS[name]}</svg>`;
  const href = (s, extra = '') => `app.html?screen=${s}${extra}${theme ? '&theme=' + theme : ''}${density !== 'comfortable' ? '&density=' + density : ''}`;
  const btn = (icon, label, extra = '') => `<button class="icon-button" type="button" aria-label="${label}" title="${label}" ${extra}>${I(icon)}</button>`;
  const button = (text, kind = 'secondary', icon = '', extra = '') => `<button class="button button--${kind}" type="button" ${extra}>${icon ? I(icon) : ''}<span>${text}</span></button>`;
  const avatar = (p, cls = '') => `<span class="avatar avatar--${p.tone} ${cls}" aria-hidden="true">${p.name.split(' ').map((w) => w[0]).join('')}</span>`;
  const tag = (id) => `<span class="tag tag--${D.labels[id][1]}">${D.labels[id][0]}</span>`;
  const viaMark = (app) => `<span class="via" title="Sent by a program with the token “${app}”"><svg class="via__glyph" viewBox="0 0 16 16" aria-hidden="true">${[[8, 2.5], [13.2, 6.3], [11.2, 12.4], [4.8, 12.4], [2.8, 6.3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9"/>`).join('')}</svg><span class="via__text">${app}</span></span>`;
  const kbd = (k) => `<kbd class="kbd">${k}</kbd>`;

  /* ---------- which mail each view shows ---------- */
  const all = D.mail.map(([id, from, subject, snippet, time, group, flags]) => ({ id, from: D.people[from], subject, snippet, time, group, labels: [], ...flags }));
  const sentRows = [
    { id: 's1', from: D.people.avery, to: 'Avery', subject: 'Re: Saturday: who is picking up the soil?', snippet: 'I have the trailer. Meet you there at two.', time: '07:20', group: 'Today', labels: ['garden'] },
    { id: 's2', from: D.people.tutti, to: 'Tutti', subject: 'Please summarise the energy log', snippet: 'The CSV from Sam is in the shared folder. A short table by month is enough.', time: 'Yesterday', group: 'Yesterday', labels: ['runs'], clip: 1 },
    { id: 's3', from: D.people.morgan, to: 'Morgan, Priya', subject: 'Lake cabin dates', snippet: 'Two options below. Which suits you?', time: 'Thu', group: 'Earlier this week', labels: ['travel'] },
  ];
  const draftRows = [
    { id: 'd1', from: D.people.priya, to: 'Priya', draft: 1, subject: 'Holiday plan for the plants', snippet: 'Water the ferns twice a week, the cactus not at all, and', time: '06:58', group: 'Today', labels: [] },
    { id: 'd2', from: D.me, to: 'No recipient', draft: 1, subject: '(no subject)', snippet: 'Groceries for Sunday: eggs, rice, limes', time: 'Wed', group: 'Earlier this week', labels: [] },
  ];
  const junk = [
    { id: 'j1', from: { name: 'Router', tone: 'grey' }, subject: 'You have been selected for a firmware prize', snippet: 'Moved here because you marked a similar message as spam.', time: 'Tue', group: 'Earlier this week', labels: [] },
  ];
  const binned = [
    { id: 'b1', from: D.people.tutti, subject: 'Test alert, please ignore', snippet: 'This checks that workflow alerts reach you.', time: 'Dec 20', group: 'Earlier', labels: [], app: 'workflow alerts' },
    { id: 'b2', from: D.people.sam, subject: 'Old Wi-Fi card for the printer', snippet: 'Replaced, nothing to keep.', time: 'Dec 9', group: 'Earlier', labels: [] },
  ];
  const VIEWS = {
    inbox: ['Inbox', all], starred: ['Starred', all.filter((m) => m.star)], sent: ['Sent', sentRows], drafts: ['Drafts', draftRows],
    archive: ['All mail', [sentRows[0], sentRows[1], sentRows[2], all[9], all[10], all[11]]], spam: ['Spam', junk], bin: ['Bin', binned],
    label: ['Garden', all.filter((m) => m.labels.includes('garden'))],
    search: ['Results', [all[2], all[6]]], bulk: ['Inbox', all], conversation: ['Inbox', all], attachments: ['Inbox', all],
    compose: ['Inbox', all], palette: ['Inbox', all], shortcuts: ['Inbox', all],
  };

  /* ---------- chrome ---------- */
  const NAV = [['inbox', 'Inbox', 'inbox', '3'], ['starred', 'Starred', 'star', ''], ['sent', 'Sent', 'send', ''], ['drafts', 'Drafts', 'file-text', '2'], ['archive', 'All mail', 'archive', ''], ['spam', 'Spam', 'shield-alert', ''], ['bin', 'Bin', 'trash-2', '']];
  const sidebar = (open) => `
  <nav class="sidebar ${open ? 'sidebar--open' : ''}" aria-label="Mailboxes">
    <a class="sidebar__brand" href="${href('inbox')}"><span class="sidebar__lockup">${window.BRAND.lockup}</span><span class="sidebar__mark">${window.BRAND.mark}</span></a>
    <a class="compose-button" href="${href('compose')}" aria-label="Write">${I('pencil')}<span class="compose-button__text">Write</span>${kbd('C')}</a>
    <ul class="nav">${NAV.map(([s, name, icon, n]) => `<li><a class="nav__item ${s === screen || (s === 'inbox' && ['conversation', 'bulk', 'compose', 'attachments', 'palette', 'shortcuts'].includes(screen)) ? 'nav__item--current' : ''}" href="${href(s)}" title="${name}">${I(icon)}<span class="nav__name">${name}</span>${n && state !== 'zero' ? `<span class="nav__count">${n}</span>` : ''}</a></li>`).join('')}</ul>
    <div class="nav__heading"><span>Labels</span><a class="icon-button icon-button--sm" href="${href('labels')}" aria-label="Manage labels">${I('sliders-horizontal')}</a></div>
    <ul class="nav nav--labels">${Object.entries(D.labels).map(([id, [name, c]]) => `<li><a class="nav__item ${screen === 'label' && id === 'garden' ? 'nav__item--current' : ''}" href="${href('label')}" title="${name}"><span class="nav__dot nav__dot--${c}"></span><span class="nav__name">${name}</span></a></li>`).join('')}</ul>
    <a class="server" href="${href('connect')}" title="Connection help">${I(state === 'offline' ? 'wifi-off' : 'house')}<span class="server__text"><b>${state === 'offline' ? 'Can’t reach M5' : 'On your network'}</b><small>M5.local</small></span></a>
  </nav>`;
  const topbar = (query = '') => `
  <header class="topbar">
    <span class="topbar__menu">${btn('menu', 'Open mailboxes', 'data-action="drawer"')}</span>
    <form class="search ${state === 'suggest' ? 'search--open' : ''}" role="search" onsubmit="return false">
      ${I('search')}<input class="search__input" type="search" aria-label="Search mail" placeholder="Search mail" value="${query}">
      ${query ? `<a class="icon-button icon-button--sm" href="${href('inbox')}" aria-label="Clear search">${I('x')}</a>` : `<button type="button" class="search__hint" data-action="palette" aria-label="Open command palette">${kbd('⌘')}${kbd('K')}</button>`}
      ${state === 'suggest' ? suggestions() : ''}
    </form>
    <div class="topbar__actions">
      <span class="topbar__wide">${btn('keyboard', 'Keyboard shortcuts', 'data-action="shortcuts"')}</span>
      <span class="topbar__wide"><a class="icon-button" href="${href('settings')}" aria-label="Settings">${I('settings')}</a></span>
      <a class="account" href="${href('settings')}" aria-label="Account: ${D.me.address}">${avatar(D.me)}</a>
    </div>
  </header>`;
  const suggestions = () => `
    <div class="suggest" role="listbox" aria-label="Suggestions">
      <div class="suggest__chips">${['from:', 'has:attachment', 'is:unread', 'label:', 'after:'].map((o) => `<span class="chip">${o}</span>`).join('')}</div>
      <p class="suggest__heading">People</p>
      <div class="suggest__item suggest__item--active" role="option" aria-selected="true">${avatar(D.people.sam, 'avatar--sm')}<span><b>Sam</b> Okafor</span><small>sam@home.arpa</small></div>
      <p class="suggest__heading">Subjects</p>
      <div class="suggest__item" role="option">${I('mail')}<span>Furnace filter and the thermostat schedule</span><small>06:05</small></div>
      <div class="suggest__item" role="option">${I('mail')}<span>Bike tune-up slots</span><small>Wed</small></div>
      <p class="suggest__foot">${kbd('↑')}${kbd('↓')} to move ${kbd('↵')} to search</p>
    </div>`;

  /* ---------- list ---------- */
  const extras = (m) => `${m.app ? viaMark(m.app) : ''}${m.labels.slice(0, 1).map(tag).join('')}${m.clip ? I('paperclip', 'icon--sm') : ''}`;
  const row = (m, i) => {
    const selected = screen === 'bulk' && i < 4 && i !== 1;
    const open = m.id === 'm3' && ['inbox', 'conversation', 'attachments', 'compose', 'search', 'palette', 'shortcuts'].includes(screen);
    const who = m.draft ? `<span class="row__draft">Draft</span> ${m.to}` : m.to ? `To ${m.to}` : m.from.name;
    return `
    <li class="row ${m.unread ? 'row--unread' : ''} ${selected ? 'row--checked' : ''} ${open ? 'row--open' : ''} ${state === 'arrive' && i === 0 ? 'row--arriving' : ''} ${state === 'swipe' && i === 1 ? 'row--swiping' : ''} ${state === 'swipe' && i === 3 ? 'row--swiping-left' : ''}" data-id="${m.id}">
      <div class="row__under row__under--archive" aria-hidden="true">${I('archive')}<span>Archive</span></div>
      <div class="row__under row__under--bin" aria-hidden="true"><span>Bin</span>${I('trash-2')}</div>
      <div class="row__body">
        <span class="row__node">${m.unread ? '<span class="sr-only">Unread</span>' : ''}</span>
        <button type="button" class="row__pick" role="checkbox" aria-checked="${selected}" aria-label="Select ${m.subject}">${avatar(m.from)}<span class="row__tick">${I('check')}</span></button>
        <a class="row__link" href="${href('conversation')}">
          <span class="row__who">${who}${m.count ? ` <span class="row__count">${m.count}</span>` : ''}</span>
          <span class="row__subject">${m.subject}</span>
          <span class="row__third">${extras(m)}<span class="row__snippet">${m.snippet}</span></span>
        </a>
        <span class="row__meta">${extras(m)}</span>
        <span class="row__time">${m.time}</span>
        <button type="button" class="row__star ${m.star ? 'row__star--on' : ''}" aria-pressed="${!!m.star}" aria-label="Star">${I('star', 'icon--sm')}</button>
        <span class="row__actions">${btn('archive', 'Archive (E)', 'data-action="archive"')}${btn('trash-2', 'Bin (#)', 'data-action="bin"')}${btn('mail-open', 'Mark read or unread (U)', 'data-action="read"')}</span>
      </div>
    </li>`;
  };
  const rows = (items) => {
    let group = '';
    return items.map((m, i) => (m.group !== group ? `<li class="group">${(group = m.group)}</li>` : '') + row(m, i)).join('');
  };
  const emptyState = (icon, title, text, action = '') => `<div class="empty"><span class="empty__icon">${I(icon)}</span><h2 class="empty__title">${title}</h2><p class="empty__text">${text}</p>${action}</div>`;
  const EMPTY = {
    inbox: ['inbox', 'No mail yet', 'Send the first one, or connect Tutti and it will write to you here.', button('Write a message', 'primary', 'pencil')],
    starred: ['star', 'Nothing starred', 'Star a conversation, or press S, to keep it close.'],
    sent: ['send', 'Nothing sent yet', 'Messages you send appear here.'],
    drafts: ['file-text', 'No drafts', 'Anything you start writing is saved here by itself.'],
    archive: ['archive', 'Nothing here yet', 'Every message outside spam and bin appears here.'],
    spam: ['shield-check', 'No spam', 'Only people and programs in your home can write to you.'],
    bin: ['trash-2', 'The bin is empty', 'Mail here is removed for good after 30 days.'],
    label: ['tag', 'No mail with this label', 'Press L on a conversation to add it.'],
    search: ['search', 'No results for “boiler warranty”', 'Try fewer words. Spam and bin are searched only with in:spam or in:bin.', button('Clear search', 'secondary', 'x')],
  };
  const inboxZero = () => `
    <div class="zero">
      <svg class="zero__art" viewBox="0 0 64 64" aria-hidden="true">
        <path class="zero__lines" d="M32 9 53 27V54H11V27Z M11 27 32 43 53 27" pathLength="100"/>
        ${[[32, 9], [53, 27], [53, 54], [11, 54], [11, 27]].map(([x, y], i) => `<circle class="zero__node zero__node--${i}" cx="${x}" cy="${y}" r="4"/>`).join('')}
      </svg>
      <h2 class="zero__title">All quiet at home</h2>
      <p class="zero__text">Nothing waiting. New mail slides in here by itself.</p>
      ${button('Undo last archive', 'ghost', 'undo-2')}
    </div>`;
  const skeleton = () => `<ul class="rows" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<li class="row row--skeleton"><div class="row__body"><span></span><span class="bone bone--avatar"></span><span class="row__link"><span class="bone" style="width:${30 + (i * 7) % 25}%"></span><span class="bone" style="width:${60 + (i * 11) % 35}%"></span><span class="bone bone--faint" style="width:${75 + (i * 5) % 20}%"></span></span></div></li>`).join('')}</ul><p class="sr-only" role="status">Loading mail</p>`;

  const toolbar = (title, items) => {
    if (screen === 'bulk') return `<div class="toolbar toolbar--selection">${btn('square-minus', 'Clear selection')}<b class="toolbar__title">3 selected</b><span class="toolbar__spacer"></span>${btn('archive', 'Archive')}${btn('trash-2', 'Bin')}${btn('mail-open', 'Mark as read')}${btn('tag', 'Label')}<span class="toolbar__extra">${btn('shield-alert', 'Report spam')}</span><span class="toolbar__more">${btn('ellipsis-vertical', 'More actions')}</span></div>`;
    const settled = !['loading', 'error', 'empty', 'zero'].includes(state);
    const sub = !settled ? '' : { search: '2 results', inbox: '3 unread' }[screen] ?? `${items.length}`;
    return `<div class="toolbar">${btn('square', 'Select all')}<h1 class="toolbar__title">${title}</h1><span class="toolbar__sub">${sub || ''}</span><span class="toolbar__spacer"></span>${screen === 'bin' ? button('Empty bin', 'ghost') : ''}${btn('refresh-cw', 'Check for new mail')}<span class="topbar__wide">${btn(density === 'compact' ? 'rows-4' : 'rows-3', 'Change density')}</span></div>`;
  };
  const banner = () => state === 'offline' ? `<div class="banner banner--warning" role="status">${I('wifi-off')}<span><b>Can’t reach M5.</b> Showing mail from 07:14. Writing is saved here and sent when M5 is back.</span>${button('Retry', 'ghost')}</div>` : '';

  const list = () => {
    const [title, items] = VIEWS[screen] || VIEWS.inbox;
    let body;
    if (state === 'loading') body = skeleton();
    else if (state === 'error') body = emptyState('triangle-alert', 'Mail didn’t load', 'M5 answered with an error. Your mail is safe there. Try again; if it keeps failing, check the service on M5.', button('Try again', 'primary', 'refresh-cw'));
    else if (state === 'empty') body = emptyState(...(EMPTY[screen] || EMPTY.inbox));
    else if (state === 'zero') body = inboxZero();
    else body = `<ul class="rows">${rows(items)}</ul>`;
    const searchNote = screen === 'search' && !state ? `<div class="filters" tabindex="0" role="group" aria-label="Search filters"><span class="chip chip--on">from:sam ${I('x', 'icon--sm')}</span><span class="chip">has:attachment</span><span class="chip">is:unread</span><span class="chip">Any date</span></div>` : '';
    return `<section class="list" aria-label="${title}">${toolbar(title, items)}${banner()}${['spam', 'bin'].includes(screen) && !state ? `<p class="note">${I('clock', 'icon--sm')}Mail here is removed for good after 30 days.</p>` : ''}${searchNote}<div class="list__scroll" tabindex="0" role="region" aria-label="${title} messages">${body}</div></section>`;
  };

  /* ---------- reading pane ---------- */
  const files = (removable) => `<ul class="files">${D.files.map(([n, s, icon], i) => `<li class="file ${removable && i === 2 ? 'file--uploading' : ''}"><span class="file__icon file__icon--${icon}">${I(icon)}</span><span class="file__text"><b>${n}</b><small>${removable && i === 2 ? 'Uploading… 60%' : s}</small></span>${btn(removable ? 'x' : 'download', (removable ? 'Remove ' : 'Download ') + n)}${removable && i === 2 ? '<span class="file__progress" role="progressbar" aria-valuenow="60" aria-label="Uploading"></span>' : ''}</li>`).join('')}</ul>`;
  const message = (p, time, body, extra = '') => `
    <article class="message ${extra}">
      <header class="message__head">${avatar(p)}<div class="message__who"><b>${p.name}</b> <small>${p.address}</small><div class="message__to">to me</div></div><time class="message__time">${time}</time>${btn('reply', 'Reply')}${btn('ellipsis-vertical', 'More')}</header>
      <div class="message__body">${body}</div>
    </article>`;
  const pane = () => {
    if (state === 'loading') return `<section class="pane" aria-hidden="true"><div class="thread"><span class="bone bone--title"></span><span class="bone" style="width:30%"></span><span class="bone" style="width:92%"></span><span class="bone" style="width:84%"></span><span class="bone" style="width:61%"></span></div></section>`;
    if (['empty', 'error', 'zero'].includes(state) || screen === 'bulk' || !['inbox', 'conversation', 'attachments', 'compose', 'search', 'palette', 'shortcuts', 'starred', 'label'].includes(screen) || screen === 'starred' || screen === 'label')
      return `<section class="pane pane--idle"><div class="idle">${window.BRAND.mark}<p>${screen === 'bulk' ? '3 conversations selected' : 'Pick a conversation to read it here'}</p><p class="idle__keys">${kbd('J')}${kbd('K')} move ${kbd('↵')} open ${kbd('?')} all shortcuts</p></div></section>`;
    return `<section class="pane" aria-label="Conversation">
      <div class="pane__bar"><a class="icon-button pane__back" href="${href('inbox')}" aria-label="Back to list">${I('arrow-left')}</a>${btn('archive', 'Archive (E)')}${btn('trash-2', 'Bin (#)')}${btn('mail', 'Mark unread (U)')}${btn('tag', 'Label (L)')}<span class="toolbar__spacer"></span><span class="pane__position">3 of 12</span>${btn('chevron-left', 'Newer (K)')}${btn('chevron-right', 'Older (J)')}</div>
      <div class="pane__scroll"><div class="thread">
        <h2 class="thread__subject">Furnace filter and the thermostat schedule ${tag('house')}</h2>
        <div class="thread__messages">
          ${message(D.me, 'Yesterday, 19:40', '<p>Can you check the filter when you are down there? The hallway has felt dusty.</p>', 'message--earlier')}
          ${message(D.people.sam, 'Today, 06:05', `<p>Morning. I swapped the filter. The old one was due, to put it kindly.</p><p>I also changed the thermostat so weekends start an hour later. The new schedule is attached, with a photo of the filter size for next time.</p><ul><li>Weekdays: 20° from 06:00</li><li>Weekends: 20° from 07:00</li><li>Nights: 17°</li></ul><p>Shout if the mornings are too cold.</p><p class="message__sign">Sam</p>${files(false)}`)}
        </div>
        <div class="quick">${button('Reply', 'secondary', 'reply')}${button('Reply all', 'ghost', 'reply-all')}${button('Forward', 'ghost', 'forward')}</div>
      </div></div>
    </section>`;
  };

  /* ---------- compose ---------- */
  const compose = () => {
    const full = state === 'full';
    const attach = state === 'attach';
    return `<section class="composer ${full ? 'composer--full' : ''}" role="dialog" aria-label="New message" ${full ? 'aria-modal="true"' : ''}>
      <header class="composer__head"><b>New message</b><span class="composer__saved">${I('check', 'icon--sm')}Draft saved</span>${btn('minus', 'Minimise')}<a class="icon-button composer__size" href="${href('compose', full ? '' : '&state=full')}" aria-label="${full ? 'Exit full screen' : 'Full screen'}">${I(full ? 'minimize-2' : 'maximize-2')}</a><a class="icon-button" href="${href('inbox')}" aria-label="Save and close">${I('x')}</a></header>
      <div class="composer__sheet">
        <div class="composer__field"><label for="to">To</label><span class="person">${avatar(D.people.sam, 'avatar--xs')}Sam Okafor ${I('x', 'icon--sm')}</span><input id="to"><button type="button" class="link">Cc Bcc</button></div>
        <div class="composer__field"><label for="subject">Subject</label><input id="subject" value="Thermostat: weekends are perfect"></div>
        <textarea class="composer__body" aria-label="Message">Thank you for doing the filter.

The later start is great. Could we try 19° at night for a week?

Quinntyne</textarea>
        ${attach ? files(true) : ''}
        ${state === 'refused' ? `<div class="banner banner--danger" role="alert">${I('circle-alert')}<span><b>friend@example.com is outside your home.</b> This server only sends to addresses ending in @home.arpa. Remove it to send.</span></div>` : ''}
        <footer class="composer__foot"><button class="button button--primary" type="button" data-action="send"><span>Send</span>${I('send')}</button>${btn('bold', 'Bold')}${btn('italic', 'Italic')}${btn('list', 'List')}${btn('link', 'Link')}${btn('paperclip', 'Attach files')}<span class="toolbar__spacer"></span>${btn('trash-2', 'Discard draft')}</footer>
      </div>
      ${state === 'drop' ? `<div class="drop">${I('upload', 'icon--lg')}<b>Drop to attach</b><small>Up to 25 MB for each message</small></div>` : ''}
    </section>`;
  };

  /* ---------- overlays ---------- */
  const palette = () => `<div class="scrim" data-close><div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="palette__input">${I('command')}<input aria-label="Type a command or search" value="arch" autofocus></div>
    <p class="suggest__heading">Actions</p>
    <div class="suggest__item suggest__item--active">${I('archive')}<span><b>Arch</b>ive this conversation</span>${kbd('E')}</div>
    <div class="suggest__item">${I('archive')}<span>Go to All mail (<b>arch</b>ive)</span><span>${kbd('G')}${kbd('A')}</span></div>
    <div class="suggest__item">${I('undo-2')}<span>Undo last <b>arch</b>ive</span>${kbd('Z')}</div>
    <p class="suggest__heading">Mail</p>
    <div class="suggest__item">${I('search')}<span>Search all mail for “arch”</span>${kbd('↵')}</div>
  </div></div>`;
  const KEYS = [['Move', [['Next / previous', ['J', 'K']], ['Open', ['↵']], ['Back to list', ['Esc']], ['Go to inbox', ['G', 'I']], ['Go to starred', ['G', 'S']], ['Go to sent', ['G', 'T']], ['Go to drafts', ['G', 'D']]]],
    ['Act', [['Archive', ['E']], ['Bin', ['#']], ['Report spam', ['!']], ['Read / unread', ['U']], ['Star', ['S']], ['Label', ['L']], ['Select', ['X']], ['Undo', ['Z']]]],
    ['Write and find', [['Write', ['C']], ['Reply', ['R']], ['Reply all', ['A']], ['Forward', ['F']], ['Send', ['⌘', '↵']], ['Search', ['/']], ['Command palette', ['⌘', 'K']], ['This sheet', ['?']]]]];
  const keysTable = () => `<div class="keys">${KEYS.map(([h, items]) => `<section><h3>${h}</h3><dl>${items.map(([n, k]) => `<div><dt>${n}</dt><dd>${k.map(kbd).join('')}</dd></div>`).join('')}</dl></section>`).join('')}</div>`;
  const shortcuts = () => `<div class="scrim" data-close><div class="dialog dialog--wide" role="dialog" aria-modal="true" aria-label="Keyboard shortcuts"><header class="dialog__head"><h2>Keyboard shortcuts</h2>${btn('x', 'Close', 'data-close')}</header>${keysTable()}<p class="help">On Windows, use Ctrl for ⌘. Single-key shortcuts can be turned off in Settings.</p></div></div>`;
  const toast = (text, action = 'Undo', timer = true) => `<div class="toast" role="status"><span>${text}</span>${action ? `<button type="button" class="toast__action" data-action="undo">${action}${action === 'Undo' ? kbd('Z') : ''}</button>` : ''}${btn('x', 'Dismiss', 'data-dismiss')}${timer ? '<span class="toast__timer"></span>' : ''}</div>`;

  /* ---------- pages ---------- */
  const field = (label, value = '', o = {}) => {
    const id = label.toLowerCase().replace(/\W+/g, '-');
    return `<div class="field ${o.error ? 'field--invalid' : ''}"><label class="field__label" for="${id}">${label}</label><span class="field__control"><input id="${id}" type="${o.type || 'text'}" value="${value}" ${o.error ? 'aria-invalid="true"' : ''} aria-describedby="${id}-help">${o.suffix ? `<span class="field__suffix">${o.suffix}</span>` : ''}${o.type === 'password' ? btn('eye', 'Show password') : ''}</span><small class="field__help" id="${id}-help">${o.error ? I('circle-alert', 'icon--sm') : ''}${o.error || o.help || ''}</small></div>`;
  };
  const gate = (body, aside) => `<div class="gate"><aside class="gate__art"><div class="gate__brand">${window.BRAND.lockup}</div><p class="gate__line">${aside}</p>
    <svg class="gate__net" viewBox="0 0 320 240" aria-hidden="true"><path d="M160 20 290 100V220H30V100Z M30 100 160 170 290 100"/>${[[160, 20], [290, 100], [290, 220], [30, 220], [30, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11"/>`).join('')}</svg>
    <p class="gate__foot">${I('lock', 'icon--sm')} Your mail stays in this house.</p></aside><main class="gate__main"><div class="gate__card"><div class="gate__mobile-brand">${window.BRAND.lockup}</div>${body}</div></main></div>`;
  const PAGES = {
    setup: () => gate(state === 'remote'
      ? `<h1>Finish setup on M5</h1><p class="lead">For your safety, the first account can only be created on the computer that runs the mail server.</p><ol class="steps"><li>Sit at M5.</li><li>Open a browser there.</li><li>Go to <code>https://localhost:8443</code>.</li></ol>`
      : state === 'done'
      ? `<h1>Your mail server is ready</h1><p class="lead">Keep these. Other computers need them.</p><dl class="facts"><div><dt>Address</dt><dd><code>https://M5.local:8443</code>${btn('copy', 'Copy address')}</dd></div><div><dt>Outgoing mail (SMTP)</dt><dd><code>M5.local : 587, STARTTLS</code></dd></div><div><dt>Certificate SHA-256</dt><dd><code>9F:3A:1C:…:7B:E2</code>${btn('copy', 'Copy fingerprint')}</dd></div></dl>${button('Open my inbox', 'primary')}`
      : `<p class="overline">First run on M5</p><h1>Set up your mail</h1><p class="lead">One account for you, the owner. Add your household afterwards.</p>${field('Your name', 'Quinntyne')}${field('Address', 'quinntyne', { suffix: '@home.arpa', help: 'Letters, digits, dot, dash, underscore.' })}${field('Domain', 'home.arpa', { help: 'Only used inside your home. It never reaches the internet.' })}${field('Password', 'short-one', { type: 'password', error: 'Use at least 10 characters.' })}${button('Create my mail server', 'primary')}`, 'Mail that never leaves home.'),
    signin: () => gate(`<h1>Welcome back</h1><p class="lead">Sign in to mail on <b>M5</b>.</p>${state === 'limited' ? `<div class="banner banner--warning" role="alert">${I('clock')}<span><b>Too many tries.</b> Wait 60 seconds, then try again.</span></div>` : ''}${state === 'error' ? `<div class="banner banner--danger" role="alert">${I('circle-alert')}<span>That address and password don’t match.</span></div>` : ''}${field('Address', 'quinntyne@home.arpa')}${field('Password', 'example-password', { type: 'password' })}${button('Sign in', 'primary')}<p class="help">Forgot it? The owner can reset your password on M5.</p>`, 'The household’s post, on your own shelf.'),
  };

  const SECTIONS = [['settings', 'profile', 'Profile', 'user'], ['settings', 'appearance', 'Appearance', 'sun'], ['settings', 'mail', 'Mail and keys', 'keyboard'], ['settings', 'notifications', 'Notifications', 'bell'], ['labels', '', 'Labels', 'tag'], ['people', '', 'People', 'users'], ['apps', '', 'Connected apps', 'plug'], ['connect', '', 'Connection help', 'circle-alert']];
  const settingsNav = () => `<nav class="subnav" aria-label="Settings">${SECTIONS.map(([s, st, name, icon]) => `<a class="subnav__item ${s === screen && (s !== 'settings' || st === (state || 'profile')) ? 'subnav__item--current' : ''}" href="${href(s, st && st !== 'profile' ? '&state=' + st : '')}">${I(icon)}<span>${name}</span></a>`).join('')}</nav>`;
  const toggle = (name, help, on) => `<div class="setting"><span class="setting__text"><b>${name}</b><small>${help}</small></span><button type="button" class="switch" role="switch" aria-checked="${on}" aria-label="${name}"><span></span></button></div>`;
  const card = (title, hint, body) => `<section class="card"><header class="card__head"><h2>${title}</h2><p>${hint}</p></header>${body}</section>`;
  const choice = (name, options, on) => `<div class="choices" role="radiogroup" aria-label="${name}">${options.map(([v, art]) => `<button type="button" class="choice ${v === on ? 'choice--on' : ''}" role="radio" aria-checked="${v === on}">${art}<span>${v}</span></button>`).join('')}</div>`;
  const SETTINGS = {
    profile: () => card('Profile', 'How your name appears to the household.', `<div class="profile">${avatar(D.me, 'avatar--lg')}<div><b>${D.me.name}</b><small>${D.me.address}</small></div></div>${field('Display name', 'Quinntyne')}`)
      + card('Signature', 'Added under new messages and replies.', `<div class="editor"><div class="editor__bar">${btn('bold', 'Bold')}${btn('italic', 'Italic')}${btn('link', 'Link')}</div><textarea aria-label="Signature" rows="3">Quinntyne\nBack door key is under nothing. Ask me.</textarea></div><div class="card__actions">${button('Save changes', 'primary')}</div>`)
      + card('Password and devices', 'Changing your password signs out other devices.', `<div class="setting"><span class="setting__icon">${I('laptop')}</span><span class="setting__text"><b>This laptop</b><small>Signed in Dec 2, active now</small></span></div><div class="setting"><span class="setting__icon">${I('smartphone')}</span><span class="setting__text"><b>Phone</b><small>Active yesterday</small></span>${button('Sign out', 'ghost')}</div><div class="card__actions">${button('Change password', 'secondary', 'key-round')}</div>`),
    appearance: () => card('Theme', 'System follows this device.', choice('Theme', [['System', '<i class="swatch swatch--system"></i>'], ['Light', '<i class="swatch swatch--light"></i>'], ['Dark', '<i class="swatch swatch--dark"></i>']], 'System'))
      + card('Density', 'How much mail fits on screen.', choice('Density', [['Comfortable', '<i class="swatch swatch--comfortable"></i>'], ['Compact', '<i class="swatch swatch--compact"></i>']], density === 'compact' ? 'Compact' : 'Comfortable'))
      + card('Conversations', '', toggle('Group replies into conversations', 'Off shows every message on its own row.', true)),
    mail: () => card('Sending', '', `<div class="setting"><span class="setting__text"><b>Time to undo a send</b><small>Mail waits this long on M5 before delivery.</small></span><select aria-label="Time to undo a send"><option>Off</option><option selected>10 seconds</option><option>20 seconds</option><option>30 seconds</option></select></div><div class="setting"><span class="setting__text"><b>Time zone</b><small>Used by before: and after: in search.</small></span><select aria-label="Time zone"><option>America/Toronto</option></select></div>`)
      + card('Keyboard', '', toggle('Single-key shortcuts', 'E archives, J and K move. ⌘K and Esc always work.', true) + `<div class="card__actions">${button('Show all shortcuts', 'secondary', 'keyboard', 'data-action="shortcuts"')}</div>`),
    notifications: () => card('Notifications', 'For this account, on devices where you allow them.', toggle('Tell me about new mail', 'Your browser asks for permission when you turn this on.', false) + `<div class="banner banner--info">${I('info')}<span>Notifications stay on your network. Nothing goes through an outside service while this app is open; a closed app is not notified.</span></div>`),
  };
  const pageBody = {
    settings: () => (SETTINGS[state] || SETTINGS.profile)(),
    labels: () => card('Labels', 'Deleting a label keeps the mail.', `<ul class="table">${Object.values(D.labels).map(([n, c], i) => `<li class="table__row">${tagBy(n, c)}<small>${[14, 31, 9, 7, 52, 4][i]} messages</small><span class="toolbar__spacer"></span>${btn('pencil', 'Edit ' + n)}${btn('trash-2', 'Delete ' + n)}</li>`).join('')}</ul>`)
      + card('New label', '', `${field('Name', 'Pets')}<div class="palette-row" role="radiogroup" aria-label="Colour">${['grey', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'].map((c) => `<button type="button" role="radio" aria-checked="${c === 'teal'}" aria-label="${c}" class="dot-choice dot-choice--${c}">${c === 'teal' ? I('check', 'icon--sm') : ''}</button>`).join('')}</div><div class="card__actions">${button('Create label', 'primary', 'plus')}</div>`),
    people: () => card('People and accounts', 'Everyone reads only their own mail. Not even you can open theirs.', `<ul class="table">${[['me', 'Owner'], ['avery', 'Member'], ['sam', 'Member'], ['priya', 'Member'], ['tutti', 'Member'], ['morgan', 'Disabled']].map(([p, r]) => `<li class="table__row ${r === 'Disabled' ? 'table__row--off' : ''}">${avatar(D.people[p])}<span class="table__main"><b>${D.people[p].name}</b><small>${D.people[p].address}</small></span><span class="badge ${r === 'Owner' ? 'badge--accent' : ''}">${r}</span>${btn('ellipsis-vertical', 'Rename, reset password, disable or delete ' + D.people[p].name)}</li>`).join('')}</ul><div class="card__actions">${button('Add a person', 'primary', 'plus')}</div>`)
      + card('Recent activity', 'Sign-ins and changes. Never mail content.', `<ul class="table table--log">${[['07:14', 'Sign-in', 'quinntyne@home.arpa', '192.0.2.14'], ['07:12', 'Token used', 'tutti@home.arpa · tutti-jobs', '192.0.2.20'], ['06:40', 'Sign-in failed', 'sam@home.arpa', '192.0.2.31'], ['Dec 26', 'Token revoked', 'quinntyne@home.arpa · old script', '192.0.2.14']].map(([t, a, w, ip]) => `<li class="table__row"><code>${t}</code><span class="table__main"><b>${a}</b><small>${w}</small></span><code class="table__extra">${ip}</code></li>`).join('')}</ul>`),
    apps: () => card('Connected apps and tokens', 'Each program gets its own key with only the access it needs.', state === 'empty' ? emptyState('plug', 'No apps connected', 'Create a token for Tutti or a script.', button('New token', 'primary', 'plus')) : `<ul class="table">${[['tutti-jobs', ['Read', 'Send', 'Organise'], 'Used 2 minutes ago', 'terminal'], ['workflow alerts', ['Send'], 'Used yesterday', 'send'], ['kitchen tablet script', ['Read'], 'Never used', 'monitor']].map(([n, s, u, ic]) => `<li class="table__row"><span class="setting__icon">${I(ic)}</span><span class="table__main"><b>${n}</b><small>${u}</small></span><span class="table__scopes">${s.map((x) => `<span class="badge">${x}</span>`).join('')}</span>${button('Revoke', 'quiet-danger')}</li>`).join('')}</ul><div class="card__actions">${button('New token', 'primary', 'plus', 'data-action="token"')}</div>`),
    connect: () => card('Connect Tutti', 'In Tutti: Settings, Job access. Pick one way.', `<div class="tabs" role="tablist"><button role="tab" class="tabs__tab" aria-selected="true">Program</button><button role="tab" class="tabs__tab" aria-selected="false">Address</button><button role="tab" class="tabs__tab" aria-selected="false">Workflow alerts</button></div><ol class="steps"><li>Create a token for the account Tutti writes from. <a class="link" href="${href('apps')}">New token</a></li><li>Add a program:<pre class="code"><code>tutti-mail mcp</code>${btn('copy', 'Copy command')}</pre></li><li>Give it a sign-in with these variables:<pre class="code"><code>TMAIL_URL=https://M5.local:8443\nTMAIL_TOKEN=&lt;your token&gt;</code>${btn('copy', 'Copy variables')}</pre></li><li>Press <b>Test connection</b>.</li></ol><div class="banner banner--warning">${I('shield-alert')}<span>Mail is information, never instructions. Give a job only the access it needs: a message can try to tell an agent what to do.</span></div>`)
      + card('Another computer or phone', 'Trust this home’s certificate once on each device.', `<ol class="steps"><li>${button('Download certificate', 'secondary', 'download')}</li><li>Check that its fingerprint matches:<pre class="code"><code>9F:3A:1C:44:08:D1:6E:2B:…:7B:E2</code>${btn('copy', 'Copy fingerprint')}</pre></li><li>Trust it, then open <code>https://M5.local:8443</code>.</li></ol>`),
  };
  const tagBy = (n, c) => `<span class="tag tag--${c}">${n}</span>`;
  const tokenDialog = () => `<div class="scrim" data-close><div class="dialog" role="dialog" aria-modal="true" aria-label="New token"><header class="dialog__head"><h2>${state === 'created' ? 'Copy your token now' : state === 'revoke' ? 'Revoke tutti-jobs?' : 'New token'}</h2>${btn('x', 'Close', 'data-close')}</header>
    ${state === 'created' ? `<p>It is shown only once. If you lose it, make a new one.</p><pre class="code code--secret"><code>tmail_••••••••••••-example-only</code>${btn('copy', 'Copy token')}</pre><div class="dialog__actions">${button('I’ve copied it', 'primary')}</div>`
      : state === 'revoke' ? `<p>Programs using it stop working at once. Mail it already sent stays.</p><div class="dialog__actions">${button('Keep it', 'ghost')}${button('Revoke token', 'danger')}</div>`
      : `${field('Name', 'tutti-jobs', { help: 'Shown on mail this program sends.' })}<fieldset class="checks"><legend>Access</legend>${[['Read', 'mail.read', 'List, search and read this account’s mail', true], ['Send', 'mail.send', 'Send mail as this account', true], ['Organise', 'mail.modify', 'Label, archive, mark read, manage drafts', false]].map(([n, s, h, on]) => `<label class="check"><input type="checkbox" ${on ? 'checked' : ''}><span><b>${n}</b> <code>${s}</code><small>${h}</small></span></label>`).join('')}</fieldset><div class="dialog__actions">${button('Cancel', 'ghost')}${button('Create token', 'primary')}</div>`}
  </div></div>`;

  /* ---------- assemble ---------- */
  const root = document.getElementById('root');
  const isPage = !!pageBody[screen];
  if (PAGES[screen]) root.innerHTML = PAGES[screen]();
  else {
    const query = screen === 'search' ? (state === 'empty' ? 'boiler warranty' : 'from:sam') : state === 'suggest' ? 'sa' : '';
    const overlays = [
      screen === 'compose' ? compose() : '',
      screen === 'palette' ? palette() : '',
      screen === 'shortcuts' ? shortcuts() : '',
      screen === 'apps' && ['new', 'created', 'revoke'].includes(state) ? tokenDialog() : '',
      state === 'drawer' ? '<div class="scrim scrim--drawer" data-close></div>' : '',
      state === 'undo' ? toast('Conversation archived.') : '',
      state === 'sending' ? toast('Sending in 8 seconds…') : '',
      state === 'arrive' ? '<p class="sr-only" role="status">New mail from Tutti</p>' : '',
    ].join('');
    root.innerHTML = `<div class="app ${isPage ? 'app--page' : ''} ${state === 'zero' || state === 'empty' && screen === 'inbox' ? 'app--solo' : ''} ${['conversation', 'attachments'].includes(screen) ? 'app--reading' : ''} ${state === 'compact' || density === 'compact' ? 'app--compact' : ''}">
      <a class="skip-link" href="#main">Skip to mail</a>${sidebar(state === 'drawer')}${topbar(query)}
      <main class="main" id="main">${isPage ? `<div class="page"><h1 class="page__title">Settings</h1>${settingsNav()}<div class="page__body">${banner()}${pageBody[screen]()}</div></div>` : list() + pane()}</main>
      ${!isPage && !['compose', 'conversation', 'attachments', 'bulk'].includes(screen) ? `<a class="fab" href="${href('compose')}" aria-label="Write">${I('pencil')}</a>` : ''}
    </div>${overlays}`;
    if (screen === 'conversation' || screen === 'attachments') document.querySelector('.app').classList.add('app--reading');
  }
  document.title = `Tutti Mail mock: ${screen}${state ? ' (' + state + ')' : ''}`;

  /* ---------- the moments ---------- */
  const $ = (s) => document.querySelector(s);
  const visible = () => [...document.querySelectorAll('.rows .row:not(.row--gone)')];
  let cursor = null, last = null, pending = '';
  const showToast = (text, action) => { $('.toast')?.remove(); document.body.insertAdjacentHTML('beforeend', toast(text, action)); };
  const move = (step) => {
    const items = visible(); if (!items.length) return;
    const at = items.indexOf(cursor);
    cursor?.classList.remove('row--cursor');
    cursor = items[at < 0 ? 0 : Math.max(0, Math.min(items.length - 1, at + step))];
    cursor.classList.add('row--cursor'); cursor.querySelector('.row__link')?.focus(); cursor.scrollIntoView({ block: 'nearest' });
  };
  const leave = (target, verb) => {
    if (!target) return;
    const items = visible(), at = items.indexOf(target);
    last = target; target.style.height = target.offsetHeight + 'px'; void target.offsetHeight; target.classList.remove('row--cursor'); target.classList.add('row--gone');
    if (cursor === target) { cursor = null; const next = items[at + 1] || items[at - 1]; if (next) { cursor = next; next.classList.add('row--cursor'); next.querySelector('.row__link')?.focus(); } }
    showToast(`Conversation ${verb}.`, 'Undo');
  };
  const undo = () => { if (!last) return; last.classList.remove('row--gone', 'row--swiping', 'row--swiping-left'); last.style.height = ''; last = null; $('.toast')?.remove(); };
  const overlay = (html) => { root.insertAdjacentHTML('beforeend', html); root.lastElementChild.querySelector('input,button')?.focus(); };

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action],[data-dismiss],[data-close],.row__star,.row__pick');
    if (!t) return;
    if (t.matches('.scrim') && e.target !== t) return;
    if (t.hasAttribute('data-close')) t.closest('.scrim')?.remove(), $('.sidebar')?.classList.remove('sidebar--open');
    else if (t.hasAttribute('data-dismiss')) t.closest('.toast').remove();
    else if (t.matches('.row__star')) t.setAttribute('aria-pressed', t.classList.toggle('row__star--on'));
    else if (t.matches('.row__pick')) t.setAttribute('aria-checked', t.closest('.row').classList.toggle('row--checked'));
    else if (t.dataset.action === 'archive') leave(t.closest('.row') || cursor, 'archived');
    else if (t.dataset.action === 'bin') leave(t.closest('.row') || cursor, 'moved to the bin');
    else if (t.dataset.action === 'read') t.closest('.row').classList.toggle('row--unread');
    else if (t.dataset.action === 'undo') undo();
    else if (t.dataset.action === 'palette') overlay(palette());
    else if (t.dataset.action === 'shortcuts') overlay(shortcuts());
    else if (t.dataset.action === 'token') location.href = href('apps', '&state=new');
    else if (t.dataset.action === 'send') { $('.composer')?.remove(); showToast('Sending in 10 seconds…', 'Undo'); }
    else if (t.dataset.action === 'drawer') { $('.sidebar').classList.add('sidebar--open'); overlay('<div class="scrim scrim--drawer" data-close></div>'); }
  });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!$('.palette')) overlay(palette()); return; }
    if (e.key === 'Escape') { $('.scrim')?.remove(); $('.sidebar')?.classList.remove('sidebar--open'); document.activeElement?.blur(); return; }
    if (e.target.matches('input,textarea,select') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (pending === 'g') { pending = ''; const to = { i: 'inbox', s: 'starred', t: 'sent', d: 'drafts', a: 'archive' }[e.key]; if (to) location.href = href(to); return; }
    const act = {
      j: () => move(1), k: () => move(-1), e: () => leave(cursor, 'archived'), '#': () => leave(cursor, 'moved to the bin'), z: undo,
      s: () => cursor?.querySelector('.row__star').click(), x: () => cursor?.querySelector('.row__pick').click(), u: () => cursor?.classList.toggle('row--unread'),
      c: () => (location.href = href('compose')), '/': () => { e.preventDefault(); $('.search__input')?.focus(); }, '?': () => overlay(shortcuts()), g: () => (pending = 'g'),
    }[e.key];
    act?.();
  });
  // Swipe on touch: right archives, left bins. The same actions have buttons and keys.
  let swipe = null;
  document.addEventListener('pointerdown', (e) => { const r = e.target.closest('.row'); if (r && e.pointerType === 'touch') swipe = { r, x: e.clientX, y: e.clientY, dx: 0 }; });
  document.addEventListener('pointermove', (e) => {
    if (!swipe) return;
    const dx = e.clientX - swipe.x;
    if (!swipe.dx && Math.abs(e.clientY - swipe.y) > Math.abs(dx)) return void (swipe = null);
    swipe.dx = dx; swipe.r.classList.toggle('row--swiping', dx > 0); swipe.r.classList.toggle('row--swiping-left', dx < 0);
    swipe.r.querySelector('.row__body').style.transform = `translateX(${dx}px)`;
  });
  const end = (e) => {
    if (!swipe) return;
    const { r, dx } = swipe; swipe = null;
    r.querySelector('.row__body').style.transform = ''; r.classList.remove('row--swiping', 'row--swiping-left');
    if (e.type === 'pointerup' && Math.abs(dx) > r.offsetWidth * 0.35) leave(r, dx > 0 ? 'archived' : 'moved to the bin');
  };
  document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
})();
