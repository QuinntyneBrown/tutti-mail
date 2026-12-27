import { Component, computed, inject, input, linkedSignal, ViewEncapsulation } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Avatar } from '../avatar/avatar';
import { Compose } from '../core/compose';
import { fileIcon, fullTime, longTime, nameOf, size } from '../core/format';
import { SessionStore } from '../core/session';
import { Ui } from '../core/ui';
import type { Address, Message } from '../core/types';
import { Icon } from '../icon/icon';
import { Menu, type MenuItem } from '../menu/menu';
import { ViaMark } from '../via-mark/via-mark';
import { linkify } from './linkify';

/**
 * One message. Its HTML, if it has any, is only ever shown by the server inside a sandboxed frame that runs
 * nothing (TM-032).
 */
@Component({
  selector: 'article[appMessage]',
  imports: [Avatar, Icon, Menu, ViaMark],
  templateUrl: './message.html',
  styleUrl: './message.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'message', '[class.message--earlier]': 'earlier()', '[class.message--collapsed]': '!open()' },
})
export class MessageView {
  private readonly session = inject(SessionStore);
  private readonly compose = inject(Compose);
  private readonly ui = inject(Ui);
  private readonly sanitizer = inject(DomSanitizer);
  readonly message = input.required<Message>({ alias: 'appMessage' });
  readonly earlier = input(false);
  readonly collapsed = input(false);
  readonly open = linkedSignal(() => !this.collapsed());

  readonly name = computed(() => nameOf(this.message().from));
  readonly time = computed(() => longTime(this.message().date));
  readonly when = computed(() => fullTime(this.message().date));
  readonly to = computed(() => {
    const me = this.session.me();
    const names = (list: Address[]) => list.map((a) => (a.address === me ? 'me' : nameOf(a))).join(', ');
    const message = this.message();
    return [
      `to ${names(message.to) || 'no one named'}`,
      message.cc.length ? `cc ${names(message.cc)}` : '',
      message.bcc.length ? `bcc ${names(message.bcc)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  readonly paragraphs = computed(() =>
    this.message()
      .text.split(/\n{2,}/)
      .filter((p) => p.trim())
      .map(linkify),
  );
  readonly files = computed(() =>
    this.message()
      .attachments.filter((a) => !(a.inline && this.message().hasHtml))
      .map((a) => ({ ...a, icon: fileIcon(a.name, a.contentType), bytes: size(a.size) })),
  );
  readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(`/api/v1/messages/${encodeURIComponent(this.message().id)}/frame`));
  /** The frame cannot say how tall it is, since nothing in it runs: a guess from the words, to scroll within. */
  readonly height = computed(() => {
    const message = this.message();
    const lines = message.text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / 70)), 0);
    const images = message.attachments.filter((a) => a.inline).length;
    return Math.min(720, Math.max(120, lines * 24 + images * 260 + 40));
  });

  readonly menu = computed<MenuItem[]>(() => [
    { label: 'Reply all', icon: 'reply-all', run: () => this.compose.reply(this.message(), true) },
    { label: 'Forward', icon: 'forward', run: () => void this.compose.forward(this.message()) },
    { label: 'Download original', icon: 'download', href: `/api/v1/messages/${this.message().id}/raw` },
    { label: 'Move conversation to the bin', icon: 'trash-2', run: () => void this.ui.act('bin') },
  ]);

  reply(): void {
    this.compose.reply(this.message(), false);
  }
}
