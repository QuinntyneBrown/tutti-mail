import { icons } from '../../design/build-icons.mjs';
import { D } from './data.mjs';
import { pathFor } from '../catalog.mjs';

export const href = (id, state) => '../../' + pathFor(id, state);
export const link = (id, text, state = 'default', kind = 'secondary') =>
  `<a class="button button--${kind}" href="${href(id, state)}">${text}</a>`;

export const I = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${iconPath(name)}</svg>`;

export const btn = (icon, label, extra = '') => `<button class="icon-button" type="button" aria-label="${label}" title="${label}" ${extra}>${I(icon)}</button>`;
export const button = (text, kind = 'secondary', icon = '', extra = '') => `<button class="button button--${kind}" type="button" ${extra}>${icon ? I(icon) : ''}<span>${text}</span></button>`;
export const avatar = (p, cls = '') => `<span class="avatar avatar--${p.tone} ${cls}" aria-hidden="true">${p.name.split(' ').map((w) => w[0]).join('')}</span>`;
export const tag = (id) => `<span class="tag tag--${D.labels[id][1]}">${D.labels[id][0]}</span>`;
export const viaMark = (app) => `<span class="via" title="Sent by a program with the token “${app}”"><svg class="via__glyph" viewBox="0 0 16 16" aria-hidden="true">${[[8, 2.5], [13.2, 6.3], [11.2, 12.4], [4.8, 12.4], [2.8, 6.3]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9"/>`).join('')}</svg><span class="sr-only">Sent by a program: </span><span class="via__text">${app}</span></span>`;
export const kbd = (k) => `<kbd class="kbd">${k}</kbd>`;

function iconPath(name) {
  if (!icons[name]) throw new Error('Unknown icon ' + name);
  return icons[name];
}

export const emptyState = (icon, title, text, action = '') => `<div class="empty"><span class="empty__icon">${I(icon)}</span><h2 class="empty__title">${title}</h2><p class="empty__text">${text}</p>${action}</div>`;
export const field = (label, value = '', o = {}) => {
  const id = label.toLowerCase().replace(/\W+/g, '-');
  return `<div class="field ${o.error ? 'field--invalid' : ''}"><label class="field__label" for="${id}">${label} <span class="field__required">(required)</span></label><span class="field__control"><input id="${id}" type="${o.type || 'text'}" value="${value}" ${o.placeholder ? `placeholder="${o.placeholder}" ` : ''}required ${o.max ? `maxlength="${o.max}" ` : ''}${o.error ? 'aria-invalid="true"' : ''} aria-describedby="${id}-help">${o.suffix ? `<span class="field__suffix">${o.suffix}</span>` : ''}${o.type === 'password' ? btn('eye', 'Show password') : ''}</span><small class="field__help" id="${id}-help">${o.error ? I('circle-alert', 'icon--sm') : ''}${o.error || o.help || ''}</small></div>`;
};
export const card = (title, hint, body) => `<section class="card"><header class="card__head"><h2>${title}</h2><p>${hint}</p></header>${body}</section>`;

export function notice(kind, text, action = '', icon = { danger: 'circle-alert', success: 'circle-check', warning: 'triangle-alert', info: 'info' }[kind]) {
  return `<div class="banner banner--${kind}" role="${kind === 'danger' ? 'alert' : 'status'}" aria-live="${kind === 'danger' ? 'assertive' : 'polite'}">${I(icon)}<span>${text}</span>${action}</div>`;
}

export const summary = (id, text, focus = false) =>
  `<div class="banner banner--danger" role="alert" tabindex="-1"${focus ? ' autofocus' : ''}>${I('circle-alert')}<a href="#${id}">${text}</a></div>`;

export const loading = (title, lines = 3) => `<div class="stack" aria-busy="true">
  <span class="sr-only" role="status">Loading ${title}</span>
  <span class="skeleton skeleton--title"></span>
  ${'<span class="skeleton skeleton--text"></span>'.repeat(lines)}
</div>`;

export const busyButton = (text) => button(text, 'primary', 'loader-circle', 'disabled aria-busy="true"');

export function form(content, destination, busy = false) {
  return `<form class="stack" action="${destination}" novalidate>
    <fieldset class="stack"${busy ? ' disabled' : ''}>${content}</fieldset>
  </form>`;
}
