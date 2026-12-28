import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, OnDestroy, signal, untracked, viewChild, ViewEncapsulation } from '@angular/core';
import { Connection } from '../core/connection';
import { clockTime, group, reducedMotion } from '../core/format';
import { LabelStore } from '../core/labels';
import { MailStore } from '../core/mail';
import type { Row } from '../core/rows';
import { SessionStore } from '../core/session';
import { Threads } from '../core/threads';
import { Ui } from '../core/ui';
import { VIEW_TITLES } from '../core/view';
import { EmptyState } from '../empty-state/empty-state';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';
import { InboxZero } from '../inbox-zero/inbox-zero';
import { MessageRow } from '../message-row/message-row';
import { indexAt, offsets } from './virtual';

interface Item {
  key: string;
  group?: string;
  row?: Row;
  position?: number;
}

const EMPTY: Record<string, [IconName, string, string]> = {
  inbox: ['inbox', 'No mail yet', 'Send the first one, or connect Tutti and it will write to you here.'],
  starred: ['star', 'Nothing starred', 'Star a conversation, or press S, to keep it close.'],
  sent: ['send', 'Nothing sent yet', 'Messages you send appear here.'],
  drafts: ['file-text', 'No drafts', 'Anything you start writing is saved here by itself.'],
  all: ['archive', 'Nothing here yet', 'Every message outside spam and bin appears here.'],
  spam: ['shield-check', 'No spam', 'Only people and programs in your home can write to you.'],
  bin: ['trash-2', 'The bin is empty', 'Mail here is removed for good after 30 days.'],
  label: ['tag', 'No mail with this label', 'Press L on a conversation to add it.'],
};

/** The list of the current view. It draws only the rows that can be seen, however many there are. */
@Component({
  selector: 'section[appList]',
  imports: [EmptyState, Icon, InboxZero, MessageRow],
  templateUrl: './message-list.html',
  // The skeleton rows are drawn before any row component has brought its styles.
  styleUrls: ['./message-list.scss', '../message-row/message-row.scss'],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'list', '[attr.aria-label]': 'title()' },
})
export class MessageList implements OnDestroy {
  readonly mail = inject(MailStore);
  readonly ui = inject(Ui);
  readonly session = inject(SessionStore);
  readonly connection = inject(Connection);
  private readonly labels = inject(LabelStore);
  private readonly threads = inject(Threads);
  private readonly injector = inject(Injector);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  private readonly top = signal(0);
  private readonly height = signal(800);
  private readonly width = signal(400);
  private readonly rem = signal(16);
  readonly skeleton = signal(false);
  readonly newMail = signal(false);
  readonly confirming = signal(false);
  readonly bones = Array.from({ length: 9 }, (_, i) => [30 + ((i * 7) % 25), 60 + ((i * 11) % 35), 75 + ((i * 5) % 20)]);

  readonly view = computed(() => this.mail.view());
  readonly title = computed(() => {
    const view = this.view();
    return view.name === 'label' ? (this.labels.byId().get(view.labelId!)?.name ?? 'Label') : VIEW_TITLES[view.name];
  });
  readonly sub = computed(() => {
    if (!this.mail.loaded() || !this.mail.rows().length) return '';
    const total = this.mail.total();
    if (this.view().name === 'search') return `${total} result${total === 1 ? '' : 's'}`;
    if (this.view().name === 'inbox') {
      const unread = this.labels.byId().get('inbox')?.unreadCount ?? 0;
      return unread ? `${unread} unread` : `${total}`;
    }
    return `${this.view().name === 'drafts' ? this.mail.rows().length : total}`;
  });
  readonly since = computed(() => {
    const at = this.connection.lastSync();
    return at ? clockTime(at) : '';
  });
  readonly empty = computed(() => this.mail.loaded() && !this.mail.rows().length);
  /** Inbox zero is for a household member who had mail and has dealt with it. */
  readonly zero = computed(() => this.empty() && this.view().name === 'inbox' && (this.mail.emptied() || !!localStorage.getItem(this.hadKey())));
  readonly emptyState = computed(() => EMPTY[this.view().name] ?? EMPTY['inbox']);
  readonly anyDate = signal(false);

  private readonly items = computed<Item[]>(() => {
    const items: Item[] = [];
    let current = '';
    const now = new Date();
    const grouped = this.view().name !== 'search';
    this.mail.rows().forEach((row, position) => {
      const name = grouped ? group(row.date, now) : '';
      if (name !== current) {
        current = name;
        items.push({ key: `group:${name}`, group: name });
      }
      items.push({ key: row.id, row, position: position + 1 });
    });
    return items;
  });

  private readonly layout = computed(() => {
    const rem = this.rem();
    const compact = this.session.settings().density === 'compact';
    const line = this.width() >= 44 * rem;
    const row = (line ? (compact ? 2.125 : 3) : compact ? 4.0625 : 4.75) * rem;
    const heading = (compact ? 2 : 2.5) * rem;
    const items = this.items();
    return { row, items, at: offsets(items.map((item, i) => (item.row ? row : i ? heading : 2.25 * rem))) };
  });

  readonly visible = computed(() => {
    const { items, at } = this.layout();
    if (!items.length) return { items, before: 0, after: 0 };
    const extra = 6 * this.layout().row;
    const first = indexAt(at, this.top() - extra);
    const last = Math.min(items.length, indexAt(at, this.top() + this.height() + extra) + 1);
    return { items: items.slice(first, last), before: at[first], after: at[items.length] - at[last] };
  });
  readonly rowHeight = computed(() => this.layout().row);

  private observer?: ResizeObserver;
  private restoring = true;
  private shownView = '';
  private anchor?: { key: string; offset: number };

  constructor() {
    afterNextRender(() => {
      const element = this.scroller().nativeElement;
      this.observer = new ResizeObserver(() => {
        this.height.set(element.clientHeight || 800);
        this.width.set(this.element.clientWidth || 400);
        this.rem.set(parseFloat(getComputedStyle(document.documentElement).fontSize));
      });
      this.observer.observe(element);
    });

    // Skeleton rows only when the server takes a moment.
    effect((cleanup) => {
      if (this.mail.loaded() || this.mail.failed()) return this.skeleton.set(false);
      const timer = setTimeout(() => this.skeleton.set(true), 150);
      cleanup(() => clearTimeout(timer));
    });

    effect(() => {
      if (this.view().name === 'inbox' && this.mail.rows().length) localStorage.setItem(this.hadKey(), '1');
    });

    // Keeps the place: a view comes back where it was, and new mail does not push the list down.
    effect(() => {
      const view = JSON.stringify(this.view());
      const { items, at } = this.layout();
      const loaded = this.mail.loaded();
      untracked(() => {
        if (view !== this.shownView) {
          this.shownView = view;
          this.restoring = true;
          this.anchor = undefined;
          this.newMail.set(false);
        }
        if (!loaded || !items.length) return;
        const element = this.scroller().nativeElement;
        if (this.restoring) {
          this.restoring = false;
          const scroll = this.mail.scrollOf();
          this.after(() => this.scrollTo(scroll));
        } else if (this.anchor && element.scrollTop > this.layout().row / 2) {
          const index = items.findIndex((item) => item.key === this.anchor!.key);
          const wanted = index < 0 ? element.scrollTop : at[index] + this.anchor.offset;
          if (Math.abs(wanted - element.scrollTop) > 1) {
            if (this.mail.arrived().size) this.newMail.set(true);
            this.after(() => this.scrollTo(wanted));
          }
        }
      });
    });

    // Fetch the next page before the end is in sight.
    effect(() => {
      const { items, at } = this.layout();
      if (this.mail.hasMore() && items.length && this.top() + this.height() * 3 >= at[items.length]) untracked(() => void this.mail.loadMore());
    });

    // The keyboard's row is brought into sight and focused; its conversation is fetched ahead.
    effect(() => {
      if (!this.ui.moved()) return;
      untracked(() => this.toCursor());
    });
  }

  private hadKey(): string {
    return `tutti-mail.had.${this.session.account()?.id}`;
  }

  private after(run: () => void): void {
    afterNextRender(run, { injector: this.injector });
  }

  private scrollTo(position: number): void {
    this.scroller().nativeElement.scrollTop = position;
    this.top.set(this.scroller().nativeElement.scrollTop);
  }

  scrolled(): void {
    const top = this.scroller().nativeElement.scrollTop;
    this.top.set(top);
    this.mail.rememberScroll(top);
    const { items, at } = this.layout();
    const index = indexAt(at, top);
    this.anchor = items[index] && { key: items[index].key, offset: top - at[index] };
    if (top < this.layout().row) this.newMail.set(false);
  }

  private toCursor(): void {
    const id = this.ui.cursor();
    if (!id) return;
    const { items, at } = this.layout();
    const index = items.findIndex((item) => item.key === id);
    if (index < 0) return;
    const row = items[index].row!;
    if (row.kind !== 'drafts') this.threads.prefetch(row.conversationId);
    const neighbour = items[index + 1]?.row;
    if (neighbour && neighbour.kind !== 'drafts') this.threads.prefetch(neighbour.conversationId);
    const element = this.scroller().nativeElement;
    if (at[index] < element.scrollTop) this.scrollTo(at[index]);
    else if (at[index + 1] > element.scrollTop + element.clientHeight) this.scrollTo(at[index + 1] - element.clientHeight);
    const focus = () => {
      const link = element.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] .row__link`);
      link?.focus({ preventScroll: true });
      return link;
    };
    // A row outside the virtual window only exists after scrolling and rendering.
    if (!focus()) this.after(() => {
      if (this.ui.cursor() === id) focus();
    });
  }

  toTop(): void {
    this.newMail.set(false);
    this.scroller().nativeElement.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  refresh(): void {
    void this.connection.check();
    void this.mail.refresh();
    void this.labels.load().catch(() => {});
  }

  toggleDensity(): void {
    const density = this.session.settings().density === 'compact' ? 'comfortable' : 'compact';
    void this.session.update({ settings: { density } }).catch(() => {});
  }

  emptyFolder(): void {
    this.confirming.set(false);
    void this.mail.emptyFolder(this.view().name as 'bin' | 'spam');
  }

  // Search filters add or take away a term of the query.
  readonly terms = computed<string[]>(() => (this.view().query ?? '').match(/(?:[^\s"]+|"[^"]*"?)+/g) ?? []);

  has(term: string): boolean {
    return this.terms().includes(term);
  }

  toggleTerm(term: string): void {
    const terms = this.has(term) ? this.terms().filter((t) => t !== term) : [...this.terms(), term];
    this.ui.search(terms.join(' '));
  }

  readonly dated = computed(() => this.terms().find((term) => term.startsWith('after:')));

  /** Any date, then the past week, month and year. */
  cycleDate(): void {
    const spans = [7, 31, 365];
    const current = this.dated();
    const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const at = spans.findIndex((days) => current === `after:${since(days)}`);
    const rest = this.terms().filter((t) => !t.startsWith('after:'));
    const next = current ? spans[at + 1] : spans[0];
    this.ui.search([...rest, ...(next ? [`after:${since(next)}`] : [])].join(' '));
  }

  get dateLabel(): string {
    const value = this.dated();
    return value ? `After ${value.slice(6)}` : 'Any date';
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
