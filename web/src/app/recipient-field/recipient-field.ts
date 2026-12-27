import { Component, computed, ElementRef, inject, input, output, signal, viewChild, ViewEncapsulation } from '@angular/core';
import { Avatar } from '../avatar/avatar';
import { Api } from '../core/api';
import { nameOf } from '../core/format';
import { SessionStore } from '../core/session';
import type { Address } from '../core/types';
import { Icon } from '../icon/icon';

let fields = 0;

/** Recipients as chips, with suggestions from the household's own addresses. */
@Component({
  selector: 'div[appRecipients]',
  imports: [Avatar, Icon],
  templateUrl: './recipient-field.html',
  styleUrl: './recipient-field.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'composer__field recipients' },
})
export class RecipientField {
  private readonly api = inject(Api);
  private readonly session = inject(SessionStore);
  readonly label = input.required<string>({ alias: 'appRecipients' });
  readonly addresses = input.required<string[]>();
  readonly focused = input(false);
  readonly changed = output<string[]>();
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');

  readonly id = `recipients-${++fields}`;
  readonly typed = signal('');
  readonly active = signal(0);
  readonly open = signal(false);
  private readonly people = signal<Address[]>([]);
  private readonly known = signal<ReadonlyMap<string, Address>>(new Map());
  private asked = 0;

  readonly suggestions = computed(() => this.people().filter((p) => !this.addresses().includes(p.address)).slice(0, 6));
  readonly showing = computed(() => this.open() && !!this.typed().trim() && !!this.suggestions().length);
  readonly chips = computed(() => {
    const domain = this.session.setup()?.domain ?? '';
    return this.addresses().map((address) => {
      const person = this.known().get(address.toLowerCase()) ?? { address };
      return { address, person, name: nameOf(person), outside: !address.toLowerCase().endsWith(`@${domain}`) };
    });
  });

  constructor() {
    void this.api
      .get<{ items: Address[] }>('/directory')
      .then(({ items }) => this.known.set(new Map(items.map((p) => [p.address.toLowerCase(), p]))))
      .catch(() => {});
  }

  focus(): void {
    this.box().nativeElement.focus();
  }

  async type(value: string): Promise<void> {
    if (/[,;]/.test(value)) return this.add(value);
    this.typed.set(value);
    this.open.set(true);
    this.active.set(0);
    const asked = ++this.asked;
    if (!value.trim()) return this.people.set([]);
    const answer = await this.api.get<{ items: Address[] }>('/directory', { q: value.trim() }).catch(() => ({ items: [] }));
    if (asked !== this.asked) return;
    this.people.set(answer.items);
    this.known.update((map) => new Map([...map, ...answer.items.map((p) => [p.address.toLowerCase(), p] as const)]));
  }

  /** Turns what was typed into chips; a bare name gets this home's domain. */
  add(value: string): void {
    const domain = this.session.setup()?.domain ?? '';
    const added = value
      .split(/[,;\s]+/)
      .map((part) => part.replace(/^<|>$/g, '').trim())
      .filter(Boolean)
      .map((part) => (part.includes('@') ? part : `${part.toLowerCase()}@${domain}`));
    this.typed.set('');
    this.box().nativeElement.value = '';
    this.open.set(false);
    this.people.set([]);
    if (added.length) this.changed.emit([...new Set([...this.addresses(), ...added])]);
  }

  choose(person: Address): void {
    this.known.update((map) => new Map(map).set(person.address.toLowerCase(), person));
    this.add(person.address);
    this.focus();
  }

  remove(address: string): void {
    this.changed.emit(this.addresses().filter((a) => a !== address));
    this.focus();
  }

  key(event: KeyboardEvent): void {
    const suggestions = this.suggestions();
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!this.showing()) return;
      event.preventDefault();
      this.active.update((i) => (i + (event.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length);
    } else if ((event.key === 'Enter' && !event.metaKey && !event.ctrlKey) || (event.key === 'Tab' && this.typed().trim())) {
      if (!this.typed().trim()) return;
      event.preventDefault();
      if (this.showing()) this.choose(suggestions[this.active()]);
      else this.add(this.typed());
    } else if (event.key === 'Escape' && this.showing()) {
      event.preventDefault();
      event.stopPropagation();
      this.open.set(false);
    } else if (event.key === 'Backspace' && !this.typed() && this.addresses().length) {
      this.changed.emit(this.addresses().slice(0, -1));
    }
  }

  blur(): void {
    // What was typed counts, unless a suggestion is being clicked.
    if (this.typed().trim()) this.add(this.typed());
    this.open.set(false);
  }
}
