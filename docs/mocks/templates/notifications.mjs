import { btn, kbd, link, notice, href } from './ui.mjs';

export function notifications(id, state) {
  if (id === 'permission') return notice(state === 'with-action' ? 'info' : state, {
    info:'Desktop alerts are off. You can still read new messages in Inbox.',
    success:'Alerts are on while Tutti Mail is open.',
    warning:'Alerts are blocked. Review this browser’s site permissions.',
    danger:'This device couldn’t enable alerts. Check your browser settings and try again.',
    'with-action':'Get alerts when new messages arrive on this device?',
  }[state], link('notifications', state === 'with-action' ? 'Enable alerts' : 'Review settings',state === 'with-action' ? 'success' : 'default'));
  if (id === 'mail-banner') return notice(({persistent:'warning','with-action':'info'})[state] || state, {
    info:'Checking for mail that arrived while M5 was offline.',
    success:'Reconnected to M5. All messages are up to date.',
    warning:'The connection is slow. Your draft is still on this device.',
    danger:'M5 has no space for new mail. Ask the owner to free space and retry.',
    persistent:'M5 is offline. Showing mail from 07:14. Reconnect to send.',
    'with-action':'Three new conversations are waiting.',
  }[state], link('inbox',state === 'with-action' ? 'Show mail' : 'Check again'));
  return '';
}

export function toast(text, action, target, kind = 'info', timer = false) {
  return `<div class="toast toast--${kind}"${kind === 'danger' ? ' role="alert"' : ''}>
    <span>${text}</span>${action ? `<a class="toast__action" href="${target}"${action === 'Undo' ? ' data-undo' : ''}>${action}${action === 'Undo' ? kbd('Z') : ''}</a>` : ''}
    ${btn('x','Dismiss','data-dismiss')}${timer ? '<span class="toast__timer" aria-hidden="true"></span>' : ''}</div>`;
}
export function updates(state) {
  const examples = {
    delivered: toast('Message delivered to Sam.', 'View sent', href('sent'), 'success'),
    info: toast('New mail from Tutti.', 'View', href('conversation','program')),
    success: toast('Conversation archived.', 'Undo', href('inbox'), 'success', true),
    warning: toast('Draft saved on this device only.', 'Open', href('compose','offline'), 'warning'),
    danger: toast('Mail didn’t sync.', 'Retry', href('inbox'), 'danger'),
    'with-action': toast('Sending in 8 seconds…', 'Undo', href('compose'), 'info', true),
    undone: toast('Not sent. It is a draft again.', 'Open draft', href('compose'), 'info'),
    'already-sent': toast('It has already been sent.', 'View sent', href('sent'), 'danger'),
    refused: toast('Conversation could not be archived. M5 answered with an error.', '', '', 'danger'),
    'send-failed': toast('Not sent. M5 couldn’t deliver it. It is in your drafts.', 'Open drafts', href('drafts'), 'danger'),
  };
  return state === 'stacked' ? examples.info + examples.success + examples.warning : examples[state];
}
