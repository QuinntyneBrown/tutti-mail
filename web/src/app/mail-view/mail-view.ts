import { Component, computed, effect, inject, input, OnDestroy, untracked, ViewEncapsulation } from '@angular/core';
import { MailStore } from '../core/mail';
import { Threads } from '../core/threads';
import { Ui } from '../core/ui';
import type { View, ViewName } from '../core/view';
import { MessageList } from '../message-list/message-list';
import { Thread } from '../thread/thread';

/** The list and the reading pane, driven by the address bar. */
@Component({
  selector: 'app-mail-view',
  imports: [MessageList, Thread],
  templateUrl: './mail-view.html',
  styleUrl: './mail-view.scss',
  encapsulation: ViewEncapsulation.None,
})
export class MailView implements OnDestroy {
  private readonly mail = inject(MailStore);
  private readonly threads = inject(Threads);
  private readonly ui = inject(Ui);
  readonly view = input.required<ViewName>();
  readonly labelId = input<string>();
  readonly conversationId = input<string>();
  readonly q = input<string>();

  private readonly wanted = computed<View>(() => ({ name: this.view(), labelId: this.labelId(), query: this.view() === 'search' ? (this.q() ?? '') : undefined }), {
    equal: (a, b) => a.name === b.name && a.labelId === b.labelId && a.query === b.query,
  });

  constructor() {
    effect(() => {
      const view = this.wanted();
      untracked(() => {
        this.ui.clear();
        void this.mail.open(view);
      });
    });
    effect(() => {
      const id = this.conversationId() ?? null;
      untracked(() => {
        void this.threads.open(id);
        const row = this.mail.rows().find((r) => r.conversationId === id);
        if (row) this.ui.cursor.set(row.id);
      });
    });
  }

  ngOnDestroy(): void {
    void this.threads.open(null);
    this.ui.clear();
  }
}
