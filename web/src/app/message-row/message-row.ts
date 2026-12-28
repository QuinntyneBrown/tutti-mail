import { Component, computed, inject, input, signal, ViewEncapsulation } from '@angular/core';
import { Avatar } from '../avatar/avatar';
import { fullTime, rowTime } from '../core/format';
import { LabelStore } from '../core/labels';
import { MailStore } from '../core/mail';
import type { Row } from '../core/rows';
import { Threads } from '../core/threads';
import { Ui } from '../core/ui';
import { viewPath } from '../core/view';
import { Icon } from '../icon/icon';
import { ViaMark } from '../via-mark/via-mark';

/** One conversation in the list. Its avatar is also its checkbox. */
@Component({
  selector: 'li[appRow]',
  imports: [Avatar, Icon, ViaMark],
  templateUrl: './message-row.html',
  styleUrl: './message-row.scss',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'row',
    '[class.row--unread]': 'row().unread',
    '[class.row--checked]': 'checked()',
    '[class.row--open]': 'open()',
    '[class.row--cursor]': 'ui.cursor() === row().id',
    '[class.row--arriving]': 'mail.arrived().has(row().id)',
    '[class.row--gone]': 'mail.leaving().has(row().id)',
    '[class.row--swiping]': 'swipe() > 0',
    '[class.row--swiping-left]': 'swipe() < 0',
    '[attr.data-id]': 'row().id',
    '(pointerenter)': 'hover()',
    '(pointerleave)': 'leave()',
    '(pointerdown)': 'touchStart($event)',
    '(pointermove)': 'touchMove($event)',
    '(pointerup)': 'touchEnd($event)',
    '(pointercancel)': 'touchEnd($event)',
  },
})
export class MessageRow {
  readonly ui = inject(Ui);
  readonly mail = inject(MailStore);
  private readonly threads = inject(Threads);
  private readonly labels = inject(LabelStore);
  readonly row = input.required<Row>();

  readonly checked = computed(() => this.ui.selection().has(this.row().id));
  readonly open = computed(() => !!this.row().conversationId && this.row().kind !== 'drafts' && this.threads.openId() === this.row().conversationId);
  readonly starred = computed(() => this.row().labels.includes('starred'));
  readonly time = computed(() => rowTime(this.row().date, this.mail.view().name !== 'search'));
  readonly when = computed(() => fullTime(this.row().date));
  readonly tag = computed(() => {
    for (const id of this.row().labels) {
      const label = this.labels.byId().get(id);
      // The label being viewed goes without saying.
      if (label && !label.system && this.mail.view().labelId !== id) return label;
    }
    return null;
  });
  readonly href = computed(() => {
    const path = viewPath(this.mail.view()).join('/').replace('//', '/');
    const query = this.mail.view().query ? `?q=${encodeURIComponent(this.mail.view().query!)}` : '';
    return this.row().kind === 'drafts' ? path : `${path}/c/${this.row().conversationId}${query}`;
  });
  readonly view = computed(() => this.mail.view().name);

  readonly swipe = signal(0);
  private start?: { x: number; y: number; id: number };
  private dragged = false;
  private hovering?: ReturnType<typeof setTimeout>;

  follow(event: MouseEvent): void {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (!this.dragged) this.ui.open(this.row());
  }

  hover(): void {
    this.hovering = setTimeout(() => this.row().kind !== 'drafts' && this.threads.prefetch(this.row().conversationId), 60);
  }

  leave(): void {
    clearTimeout(this.hovering);
  }

  // Swipe, on touch only: right archives, left bins. The same actions have buttons and keys.
  touchStart(event: PointerEvent): void {
    this.dragged = false;
    if (event.pointerType === 'touch') this.start = { x: event.clientX, y: event.clientY, id: event.pointerId };
  }

  touchMove(event: PointerEvent): void {
    if (!this.start || event.pointerId !== this.start.id) return;
    const dx = event.clientX - this.start.x;
    if (!this.swipe()) {
      if (Math.abs(event.clientY - this.start.y) > Math.abs(dx)) return void (this.start = undefined);
      if (Math.abs(dx) < 8) return;
      (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    }
    this.dragged = true;
    this.swipe.set(dx);
    this.body(event).style.transform = `translateX(${dx}px)`;
  }

  touchEnd(event: PointerEvent): void {
    const dx = this.swipe();
    this.start = undefined;
    if (!dx) return;
    this.swipe.set(0);
    this.body(event).style.transform = '';
    if (event.type !== 'pointerup' || Math.abs(dx) <= (event.currentTarget as HTMLElement).offsetWidth * 0.35) return;
    const row = this.row();
    void this.ui.act(dx > 0 && row.kind !== 'drafts' ? (this.view() === 'bin' || this.view() === 'spam' ? 'moveToInbox' : 'archive') : 'bin', [row]);
  }

  private body(event: Event): HTMLElement {
    return (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.row__body')!;
  }
}
