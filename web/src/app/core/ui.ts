import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api';
import { Compose } from './compose';
import { MailStore } from './mail';
import { fromConversation, type Row } from './rows';
import { SessionStore } from './session';
import { Threads } from './threads';
import { Toasts } from './toast';
import type { Action } from './types';
import { viewPath } from './view';

export type Overlay = 'palette' | 'shortcuts' | 'labels' | null;

/** What the person is pointing at, and what they can do with it, the same from a button, a key or the palette. */
@Injectable({ providedIn: 'root' })
export class Ui {
  private readonly router = inject(Router);
  private readonly api = inject(Api);
  private readonly mail = inject(MailStore);
  private readonly threads = inject(Threads);
  private readonly session = inject(SessionStore);
  private readonly compose = inject(Compose);
  private readonly toasts = inject(Toasts);

  readonly overlay = signal<Overlay>(null);
  readonly drawer = signal(false);
  /** The row the keyboard is on. */
  readonly cursor = signal<string | null>(null);
  /** Counts keyboard moves, so that the list scrolls to the cursor and gives it focus. */
  readonly moved = signal(0);
  readonly selection = signal<ReadonlySet<string>>(new Set());
  readonly selected = computed(() => this.mail.rows().filter((row) => this.selection().has(row.id)));
  /** Set by the search box, for the `/` key. */
  focusSearch: () => void = () => {};

  private readonly openRow = computed(() => this.mail.rows().find((row) => row.conversationId === this.threads.openId() && row.kind !== 'drafts'));

  constructor() {
    this.session.onEnd(() => {
      this.overlay.set(null);
      this.drawer.set(false);
      this.clear();
    });
    // What is read on screen is marked read.
    effect(() => {
      const conversation = this.threads.current();
      if (!conversation || conversation.id !== this.threads.openId()) return;
      const unread = conversation.messages.filter((m) => !m.read);
      if (!unread.length) return;
      untracked(() => {
        for (const message of unread) message.read = true;
        for (const row of this.mail.rows())
          if (row.conversationId === conversation.id && row.unread) this.mail.patch(row.id, (r) => ({ ...r, unread: false }));
        void this.api.post('/actions', { action: 'markRead', messageIds: unread.map((m) => m.id) }).catch(() => {});
      });
    });
    // Undo goes back to what came back, in the list and in the pane that had moved on from it.
    effect(() => {
      const restored = this.mail.restored();
      if (restored) untracked(() => void this.returnTo(restored.ids, restored.done));
    });
    // A search typed into the box lands on its first result, so that Enter opens it.
    effect(() => {
      const wanted = this.sought();
      const view = this.mail.view();
      if (wanted === null || view.query !== wanted || !this.mail.loaded()) return;
      untracked(() => {
        this.sought.set(null);
        const row = this.mail.rows()[0];
        if (!row || !matchMedia('(hover: hover)').matches) return;
        this.cursor.set(row.id);
        this.moved.update((n) => n + 1);
      });
    });
    // A message just sent shows in the conversation it belongs to.
    this.compose.onDelivered(() => {
      void this.mail.refresh();
      void this.threads.reload();
    });
  }

  /** Unless the person has gone somewhere else while the server was answering. */
  private async returnTo(ids: ReadonlySet<string>, done: Promise<void>): Promise<void> {
    const was = this.cursor();
    if (!was) return;
    await done;
    const row = this.mail.rows().find((r) => ids.has(r.id));
    const focused = document.activeElement;
    if (!row || this.cursor() !== was || (focused && focused !== document.body && !focused.closest(`[data-id="${CSS.escape(was)}"]`))) return;
    this.cursor.set(row.id);
    this.moved.update((n) => n + 1);
    if (this.threads.openId() && row.kind !== 'drafts') this.open(row);
  }

  clear(): void {
    this.cursor.set(null);
    this.selection.set(new Set());
  }

  open(row: Row): void {
    this.cursor.set(row.id);
    if (row.kind === 'drafts') void this.compose.openDraft(row.id).catch((error: Error) => this.toasts.error(error.message));
    else void this.router.navigate([...viewPath(this.mail.view()), 'c', row.conversationId], { queryParamsHandling: 'preserve' });
  }

  back(): void {
    void this.router.navigate(viewPath(this.mail.view()), { queryParamsHandling: 'preserve' });
  }

  toggle(id: string): void {
    this.selection.update((set) => {
      const next = new Set(set);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  selectAll(): void {
    this.selection.set(this.selection().size ? new Set() : new Set(this.mail.rows().map((row) => row.id)));
  }

  newest(): Row | undefined {
    const rows = this.mail.rows();
    return rows.find((row) => row.unread) ?? rows[0];
  }

  /** Moves to the next or previous conversation; an open one follows. */
  move(step: 1 | -1): void {
    const rows = this.mail.rows();
    if (!rows.length) return;
    const from = this.cursor() ?? this.openRow()?.id;
    const at = rows.findIndex((row) => row.id === from);
    const next = rows[at < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, at + step))];
    this.cursor.set(next.id);
    this.moved.update((n) => n + 1);
    if (this.threads.openId() && next.kind !== 'drafts') this.open(next);
  }

  /** The rows an action is about: the ticked ones, else the one the keyboard is on, else the open one. */
  targets(): Row[] {
    if (this.selected().length) return this.selected();
    const cursor = this.mail.rows().find((row) => row.id === this.cursor());
    if (cursor) return [cursor];
    const open = this.openRow();
    if (open) return [open];
    const conversation = this.threads.current();
    if (!conversation) return [];
    const last = conversation.messages.at(-1)!;
    return [
      fromConversation(
        {
          id: conversation.id,
          subject: conversation.subject,
          snippet: last.snippet,
          participants: conversation.messages.map((m) => m.from),
          date: last.date,
          messageCount: conversation.messages.length,
          unreadCount: conversation.messages.filter((m) => !m.read).length,
          labels: [...new Set(conversation.messages.flatMap((m) => m.labels))],
          hasAttachments: false,
        },
        this.session.me(),
      ),
    ];
  }

  async act(action: Action, rows = this.targets(), labelId?: string): Promise<void> {
    if (!rows.length) return;
    if (rows[0].kind === 'drafts') {
      if (action === 'bin' || action === 'deleteForever') await this.mail.discardDrafts(rows);
      return;
    }
    const before = this.mail.rows();
    const ids = new Set(rows.map((row) => row.id));
    const cursor = this.cursor();
    const touchesCursor = cursor !== null && ids.has(cursor);
    const open = this.threads.openId();
    const touchesOpen = rows.some((row) => row.conversationId === open);
    const done = this.mail.act(action, rows, labelId);
    const leaves = !this.mail.rows().some((row) => ids.has(row.id) && !this.mail.leaving().has(row.id));
    this.selection.set(new Set());
    if (leaves) {
      // The cursor goes to the next row, or the previous one at the end.
      const at = before.findIndex((row) => ids.has(row.id));
      const available = (row: Row) => !ids.has(row.id) && !this.mail.leaving().has(row.id);
      const next = before.slice(at + 1).find(available) ?? before.slice(0, Math.max(at, 0)).findLast(available);
      if (touchesCursor) {
        this.cursor.set(next?.id ?? null);
        this.moved.update((n) => n + 1);
      }
      // A second archive can reach the new cursor before the router opens its conversation.
      if (open && (touchesOpen || touchesCursor)) {
        if (next && next.kind !== 'drafts' && matchMedia('(min-width: 75rem)').matches) this.open(next);
        else this.back();
      }
    } else if (action === 'markUnread' && touchesOpen) this.back();
    await done;
    if (open && this.threads.openId() === open) await this.threads.changed(new Set([open]));
  }

  toggleRead(rows = this.targets()): void {
    void this.act(rows.some((row) => row.unread) ? 'markRead' : 'markUnread', rows);
  }

  toggleStar(rows = this.targets()): void {
    void this.act(rows.every((row) => row.labels.includes('starred')) ? 'unstar' : 'star', rows);
  }

  chooseLabels(): void {
    if (this.targets().length) this.overlay.set('labels');
  }

  reply(all = false): void {
    const message = this.threads.current()?.messages.at(-1);
    if (message) this.compose.reply(message, all);
  }

  forward(): void {
    const message = this.threads.current()?.messages.at(-1);
    if (message) void this.compose.forward(message);
  }

  write(): void {
    this.compose.write();
  }

  undo(): void {
    this.toasts.undo();
  }

  /** The query of a search typed into the box, until its results are in. */
  private readonly sought = signal<string | null>(null);

  search(query: string, typed = false): void {
    this.sought.set(typed ? query.trim() : null);
    if (query.trim()) void this.router.navigate(['/search'], { queryParams: { q: query.trim() } });
    else void this.router.navigate(['/inbox']);
  }

  go(path: string): void {
    void this.router.navigateByUrl(path);
  }
}
