import { afterNextRender, Component, computed, effect, ElementRef, inject, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Avatar } from '../avatar/avatar';
import { Api } from '../core/api';
import { shortTime } from '../core/format';
import { MailStore } from '../core/mail';
import { SessionStore } from '../core/session';
import { Ui } from '../core/ui';
import type { Suggestion } from '../core/types';
import { Icon } from '../icon/icon';
import { Menu, type MenuItem } from '../menu/menu';

const HEADINGS: Record<Suggestion['kind'], string> = { operator: 'Narrow by', person: 'People', label: 'Labels', subject: 'Subjects' };

/** Search first: what is typed is suggested on, and Enter searches. */
@Component({
  selector: 'header[appTopbar]',
  imports: [Avatar, Icon, Menu, RouterLink],
  templateUrl: './topbar.html',
  styleUrl: './topbar.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'topbar' },
})
export class Topbar {
  readonly ui = inject(Ui);
  readonly session = inject(SessionStore);
  private readonly api = inject(Api);
  private readonly mail = inject(MailStore);
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  readonly typed = signal('');
  readonly open = signal(false);
  readonly active = signal(-1);
  private readonly found = signal<Suggestion[]>([]);
  private asked = 0;
  private timer?: ReturnType<typeof setTimeout>;
  readonly chips = ['from:', 'has:attachment', 'is:unread', 'label:', 'after:'];

  readonly face = computed(() => ({ address: this.session.me(), name: this.session.account()?.displayName }));
  readonly suggestions = computed(() => {
    const items = this.found();
    return items.map((item, i) => ({ ...item, heading: item.kind === items[i - 1]?.kind ? '' : HEADINGS[item.kind] }));
  });
  readonly menu = computed<MenuItem[]>(() => [
    { label: 'Settings', icon: 'settings', run: () => this.ui.go('/settings/profile') },
    { label: 'Keyboard shortcuts', icon: 'keyboard', run: () => this.ui.overlay.set('shortcuts') },
    { label: 'Sign out', icon: 'log-out', run: () => void this.session.signOut() },
  ]);

  constructor() {
    effect(() => {
      const view = this.mail.view();
      this.typed.set(view.name === 'search' ? (view.query ?? '') : '');
    });
    afterNextRender(() => (this.ui.focusSearch = () => this.box().nativeElement.focus()));
  }

  type(value: string): void {
    this.typed.set(value);
    this.open.set(true);
    this.active.set(-1);
    clearTimeout(this.timer);
    const asked = ++this.asked;
    if (!value.trim()) return this.found.set([]);
    this.timer = setTimeout(async () => {
      const answer = await this.api.get<{ items: Suggestion[] }>('/search/suggestions', { q: value }).catch(() => ({ items: [] }));
      if (asked === this.asked) this.found.set(answer.items.slice(0, 12));
    }, 80);
  }

  choose(suggestion: Suggestion): void {
    // An operator waits for its value; anything else is a whole search.
    if (suggestion.query.endsWith(':')) return this.fill(suggestion.query);
    this.submit(suggestion.query);
  }

  fill(query: string): void {
    this.box().nativeElement.value = query;
    this.box().nativeElement.focus();
    this.type(query);
  }

  chip(operator: string): void {
    const before = this.typed().trim();
    this.fill(before ? `${before} ${operator}` : operator);
  }

  submit(query = this.typed()): void {
    clearTimeout(this.timer);
    this.asked++;
    this.open.set(false);
    this.found.set([]);
    this.typed.set(query);
    this.box().nativeElement.blur();
    this.ui.search(query, true);
  }

  clear(): void {
    this.submit('');
  }

  key(event: KeyboardEvent): void {
    const count = this.suggestions().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.open.set(true);
      if (count) this.active.update((i) => ((i < 0 && event.key === 'ArrowUp' ? 0 : i) + (event.key === 'ArrowDown' ? 1 : -1) + count) % count);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const chosen = this.open() ? this.suggestions()[this.active()] : undefined;
      if (chosen) this.choose(chosen);
      else this.submit(this.box().nativeElement.value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (this.open()) this.open.set(false);
      else this.box().nativeElement.blur();
    }
  }

  leave(event: FocusEvent): void {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) this.open.set(false);
  }

  when(value: string): string {
    return shortTime(value);
  }
}
