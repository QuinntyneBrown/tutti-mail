import { computed, inject, Injectable, signal } from '@angular/core';
import { Api, ApiError, messageOf } from './api';
import { reducedMotion, nameOf } from './format';
import { LabelStore } from './labels';
import { fromConversation, fromDraft, fromMessage, type Row } from './rows';
import { SessionStore } from './session';
import { Toasts } from './toast';
import type { Action, ActionRequest, Address, Conversation, ConversationSummary, Draft, MessageSummary, Page } from './types';
import { modeOf, queryOf, type View } from './view';

export const PAGE_SIZE = 100;

interface Loaded {
  rows: Row[];
  total: number;
  cursor: string | null;
  complete: boolean;
  scroll: number;
}

const INVERSE: Partial<Record<Action, Action>> = {
  archive: 'moveToInbox',
  moveToInbox: 'archive',
  bin: 'restore',
  restore: 'bin',
  spam: 'notSpam',
  notSpam: 'spam',
  markRead: 'markUnread',
  markUnread: 'markRead',
  star: 'unstar',
  unstar: 'star',
  addLabel: 'removeLabel',
  removeLabel: 'addLabel',
};

const DONE: Record<Action, string> = {
  archive: 'archived',
  moveToInbox: 'moved to the inbox',
  bin: 'moved to the bin',
  restore: 'restored',
  deleteForever: 'deleted for good',
  markRead: 'marked as read',
  markUnread: 'marked as unread',
  star: 'starred',
  unstar: 'unstarred',
  spam: 'reported as spam',
  notSpam: 'moved out of spam',
  addLabel: 'labelled',
  removeLabel: 'unlabelled',
};

/** Whether the action takes a row out of the view it is in. */
export function removes(action: Action, view: View, labelId?: string): boolean {
  const name = view.name;
  switch (action) {
    case 'archive':
      return name === 'inbox';
    case 'moveToInbox':
      return name === 'spam' || name === 'bin';
    case 'bin':
      return name !== 'bin' && name !== 'drafts';
    case 'spam':
      return name !== 'spam';
    case 'restore':
      return name === 'bin';
    case 'notSpam':
      return name === 'spam';
    case 'deleteForever':
      return true;
    case 'unstar':
      return name === 'starred';
    case 'removeLabel':
      return name === 'label' && view.labelId === labelId;
    default:
      return false;
  }
}

/** The row as it will look once the server has done the action. */
export function patched(row: Row, action: Action, labelId?: string): Row {
  const labels = new Set(row.labels);
  switch (action) {
    case 'markRead':
      return { ...row, unread: false };
    case 'markUnread':
      return { ...row, unread: true };
    case 'star':
      labels.add('starred');
      break;
    case 'unstar':
      labels.delete('starred');
      break;
    case 'archive':
      labels.delete('inbox');
      break;
    case 'moveToInbox':
      labels.add('inbox');
      break;
    case 'addLabel':
      labels.add(labelId!);
      break;
    case 'removeLabel':
      labels.delete(labelId!);
      break;
    default:
      return row;
  }
  return { ...row, labels: [...labels] };
}

/** The mail on screen: pages from the server, changed at once by what the person does. */
@Injectable({ providedIn: 'root' })
export class MailStore {
  private readonly api = inject(Api);
  private readonly session = inject(SessionStore);
  private readonly labels = inject(LabelStore);
  private readonly toasts = inject(Toasts);

  readonly view = signal<View>({ name: 'inbox' });
  readonly rows = signal<Row[]>([]);
  readonly total = signal(0);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly failed = signal<string | null>(null);
  readonly leaving = signal<ReadonlySet<string>>(new Set());
  /** What undo is putting back into the view being looked at; `done` settles once the server agrees. */
  readonly restored = signal<{ ids: ReadonlySet<string>; done: Promise<void> } | null>(null);
  /** Rows that came in by themselves since the list was shown, to slide them in. */
  readonly arrived = signal<ReadonlySet<string>>(new Set());
  /** Set when something left the inbox and left it empty. */
  readonly emptied = signal(false);
  readonly mode = computed(() => modeOf(this.view(), this.session.settings().conversationView));
  readonly hasMore = signal(false);
  private readonly names = signal<ReadonlyMap<string, string>>(new Map());

  private readonly cache = new Map<string, Loaded>();
  private key = '';
  private cursor: string | null = null;
  /** Rows an action has taken away, until the server has done it, so that a refresh does not bring them back. */
  private readonly hidden = new Set<string>();
  private generation = 0;
  private latestRefresh = 0;
  private appliedRefresh = 0;
  private more?: Promise<void>;

  constructor() {
    this.session.onEnd(() => {
      this.generation++;
      this.latestRefresh++;
      this.loading.set(false);
      this.cache.clear();
      this.key = '';
      this.rows.set([]);
      this.loaded.set(false);
    });
  }

  private keyOf(view: View): string {
    return JSON.stringify([view.name, view.labelId, view.query, this.session.settings().conversationView]);
  }

  scrollOf(): number {
    return this.cache.get(this.key)?.scroll ?? 0;
  }

  rememberScroll(scroll: number): void {
    const entry = this.cache.get(this.key);
    if (entry) entry.scroll = scroll;
  }

  /** Shows a view: what was last seen at once, then the server's answer. */
  async open(view: View): Promise<void> {
    const key = this.keyOf(view);
    if (key === this.key && this.loaded()) return void this.refresh();
    this.key = key;
    this.generation++;
    this.more = undefined;
    const cached = this.cache.get(key);
    this.view.set(view);
    this.rows.set(cached?.rows ?? []);
    this.total.set(cached?.total ?? 0);
    this.cursor = cached?.cursor ?? null;
    this.hasMore.set(!!this.cursor);
    this.loaded.set(!!cached);
    this.failed.set(null);
    this.emptied.set(false);
    this.arrived.set(new Set());
    await this.refresh();
  }

  private async page(cursor: string | null): Promise<{ rows: Row[]; total: number; cursor: string | null }> {
    const view = this.view();
    const mode = this.mode();
    if (mode === 'drafts') {
      const [page] = await Promise.all([this.api.get<Page<Draft>>('/drafts', { cursor, limit: PAGE_SIZE }), this.directory()]);
      const account = this.session.account()!;
      const me = { address: account.address, name: account.displayName };
      const names = (address: string) => this.names().get(address.toLowerCase()) ?? address;
      return { rows: page.items.map((d) => fromDraft(d, me, names)), total: page.items.length, cursor: page.nextCursor };
    }
    const query = { ...queryOf(view), cursor, limit: PAGE_SIZE };
    if (mode === 'messages') {
      const page = await this.api.get<Page<MessageSummary>>('/messages', query);
      return { rows: page.items.map((m) => fromMessage(m, view)), total: page.total!, cursor: page.nextCursor };
    }
    const page = await this.api.get<Page<ConversationSummary>>('/conversations', query);
    return { rows: page.items.map((c) => fromConversation(c, this.session.me())), total: page.total!, cursor: page.nextCursor };
  }

  private async directory(): Promise<void> {
    const { items } = await this.api.get<{ items: Address[] }>('/directory', {});
    this.names.set(new Map(items.map((a) => [a.address.toLowerCase(), nameOf(a)])));
  }

  /**
   * Reads the first page again and merges it, keeping what was loaded further down. Conversations changed
   * further down than the first page are read one by one.
   */
  async refresh(changed: ReadonlySet<string> = new Set()): Promise<void> {
    const generation = this.generation;
    const refresh = ++this.latestRefresh;
    this.loading.set(true);
    try {
      const fresh = await this.page(null);
      // Undo needs the row as soon as this read completes. A later request only
      // supersedes this one once its result is on screen (TM-025, TM-031).
      if (generation !== this.generation || refresh < this.appliedRefresh) return;
      this.appliedRefresh = refresh;
      const old = this.rows();
      const first = fresh.rows.filter((row) => !this.hidden.has(row.id));
      const ids = new Set(fresh.rows.map((row) => row.id));
      const last = fresh.rows.at(-1);
      // Older pages stay; anything within the first page's time that it no longer holds has gone.
      const rest = fresh.cursor && last ? old.filter((row) => !ids.has(row.id) && row.date <= last.date) : [];
      if (this.loaded()) {
        const known = new Set(old.map((row) => row.id));
        const newest = old[0]?.date ?? 0;
        const arrived = first.filter((row) => !known.has(row.id) && row.date > newest);
        if (arrived.length) this.arrived.set(new Set(arrived.map((row) => row.id)));
      }
      this.cursor = rest.length ? this.cursor : fresh.cursor;
      this.hasMore.set(!!this.cursor);
      this.rows.set([...first, ...rest]);
      this.total.set(fresh.total);
      this.loaded.set(true);
      this.failed.set(null);
      this.keep();
      await this.update(rest.filter((row) => row.conversationId && changed.has(row.conversationId)), generation);
    } catch (error) {
      if (refresh !== this.latestRefresh) return;
      // Offline keeps the mail on screen; only an answer that is an error replaces an empty list.
      if (!(error instanceof ApiError && error.status === 0) && !this.rows().length) this.failed.set(messageOf(error));
    } finally {
      if (refresh === this.latestRefresh) this.loading.set(false);
    }
  }

  /** Rows below the first page that changed: read again, and dropped if they left the view. */
  private async update(rows: Row[], generation: number): Promise<void> {
    if (this.mode() !== 'conversations') return;
    for (const row of rows.slice(0, 20)) {
      const conversation = await this.api.get<Conversation>(`/conversations/${row.id}`).catch(() => null);
      if (generation !== this.generation) return;
      const summary = conversation && summarise(conversation, this.view());
      const next = summary && fromConversation(summary, this.session.me());
      if (next) this.patch(row.id, () => next);
      else this.rows.update((list) => list.filter((r) => r.id !== row.id));
    }
    this.keep();
  }

  /** The next page, fetched before the person gets to the end. */
  loadMore(): Promise<void> {
    if (!this.cursor || this.more) return this.more ?? Promise.resolve();
    const generation = this.generation;
    this.more = this.page(this.cursor)
      .then((next) => {
        if (generation !== this.generation) return;
        const known = new Set(this.rows().map((row) => row.id));
        this.rows.update((rows) => [...rows, ...next.rows.filter((row) => !known.has(row.id) && !this.hidden.has(row.id))]);
        this.cursor = next.cursor;
        this.hasMore.set(!!next.cursor);
        this.keep();
      })
      .catch(() => {})
      .finally(() => {
        if (generation === this.generation) this.more = undefined;
      });
    return this.more;
  }

  private keep(): void {
    this.cache.set(this.key, {
      rows: this.rows(),
      total: this.total(),
      cursor: this.cursor,
      complete: !this.cursor,
      scroll: this.cache.get(this.key)?.scroll ?? 0,
    });
  }

  /** Forgets other views after mail changed, so that they are read again. */
  forgetOthers(): void {
    for (const key of this.cache.keys()) if (key !== this.key) this.cache.delete(key);
  }

  patch(id: string, change: (row: Row) => Row): void {
    this.rows.update((rows) => rows.map((row) => (row.id === id ? change(row) : row)));
  }

  /**
   * Does something to some rows: the list changes at once, then the server is told. If it refuses, the list
   * goes back and the person is told why.
   */
  async act(action: Action, rows: Row[], labelId?: string, quiet = false): Promise<boolean> {
    if (!rows.length) return false;
    const view = this.view();
    const before = this.rows();
    const ids = new Set(rows.map((row) => row.id));
    const removing = removes(action, view, labelId);
    const subject = rows.length > 1 ? `${rows.length} ${this.noun()}s` : capital(this.noun());
    const label = labelId ? this.labels.byId().get(labelId)?.name : undefined;
    let undone = false;

    if (removing) {
      for (const id of ids) this.hidden.add(id);
      this.remove(ids);
    } else {
      this.rows.update((list) => list.map((row) => (ids.has(row.id) ? patched(row, action, labelId) : row)));
    }

    const request = { action, labelId, ...this.targets(rows) } satisfies ActionRequest;
    const sent = this.api.post<{ changed: string[] }>('/actions', request);

    // Offered at once; it waits for the server's answer, which names what to put back.
    const inverse = INVERSE[action];
    const announce = !quiet && inverse && !['markRead', 'markUnread', 'star', 'unstar'].includes(action);
    if (announce) {
      const done = action === 'addLabel' ? `labelled ${label}` : action === 'removeLabel' ? `no longer labelled ${label}` : DONE[action];
      this.toasts.undoable(`${subject} ${done}.`, () => {
        undone = true;
        void sent.then(({ changed }) => this.restore(view, before, ids, inverse, changed, labelId)).catch(() => {});
      });
    }

    try {
      await sent;
      this.forgetOthers();
      if (!undone && removing && view.name === 'inbox' && !this.rows().length && !this.hasMore()) this.emptied.set(true);
      return true;
    } catch (error) {
      if (this.view() === view) this.rows.set(before);
      this.toasts.error(`${subject} could not be ${action === 'deleteForever' ? 'deleted' : DONE[action]}. ${messageOf(error)}`);
      return false;
    } finally {
      for (const id of ids) this.hidden.delete(id);
      this.keep();
      void this.refresh();
    }
  }

  private async restore(view: View, before: Row[], ids: Set<string>, inverse: Action, changed: string[], labelId?: string): Promise<void> {
    if (!changed.length) return;
    for (const id of ids) this.hidden.delete(id);
    let settled!: () => void;
    if (this.view() === view) {
      this.restored.set({ ids, done: new Promise<void>((resolve) => (settled = resolve)) });
      const present = new Map(this.rows().map((row) => [row.id, row]));
      const known = new Set(before.map((row) => row.id));
      // Back to where they were, keeping what arrived since.
      this.rows.set([
        ...this.rows().filter((row) => !known.has(row.id)),
        ...before.map((row) => (ids.has(row.id) ? row : (present.get(row.id) ?? row))).filter((row) => ids.has(row.id) || present.has(row.id)),
      ]);
      this.total.update((total) => total + [...ids].filter((id) => !present.has(id)).length);
      this.emptied.set(false);
    }
    try {
      await this.api.post('/actions', { action: inverse, labelId, messageIds: changed });
    } catch (error) {
      this.toasts.error(`That could not be undone. ${messageOf(error)}`);
    }
    this.forgetOthers();
    await this.refresh();
    settled?.();
  }

  private remove(ids: Set<string>): void {
    const finish = () => {
      this.rows.update((rows) => rows.filter((row) => !(ids.has(row.id) && this.hidden.has(row.id))));
      this.leaving.update((set) => new Set([...set].filter((id) => !ids.has(id))));
    };
    this.total.update((total) => Math.max(0, total - ids.size));
    if (reducedMotion()) return finish();
    this.leaving.update((set) => new Set([...set, ...ids]));
    setTimeout(finish, 220);
  }

  private targets(rows: Row[]): { conversationIds?: string[]; messageIds?: string[] } {
    const ids = rows.map((row) => row.id);
    return rows[0].kind === 'conversations' ? { conversationIds: ids } : { messageIds: ids };
  }

  private noun(): string {
    return this.mode() === 'conversations' ? 'conversation' : this.mode() === 'drafts' ? 'draft' : 'message';
  }

  async discardDrafts(rows: Row[]): Promise<void> {
    const ids = new Set(rows.map((row) => row.id));
    const before = this.rows();
    for (const id of ids) this.hidden.add(id);
    this.remove(ids);
    try {
      await Promise.all(rows.map((row) => this.api.delete(`/drafts/${row.id}`)));
      this.toasts.show(rows.length > 1 ? `${rows.length} drafts discarded.` : 'Draft discarded.');
    } catch (error) {
      this.rows.set(before);
      this.toasts.error(`The draft could not be discarded. ${messageOf(error)}`);
    } finally {
      for (const id of ids) this.hidden.delete(id);
      void this.labels.load().catch(() => {});
      void this.refresh();
    }
  }

  /** Removes everything in the bin or spam for good, a thousand at a time. */
  async emptyFolder(label: 'bin' | 'spam'): Promise<void> {
    try {
      for (;;) {
        const page = await this.api.get<Page<MessageSummary>>('/messages', { label, limit: 200 });
        if (!page.items.length) break;
        await this.api.post('/actions', { action: 'deleteForever', messageIds: page.items.map((m) => m.id) });
      }
      this.toasts.show(label === 'bin' ? 'The bin is empty.' : 'Spam is empty.');
    } catch (error) {
      this.toasts.error(`Not everything could be deleted. ${messageOf(error)}`);
    }
    this.forgetOthers();
    await this.refresh();
  }
}

/** What the server's list would say about a conversation in this view; null when it is not in it. */
function summarise(conversation: Conversation, view: View): ConversationSummary | null {
  const hidden = view.name === 'bin' || view.name === 'spam' || view.name === 'search';
  const shown = conversation.messages.filter((m) => hidden || !m.labels.some((l) => l === 'bin' || l === 'spam'));
  const labels = new Set(shown.flatMap((m) => m.labels));
  const want = view.name === 'label' ? view.labelId! : view.name === 'all' || view.name === 'search' ? null : view.name;
  const last = shown.at(-1);
  if (!last || (want && !labels.has(want))) return null;
  return {
    id: conversation.id,
    subject: shown[0].subject,
    snippet: last.snippet,
    participants: [...new Map(shown.map((m) => [m.from.address, m.from])).values()],
    date: last.date,
    messageCount: shown.length,
    unreadCount: shown.filter((m) => !m.read).length,
    labels: [...labels],
    hasAttachments: shown.some((m) => m.hasAttachments),
    sentByApp: shown.findLast((m) => m.sentByApp)?.sentByApp,
  };
}

const capital = (word: string) => word[0].toUpperCase() + word.slice(1);
