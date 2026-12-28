import { inject, Injectable } from '@angular/core';
import { Connection } from './connection';
import { LabelStore } from './labels';
import { MailStore } from './mail';
import { Notifications } from './notifications';
import { SessionStore } from './session';
import { Threads } from './threads';

const TYPES = ['message.created', 'message.updated', 'message.deleted', 'labels.changed', 'drafts.changed', 'submission.updated', 'account.updated', 'resync'];

interface Change {
  type: string;
  messageId?: string;
  conversationId?: string;
  submissionId?: string;
}

/** Changes from the server, from this tab, another tab, another device or a program (TM-031). */
@Injectable({ providedIn: 'root' })
export class LiveEvents {
  private readonly session = inject(SessionStore);
  private readonly mail = inject(MailStore);
  private readonly labels = inject(LabelStore);
  private readonly threads = inject(Threads);
  private readonly connection = inject(Connection);
  private readonly notifications = inject(Notifications);
  private source?: EventSource;
  private queue: Change[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  private readonly submissionListeners: ((id: string) => void)[] = [];

  constructor() {
    this.session.onEnd(() => this.stop());
    this.connection.onBack(() => {
      if (!this.session.account()) return;
      // A stream that gave up does not come back by itself.
      if (this.source?.readyState === EventSource.CLOSED) this.stop();
      this.start();
      this.queue.push({ type: 'resync' });
      this.schedule();
    });
  }

  onSubmission(listener: (id: string) => void): void {
    this.submissionListeners.push(listener);
  }

  start(): void {
    if (this.source) return;
    const source = new EventSource('/api/v1/events');
    this.source = source;
    // A stream without a cursor starts at the newest event. Catch deliveries made since
    // the tab began reading its inbox, without treating existing mail as a notification.
    source.onopen = () => {
      if (this.mail.loaded() || this.mail.loading()) void this.mail.refresh();
      void this.labels.load().catch(() => {});
    };
    for (const type of TYPES)
      source.addEventListener(type, (event) => {
        const message = event as MessageEvent<string>;
        if (message.lastEventId) source.onopen = null; // Subsequent connections can replay from this ID.
        this.queue.push(JSON.parse(message.data) as Change);
        this.schedule();
      });
    // The server closes the stream when the session ends, so ask: a refusal signs this tab out too.
    source.onerror = () =>
      void this.connection.check().then(() => {
        if (this.connection.online() && this.session.account()) void this.session.reload().catch(() => {});
      });
  }

  stop(): void {
    this.source?.close();
    this.source = undefined;
  }

  private schedule(): void {
    this.timer ??= setTimeout(() => this.apply(), 60);
  }

  private apply(): void {
    this.timer = undefined;
    const changes = this.queue.splice(0);
    const conversations = new Set<string>();
    let lists = false;
    let labels = false;
    for (const change of changes) {
      if (change.conversationId) conversations.add(change.conversationId);
      if (change.type === 'message.created' && change.messageId) void this.notifications.arrived(change.messageId);
      if (change.type.startsWith('message.') || change.type === 'drafts.changed' || change.type === 'resync') lists = true;
      if (change.type === 'labels.changed' || change.type === 'drafts.changed' || change.type === 'resync') labels = true;
      if (change.type === 'account.updated' || change.type === 'resync') void this.session.reload().catch(() => {});
      if (change.type === 'submission.updated') for (const listener of this.submissionListeners) listener(change.submissionId!);
    }
    if (changes.some((c) => c.type === 'resync')) {
      this.threads.forgetAll();
      void this.threads.reload();
    } else if (conversations.size) void this.threads.changed(conversations);
    if (lists) {
      this.mail.forgetOthers();
      void this.mail.refresh(conversations);
    }
    if (labels) void this.labels.load().catch(() => {});
  }
}
