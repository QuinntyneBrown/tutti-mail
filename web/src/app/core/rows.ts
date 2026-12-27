// One line of the list, whatever it came from.
import { nameOf } from './format';
import type { Address, ConversationSummary, Draft, MessageSummary } from './types';
import type { ListMode, View } from './view';

export interface Row {
  id: string;
  kind: ListMode;
  conversationId: string | null;
  /** Whose avatar the row shows. */
  face: Address;
  who: string;
  subject: string;
  snippet: string;
  date: number;
  unread: boolean;
  count: number;
  labels: string[];
  attachment: boolean;
  app: string | null;
  messageId?: string;
}

const first = (name: string) => name.split(' ')[0];

export function fromConversation(item: ConversationSummary, me: string): Row {
  const others = item.participants.filter((p) => p.address.toLowerCase() !== me.toLowerCase());
  const face = others.at(-1) ?? item.participants.at(-1) ?? { address: me };
  const who = others.length > 1 ? others.map((p) => first(nameOf(p))).join(', ') : others.length ? nameOf(others[0]) : 'Me';
  return {
    id: item.id,
    kind: 'conversations',
    conversationId: item.id,
    face,
    who,
    subject: item.subject || '(no subject)',
    snippet: item.snippet,
    date: Date.parse(item.date),
    unread: item.unreadCount > 0,
    count: item.messageCount,
    labels: item.labels,
    attachment: item.hasAttachments,
    app: item.sentByApp ?? null,
  };
}

export function fromMessage(item: MessageSummary, view: View): Row {
  const to = item.to.map((a) => nameOf(a)).join(', ');
  const sent = view.name === 'sent';
  return {
    id: item.id,
    kind: 'messages',
    conversationId: item.conversationId,
    face: (sent && item.to[0]) || item.from,
    who: sent ? `To ${to}` : nameOf(item.from),
    subject: item.subject || '(no subject)',
    snippet: item.snippet,
    date: Date.parse(item.date),
    unread: !item.read,
    count: 1,
    labels: item.labels,
    attachment: item.hasAttachments,
    app: item.sentByApp ?? null,
  };
}

export function fromDraft(draft: Draft, me: Address, names: (address: string) => string): Row {
  const to = [...(draft.content.to ?? []), ...(draft.content.cc ?? []), ...(draft.content.bcc ?? [])];
  return {
    id: draft.id,
    kind: 'drafts',
    conversationId: draft.conversationId ?? null,
    face: to.length ? { address: to[0], name: names(to[0]) } : me,
    who: to.length ? to.map(names).join(', ') : 'No recipient',
    subject: draft.content.subject || '(no subject)',
    snippet: (draft.content.text ?? '').replace(/\s+/g, ' ').trim().slice(0, 160),
    date: Date.parse(draft.updatedAt),
    unread: false,
    count: 1,
    labels: [],
    attachment: draft.attachments.some((a) => !a.inline),
    app: null,
  };
}
