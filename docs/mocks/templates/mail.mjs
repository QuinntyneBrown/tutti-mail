import { BRAND } from '../../design/brand/inline.js';
import { D } from './data.mjs';
import { I, href, link, btn, button, avatar, tag, viaMark, kbd, emptyState, notice, loading } from './ui.mjs';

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
export const VIEWS = {
  conversation: ['Inbox', all],
  inbox: ['Inbox', all], starred: ['Starred', all.filter((m) => m.star)], sent: ['Sent', sentRows], drafts: ['Drafts', draftRows],
  archive: ['All mail', [sentRows[0], sentRows[1], sentRows[2], all[9], all[10], all[11]]], spam: ['Spam', junk], bin: ['Bin', binned],
  label: ['Garden', all.filter((m) => m.labels.includes('garden'))],
  search: ['Results', [all[2], all[7]]],
};

// With grouping off, each received message has its own row and no row counts a conversation.
const ungrouped = (items) => {
  const single = items.map(({ count, ...m }) => m);
  const find = (id) => single.find((m) => m.id === id);
  // Each earlier message sits where its own time puts it.
  single.splice(single.indexOf(find('m4')), 0, { ...find('m2'), id: 'm2a', unread: 0, star: 0, time: 'Yesterday', group: 'Yesterday', snippet: 'Are we still on for Saturday? The soil is paid for.' });
  single.splice(single.indexOf(find('m7')), 0, { ...find('m6'), id: 'm6a', star: 0, subject: 'Lake cabin dates', snippet: 'Could you do August? Two weeks are open.' });
  return single;
};

const NAV = [['inbox', 'Inbox', 'inbox', '3'], ['starred', 'Starred', 'star', ''], ['sent', 'Sent', 'send', ''], ['drafts', 'Drafts', 'file-text', '2'], ['archive', 'All mail', 'archive', ''], ['spam', 'Spam', 'shield-alert', ''], ['bin', 'Bin', 'trash-2', '']];
// Opening a conversation marks it read (L2-040), so its own screen shows one unread fewer.
const marksRead = (screen, state) => screen === 'conversation' && !['loading', 'error', 'deleted'].includes(state);
export const sidebar = (screen, state, open = false) => `
<nav class="sidebar ${open ? 'sidebar--open' : ''}" aria-label="${open ? 'Mailboxes' : 'Primary'}">
  <a class="sidebar__brand" aria-label="Tutti Mail inbox" href="${href('inbox')}"><span class="sidebar__lockup">${BRAND.lockup}</span><span class="sidebar__mark">${BRAND.mark}</span></a>
  <a class="compose-button" href="${href('compose')}" aria-label="Write">${I('pencil')}<span class="compose-button__text">Write</span>${kbd('C')}</a>
  <ul class="nav">${NAV.map(([s, name, icon, n]) => `<li><a class="nav__item ${s === screen || (s === 'inbox' && screen === 'conversation') ? 'nav__item--current' : ''}" href="${href(s)}" aria-label="${name}" title="${name}">${I(icon)}<span class="nav__name">${name}</span>${n && !(s === 'inbox' && screen === 'inbox' && ['zero', 'empty'].includes(state)) ? `<span class="nav__count" role="img" aria-label="${s === 'inbox' && marksRead(screen, state) ? 2 : n} ${s === 'drafts' ? 'drafts' : 'unread'}">${s === 'inbox' && marksRead(screen, state) ? 2 : n}</span>` : ''}</a></li>`).join('')}</ul>
  <div class="nav__heading"><span>Labels</span><a class="icon-button icon-button--sm" href="${href('labels')}" aria-label="Manage labels">${I('sliders-horizontal')}</a></div>
  <ul class="nav nav--labels">${Object.entries(D.labels).map(([id, [name, c]]) => `<li><a class="nav__item ${screen === 'label' && id === 'garden' ? 'nav__item--current' : ''}" href="${href('label')}" title="${name}"><span class="nav__dot nav__dot--${c}"></span><span class="nav__name">${name}</span></a></li>`).join('')}</ul>
  <a class="server" href="${href('connect')}" aria-label="Connection help" title="Connection help">${I(state === 'offline' ? 'wifi-off' : 'house')}<span class="server__text"><b>${state === 'offline' ? 'Can’t reach M5' : 'On your network'}</b><small>M5.local</small></span></a>
</nav>`;
export const topbar = (state, query = '') => `
<header class="topbar">
  <span class="topbar__menu">${btn('menu', 'Open mailboxes', 'data-action="drawer"')}</span>
  <form class="search ${state === 'suggest' ? 'search--open' : ''}" role="search" action="${href('search')}">
    ${I('search')}<input class="search__input" type="search" aria-label="Search mail" placeholder="Search mail" maxlength="500" value="${query}">
    ${query ? `<a class="icon-button icon-button--sm" href="${href('inbox')}" aria-label="Clear search">${I('x')}</a>` : `<button type="button" class="search__hint" data-action="palette" aria-label="Open command palette">${kbd('⌘')}${kbd('K')}</button>`}
    ${state === 'suggest' ? suggestions() : ''}
  </form>
  <div class="topbar__actions">
    <span class="topbar__wide">${btn('keyboard', 'Keyboard shortcuts', 'data-action="shortcuts"')}</span>
    <span class="topbar__wide"><a class="icon-button" href="${href('profile')}" aria-label="Settings">${I('settings')}</a></span>
    <a class="account" href="${href('profile')}" aria-label="Account: ${D.me.address}">${avatar(D.me)}</a>
  </div>
</header>`;
// What the app offers for a typed "s": operators that start with it, then people, labels and recent subjects
// that hold it, at most five of each and twelve in all (L2-036, L2-039).
const option = (content, extra = '') => `<div tabindex="0" class="suggest__item ${extra}" role="option"${extra ? ' aria-selected="true"' : ''}>${content}</div>`;
const suggestions = () => `
  <div class="suggest">
    <div class="suggest__chips">${['from:', 'has:attachment', 'is:unread', 'label:', 'after:'].map((o) => `<button type="button" class="chip">${o}</button>`).join('')}</div>
    <div role="listbox" aria-label="Suggestions">
    <p class="suggest__heading">Narrow by</p>
    ${option(`${I('filter')}<span>subject:</span>`)}
    <p class="suggest__heading">People</p>
    ${option(`${avatar(D.people.sam, 'avatar--sm')}<span>${D.people.sam.name}</span><small>sam@home.arpa</small>`, 'suggest__item--active')}
    <p class="suggest__heading">Labels</p>
    ${Object.values(D.labels).map(([name]) => name).filter((name) => name.toLowerCase().includes('s')).slice(0, 5).map((name) => option(`${I('tag')}<span>${name}</span>`)).join('\n    ')}
    <p class="suggest__heading">Subjects</p>
    ${all.filter((m) => m.subject.toLowerCase().includes('s')).slice(0, 5).map((m) => option(`${I('mail')}<span>${m.subject}</span>`)).join('\n    ')}
    </div>
    <p class="suggest__foot">${kbd('↑')}${kbd('↓')} to move ${kbd('↵')} to search</p>
  </div>`;

const timestamp = (time) => ({
  Yesterday: '26 December 2026', Thu: '24 December 2026', Wed: '23 December 2026',
  Tue: '22 December 2026', Mon: '21 December 2026',
}[time] || (time.includes(':') ? '27 December 2026, ' + time : time + ' 2026'));

const extras = (m) => `${m.app ? viaMark(m.app) : ''}${m.labels.slice(0, 1).map(tag).join('')}${m.clip ? I('paperclip', 'icon--sm') : ''}`;
const markRead = () => btn('mail-open', 'Mark read or unread (U)', 'data-action="read"');
const binIt = () => btn('trash-2', 'Bin (#)', 'data-action="bin"');
// Each folder offers only what makes sense there.
const rowActions = (m, screen) => {
  if (m.draft) return btn('trash-2', 'Discard draft');
  if (screen === 'bin') return btn('undo-2', 'Restore') + btn('x', 'Delete for good') + markRead();
  const first = screen === 'spam' ? btn('inbox', 'Not spam') : btn('archive', 'Archive (E)', 'data-action="archive"');
  return first + binIt() + markRead();
};
const selectionActions = (screen) => {
  if (screen === 'drafts') return btn('trash-2', 'Discard drafts');
  const move = screen === 'bin' ? btn('undo-2', 'Restore') + btn('x', 'Delete for good') : btn('archive', 'Archive') + btn('trash-2', 'Bin');
  const spam = screen === 'spam' ? btn('inbox', 'Not spam') : btn('shield-alert', 'Report spam');
  return `${move}${btn('mail-open', 'Mark as read or unread')}${btn('tag', 'Label')}
    <span class="toolbar__extra">${spam}</span><span class="toolbar__more">${btn('ellipsis-vertical', 'More actions')}</span>`;
};
const row = (m, i, screen, state, paneState) => {
  const selected = state === 'selected' && i < 4 && (screen !== 'inbox' || i !== 1);
  const open = !['selected', 'idle'].includes(state) && m.id === (state === 'program' ? 'm1' : 'm3') && ['inbox', 'conversation', 'search'].includes(screen);
  const unread = m.unread && !(open && marksRead(screen, paneState));
  const who = m.draft ? `<span class="row__draft">Draft</span> ${m.to}` : m.to ? `To ${m.to}` : m.from.name;
  return `
  <li class="row ${unread ? 'row--unread' : ''} ${selected ? 'row--checked' : ''} ${open ? 'row--open' : ''} ${state === 'arrive' && i === 0 ? 'row--arriving' : ''} ${state === 'swipe' && i === 1 ? 'row--swiping' : ''} ${state === 'swipe' && i === 3 ? 'row--swiping-left' : ''}" data-id="${m.id}">
    <div class="row__under row__under--archive" aria-hidden="true">${I('archive')}<span>Archive</span></div>
    <div class="row__under row__under--bin" aria-hidden="true"><span>Bin</span>${I('trash-2')}</div>
    <div class="row__body">
      <span class="row__node">${unread ? '<span class="sr-only">Unread</span>' : ''}</span>
      <button type="button" class="row__pick" role="checkbox" aria-checked="${selected}" aria-label="Select ${m.subject}">${avatar(m.from)}<span class="row__tick">${I('check')}</span></button>
      <a class="row__link" title="${who.replace(/<[^>]*>/g, '')} · ${m.subject} · ${m.snippet}" href="${m.draft ? href('compose') : href('conversation', m.app ? 'program' : 'default')}">
        <span class="row__who">${who}${m.count ? ` <span class="row__count">${m.count}</span>` : ''}</span>
        <span class="row__subject">${m.subject}</span>
        <span class="row__third">${extras(m)}<span class="row__snippet">${m.snippet}</span></span>
      </a>
      <span class="row__meta">${extras(m)}</span>
      <span class="row__time" title="${timestamp(m.time)}">${m.time}</span>
      ${m.draft ? '' : `<button type="button" class="row__star ${m.star ? 'row__star--on' : ''}" aria-pressed="${!!m.star}" aria-label="Star" title="Star (S)">${I('star', 'icon--sm')}</button>`}
      <span class="row__actions">${rowActions(m, screen)}</span>
    </div>
  </li>`;
};
const rows = (items, screen, state, paneState = state) => {
  let group = '';
  return items.map((m, i) => (m.group !== group ? `<li class="group">${(group = m.group)}</li>` : '') + row(m, i, screen, state, paneState)).join('');
};

const EMPTY = {
  inbox: ['inbox', 'No mail yet', 'Send the first one, or connect Tutti and it will write to you here.', link('compose', 'Write a message', 'default', 'primary')],
  starred: ['star', 'Nothing starred', 'Star a conversation, or press S, to keep it close.'],
  sent: ['send', 'Nothing sent yet', 'Messages you send appear here.'],
  drafts: ['file-text', 'No drafts', 'Anything you start writing is saved here by itself.'],
  archive: ['archive', 'Nothing here yet', 'Every message outside spam and bin appears here.'],
  spam: ['shield-check', 'No spam', 'Only people and programs in your home can write to you.'],
  bin: ['trash-2', 'The bin is empty', 'Mail here is removed for good after 30 days.'],
  label: ['tag', 'No mail with this label', 'Press L on a conversation to add it.'],
  search: ['search', 'No results for “boiler warranty”', 'Try fewer words. Spam and bin are searched only with in:spam or in:bin.', link('inbox', 'Clear search')],
};
const inboxZero = () => `
  <div class="zero">
    <div class="zero__art" aria-hidden="true">${BRAND.opening}</div>
    <h2 class="zero__title">All quiet at home</h2>
    <p class="zero__text">Nothing waiting. New mail slides in here by itself.</p>
  </div>`;
const skeleton = () => `<ul class="rows" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<li class="row row--skeleton"><div class="row__body"><span></span><span class="bone bone--avatar"></span><span class="row__link"><span class="bone"></span><span class="bone"></span><span class="bone bone--faint"></span></span></div></li>`).join('')}</ul><p class="sr-only" role="status">Loading mail</p>`;

export const files = (removable, state, list = D.files) => `<ul class="files">${list.map(([n, s, icon], i) => `<li class="file ${state === 'attach' && i === 2 ? 'file--uploading' : ''}"><span class="file__icon file__icon--${icon}">${I(icon)}</span><span class="file__text" title="${n}"><b>${n}</b><small>${state === 'attach' && i === 2 ? 'Uploading… 60%' : state === 'upload-failed' && i === 2 ? 'Upload failed' : s}</small></span>${btn(removable ? 'x' : 'download', (removable ? 'Remove ' : 'Download ') + n)}${state === 'attach' && i === 2 ? '<span class="file__progress" role="progressbar" aria-valuenow="60" aria-label="Uploading"></span>' : ''}</li>`).join('')}</ul>`;
const message = (p, time, body, extra = '', app = '', to = p === D.me ? 'to Sam' : 'to me') => `
  <article class="message ${extra}">
    <header class="message__head">${avatar(p)}<div class="message__who"><b>${p.name}</b> <small>${p.address}</small>${app ? viaMark(app) : ''}<div class="message__to">${to}</div></div><time class="message__time">${time}</time>${btn('reply', 'Reply')}${btn('ellipsis-vertical', 'More')}</header>
    <div class="message__body">${body}</div>
  </article>`;
// Sam wrote to two people, so Reply all on this thread addresses both (L2-044).
const TO_BOTH = 'to me, Avery';
function pane(screen, state, count) {
  const reading = screen === 'conversation';
  const heading = reading ? 'h1' : 'h2';
  if (state === 'loading') return `<section class="pane"><div class="thread">${reading ? '<h1 class="sr-only">Conversation</h1>' : ''}${loading('conversation', 9)}</div></section>`;
  const back = link('inbox', 'Back to inbox', 'default', 'ghost');
  if (reading && ['deleted', 'error'].includes(state)) return `<section class="pane">
    <h1 class="sr-only">Conversation</h1>${state === 'deleted'
      ? emptyState('trash-2', 'This thread was removed', 'It may still be in the bin for up to 30 days.', link('bin', 'Open bin') + back)
      : emptyState('triangle-alert', 'Conversation didn’t load', 'Check that M5 is running and try again.', link('conversation', 'Try again') + back)}</section>`;
  if (!['conversation','inbox','search'].includes(screen) || ['idle','empty','zero','selected','no-results','error'].includes(state)) {
    return `<section class="pane pane--idle"><div class="idle">${BRAND.mark}
      <p>${state === 'selected' ? count + ' selected' : 'Pick a conversation to read it here'}</p>
      <p class="idle__keys">${kbd('J')}${kbd('K')} move ${kbd('↵')} open ${kbd('?')} all shortcuts</p></div></section>`;
  }
  let subject = `Furnace filter and the thermostat schedule ${tag('house')}`;
  let body = `${message(D.me, 'Yesterday, 19:40', '<p>Can you check the filter when you are down there? The hallway has felt dusty.</p>', 'message--earlier')}
        ${message(D.people.sam, 'Today, 06:05', `<p>Morning. I swapped the filter. The old one was due, to put it kindly.</p><p>I also changed the thermostat so weekends start an hour later. The new schedule is attached, with a photo of the filter size for next time.</p><ul><li>Weekdays: 20° from 06:00</li><li>Weekends: 20° from 07:00</li><li>Nights: 17°</li></ul><p>Shout if the mornings are too cold.</p><p class="message__sign">Sam</p>${state === 'partial' ? notice('warning', 'Attachments didn’t load.', link('conversation', 'Retry')) : files(false)}`, '', '', TO_BOTH)}`;
  let status = '';
  if (reading && state === 'offline') status = offline(screen);
  if (state === 'collapsed') body = [['Sam', 'Friday', 'What size is the old filter?', 'Can you check the label on the side?'],
    ['Quinntyne', 'Yesterday', 'Can you check the filter when you are down there?', 'Can you check the filter when you are down there? The hallway has felt dusty.']]
    .map(([who, when, line, text]) => `<details class="message message--collapsed"><summary><b>${who}</b><span>${line}</span><time>${when}</time></summary><p>${text}</p></details>`).join('')
    + body.slice(body.lastIndexOf('<article'));
  if (state === 'archived') status = notice('success', 'Archived in All mail.', link('inbox', 'Move to inbox'));
  if (state === 'edge') subject = `Thermostat and ventilation schedule for alternating weekends and winter holidays ${tag('house')} ${tag('garden')} ${tag('receipts')}`;
  if (state === 'attachments') body = message(D.people.sam, 'Today, 06:05', `<p>Here are the new schedule, filter size and energy log.</p>${files(false)}`, '', '', TO_BOTH);
  if (state === 'blocked') status = notice('info', 'External images are blocked to keep your activity private.');
  if (state === 'program') {
    subject = `${all[0].subject} ${tag(all[0].labels[0])}`;
    body = message(D.people.tutti, 'Today, 07:12', `<p>${all[0].snippet}</p>`, '', 'tutti-jobs');
  }
  // A result opened from a search keeps the query in the box, so it needs a way to clear it (L2-039).
  const searched = reading ? `<template data-searched><a class="icon-button icon-button--sm" href="${href('inbox')}" aria-label="Clear search">${I('x')}</a></template>` : '';
  return `<section class="pane" aria-label="Conversation">${searched}
    <div class="pane__bar"><a class="icon-button pane__back" href="${href('inbox')}" aria-label="Back to list">${I('arrow-left')}</a>${btn('archive', 'Archive (E)')}${btn('trash-2', 'Bin (#)')}${btn('mail', 'Mark unread (U)')}${btn('tag', 'Label (L)')}<span class="toolbar__spacer"></span><span class="pane__position">${state === 'program' ? '1' : '3'} of ${state === 'ungrouped' ? 14 : 12}</span>${btn('chevron-left', 'Newer (K)')}${btn('chevron-right', 'Older (J)')}</div>
    <div class="pane__scroll"><div class="thread">
      <${heading} class="thread__subject">${subject}</${heading}>
      ${status}
      <div class="thread__messages">${body}</div>
      <div class="quick">${button('Reply', 'secondary', 'reply')}${button('Reply all', 'ghost', 'reply-all')}${button('Forward', 'ghost', 'forward')}</div>
    </div></div>
  </section>`;
};

const offline = (id) => notice('warning', 'Can’t reach M5. Showing mail from 07:14. Writing is kept here and saved when M5 is back.', link(id, 'Retry'));

function toolbar(id, state, title, count, paneState = state) {
  const heading = id === 'conversation' ? 'b' : 'h1';
  if (state === 'selected') return `<div class="toolbar toolbar--selection">
    ${btn('square-minus', 'Clear selection')}<h1 class="toolbar__title">${count} selected</h1>
    <span class="toolbar__spacer"></span>${selectionActions(id)}</div>`;
  const number = ['loading','error','empty','no-results','zero'].includes(state) ? '' :
    ['inbox', 'conversation'].includes(id) ? (marksRead(id, paneState) ? '2 unread' : '3 unread') : id === 'search' ? (state === 'long' ? '1,284' : count) + ' results' : state === 'long' ? '1,284' : count;
  const emptying = !['bin', 'spam'].includes(id) || !number ? ''
    : state === 'confirm' ? link(id, 'Delete for good', 'empty', 'danger') + link(id, 'Keep', 'default', 'ghost')
    : link(id, `Empty ${id}`, 'confirm', 'ghost');
  const nothing = ['loading', 'error', 'empty', 'no-results', 'zero'].includes(state);
  return `<div class="toolbar">${btn('square', 'Select all', nothing ? 'disabled' : '')}<${heading} class="toolbar__title">${title}</${heading}>
    <span class="toolbar__sub">${state === 'confirm' ? '' : number}</span><span class="toolbar__spacer"></span>
    ${emptying}
    ${state === 'confirm' ? '' : `${btn('refresh-cw', 'Check for new mail')}<span class="topbar__wide">${btn('rows-3', 'Change density')}</span>`}</div>`;
}

export function mailbox(id, state, banner = '') {
  const [title, original] = VIEWS[id];
  const items = [...original];
  const listState = id === 'conversation' && state !== 'program' ? 'default' : state;
  if (listState === 'ungrouped') items.splice(0, items.length, ...ungrouped(items));
  if (listState === 'edge') {
    // Sent and Drafts list single messages, so their long name is the recipient and there is no count.
    const who = 'ليلى عبد الرحمن';
    const single = id === 'sent' || id === 'drafts';
    items[0] = { ...items[0], ...(single ? { to: who, from: {name:who,tone:'teal'} } : { count: '1,024', from: {name:who,tone:'teal'} }),
      subject:'Thermostat and ventilation schedule for alternating weekends and winter holidays', labels:['house','garden','receipts'] };
  }
  const count = listState === 'selected' ? Math.min(items.length, id === 'inbox' ? 3 : 4) : items.length;
  let body = `<ul class="rows">${rows(items, id, listState, state)}</ul>`;
  if (listState === 'loading') body = skeleton();
  if (listState === 'error') body = emptyState('triangle-alert', 'Mail didn’t load', 'M5 answered with an error. Your mail is safe there. Try again.', link(id, 'Try again', 'default', 'primary'));
  if (listState === 'zero') body = inboxZero();
  if (listState === 'empty' || listState === 'no-results') {
    const [icon, heading, copy, action] = id === 'search' && state === 'empty'
      ? ['search', 'Find a message', 'Use a name, a subject or a phrase to search mail.', link('inbox', 'See suggestions', 'suggest')]
      : EMPTY[id];
    body = emptyState(icon, heading, copy, action);
  }
  if (listState === 'offline') banner = offline(id);
  if (listState === 'partial') banner = notice('warning', 'Label counts are unavailable. You can still read mail.', link('inbox', 'Retry'));
  const filter = id === 'search' && state !== 'empty' ? `<div class="filters" role="group" aria-label="Search filters">
    <a class="chip chip--on" href="${href('inbox')}" aria-label="Clear search">${state === 'no-results' ? 'boiler warranty' : 'from:sam'} ${I('x','icon--sm')}</a>
    <span class="chip">has:attachment</span><span class="chip">is:unread</span><span class="chip">Any date</span></div>` : '';
  // Ticking or clearing rows swaps between the two toolbars (L2-038).
  const spare = body.startsWith('<ul class="rows">')
    ? `<template data-toolbar>${toolbar(id, listState === 'selected' ? 'default' : 'selected', title, listState === 'selected' ? items.length : 0, state).replace(/<(\/?)h1\b/g, '<$1b')}</template>` : '';
  return `<section class="list" aria-label="${title}">${toolbar(id, listState, title, count, state)}${spare}${banner}
    ${['spam','bin'].includes(id) ? `<p class="note">${I('clock', 'icon--sm')}Mail here is removed for good after 30 days.</p>` : ''}
    ${filter}<div class="list__scroll" tabindex="0" role="region" aria-label="${title} messages">${body}</div></section>
    ${pane(id, state, count)}`;
}
