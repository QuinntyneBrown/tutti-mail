import { Component, computed, effect, ElementRef, inject, signal, ViewEncapsulation } from '@angular/core';
import { Brand } from '../brand/brand';
import { LabelStore } from '../core/labels';
import { MailStore } from '../core/mail';
import { Threads } from '../core/threads';
import { nameOf } from '../core/format';
import { Ui } from '../core/ui';
import { Icon } from '../icon/icon';
import { MessageView } from '../message/message';

/** The reading pane: one conversation, oldest first. */
@Component({
  selector: 'section[appThread]',
  imports: [Brand, Icon, MessageView],
  templateUrl: './thread.html',
  styleUrl: './thread.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'pane',
    '[class.pane--idle]': '!threads.openId()',
    '[attr.aria-label]': "'Conversation'",
  },
})
export class Thread {
  readonly threads = inject(Threads);
  readonly ui = inject(Ui);
  readonly mail = inject(MailStore);
  private readonly labels = inject(LabelStore);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly skeleton = signal(false);

  readonly view = computed(() => this.mail.view().name);
  /** What the empty pane says about the inbox, and nothing where there is nothing to say. */
  readonly waiting = computed(() => {
    if (this.view() !== 'inbox') return '';
    const newest = this.mail.rows().find((row) => row.unread);
    if (!newest) return '';
    const count = this.labels.byId().get('inbox')?.unreadCount ?? 0;
    return `${count ? `${count} unread. ` : ''}The newest is from ${nameOf(newest.face)}.`;
  });
  /** Spam and bin keep their own messages; elsewhere they are left out of the conversation. */
  readonly messages = computed(() => {
    const all = this.threads.current()?.messages ?? [];
    const view = this.view();
    const kept = view === 'bin' || view === 'spam' || view === 'search' ? all : all.filter((m) => !m.labels.includes('bin') && !m.labels.includes('spam'));
    return kept.length ? kept : all;
  });
  readonly tags = computed(() => {
    const ids = new Set(this.messages().flatMap((m) => m.labels));
    return this.labels.own().filter((label) => ids.has(label.id));
  });
  readonly position = computed(() => {
    const at = this.mail.rows().findIndex((row) => row.conversationId === this.threads.openId());
    return at < 0 ? '' : `${at + 1} of ${this.mail.total()}`;
  });
  /** Only the last and the unread are open in a long conversation. */
  readonly collapsed = computed(() => {
    const messages = this.messages();
    return new Set(messages.length > 2 ? messages.slice(0, -1).filter((m) => m.read).map((m) => m.id) : []);
  });
  private readonly subjectOf = computed(() => this.threads.current()?.id);

  constructor() {
    effect((cleanup) => {
      if (!this.threads.openId() || this.threads.current()) return this.skeleton.set(false);
      const timer = setTimeout(() => this.skeleton.set(true), 150);
      cleanup(() => clearTimeout(timer));
    });
    effect(() => {
      if (this.subjectOf()) this.element.querySelector('.pane__scroll')?.scrollTo({ top: 0 });
    });
  }
}
