import { Component, computed, effect, ElementRef, inject, input, linkedSignal, signal, ViewEncapsulation, viewChild } from '@angular/core';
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
import { letterHeight } from './letter-height';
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
  private readonly id = computed(() => this.message().id);
  /** Depends on the id alone: a new value here would load the letter again. */
  readonly frame = computed(() => this.sanitizer.bypassSecurityTrustResourceUrl(`/api/v1/messages/${encodeURIComponent(this.id())}/frame`));
  private readonly letter = viewChild<ElementRef<HTMLIFrameElement>>('letter');
  private readonly fitted = signal(0);
  /** Until the letter has been read, a guess from the words. */
  readonly height = computed(() => this.fitted() || Math.max(120, this.message().text.split('\n').length * 24 + 40));

  constructor() {
    // Nothing in the frame can say how tall it is, so the letter is read here and sized to the frame's width.
    effect((cleanup) => {
      const frame = this.letter()?.nativeElement;
      if (!frame) return;
      let html = '';
      const fit = () => html && frame.clientWidth && this.fitted.set(Math.min(6000, Math.max(96, letterHeight(html, frame.clientWidth))));
      const observer = new ResizeObserver(fit);
      observer.observe(frame);
      void fetch(`/api/v1/messages/${encodeURIComponent(this.id())}/frame`)
        .then((answer) => (answer.ok ? answer.text() : ''))
        .then((text) => {
          html = text;
          fit();
        })
        .catch(() => {});
      cleanup(() => observer.disconnect());
    });
  }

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
