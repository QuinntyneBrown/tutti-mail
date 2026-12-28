import {
  afterRenderEffect, booleanAttribute, ChangeDetectionStrategy, Component, computed, DestroyRef,
  ElementRef, inject, input, linkedSignal, model, output, signal, viewChild,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { Button } from '../button/button';
import { Icon } from '../icon/icon';

export interface SearchSuggestion {
  label: string;
  /** The whole query, including any filters. A trailing colon waits for a value. */
  query: string;
}

export interface SearchLookup {
  query: string;
  respond: (matches: readonly SearchSuggestion[]) => void;
}

let lists = 0;

/**
 * Query and Filter share a text value (e.g. from:sam). Project extra filter controls
 * with tmSearchFilters. Supply suggestions to enable the popup. In async mode these
 * are initial matches only. Answer each lookup with respond, including [] for no matches.
 * The host handles searched (empty means Inbox) and the single-key shortcut preference.
 */
@Component({
  selector: 'tm-search',
  imports: [Button, Icon],
  templateUrl: './search.html',
  styleUrl: './search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: Search, multi: true }],
  host: { role: 'search', '(document:keydown)': 'shortcut($event)' },
})
export class Search implements ControlValueAccessor {
  readonly label = input('Search mail');
  readonly query = model('');
  readonly open = model(false);
  readonly suggestions = input<readonly SearchSuggestion[]>();
  readonly async = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  readonly shortcuts = input(true, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly lookup = output<SearchLookup>();
  readonly searched = output<string>();

  protected readonly listId = 'tm-search-' + ++lists;
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly formDisabled = signal(false);
  private readonly pending = linkedSignal(() => {
    this.query();
    return false;
  });
  // Each async edit invalidates the initial suggestions until the host replies.
  private readonly matches = linkedSignal(() => {
    this.query();
    return this.suggestions();
  });
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  protected readonly inactive = computed(() => this.formDisabled() || this.disabled());
  protected readonly busy = computed(() => this.loading() || this.pending());
  protected readonly hasPopup = computed(() => this.async() || this.loading() || this.suggestions() !== undefined);
  protected readonly expanded = computed(() => this.open() && !this.inactive() && this.hasPopup() &&
    (this.busy() || !!this.query().trim() || !!this.matches()?.length));
  protected readonly results = computed(() => this.expanded() && !this.busy()
    ? this.matches()?.slice(0, 12) ?? [] : []);
  protected readonly active = linkedSignal(() => {
    this.results();
    return -1;
  });
  protected readonly status = computed(() => {
    if (!this.expanded()) return '';
    if (this.busy()) return 'Looking up…';
    return !this.results().length && this.query().trim() ? 'No matches. Try another name.' : '';
  });

  private change: (value: string) => void = () => {};
  protected touch: () => void = () => {};

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancel());
    afterRenderEffect(() => {
      if (this.active() >= 0) {
        this.list().nativeElement.children[this.active()]?.scrollIntoView?.({ block: 'nearest' });
      }
    });
  }

  /** Focus target for projected removal chips. */
  get field(): HTMLInputElement { return this.box().nativeElement; }

  registerOnChange(fn: (value: string) => void): void { this.change = fn; }
  registerOnTouched(fn: () => void): void { this.touch = fn; }
  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
    if (disabled) this.close();
  }

  writeValue(value: string | null): void {
    this.cancel();
    this.query.set(value ?? '');
  }

  protected shortcut(event: KeyboardEvent): void {
    if (event.key !== '/' || !this.shortcuts() || this.inactive() || event.defaultPrevented ||
        event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = event.composedPath()[0];
    if (target instanceof Element &&
        target.closest('input, textarea, select, [contenteditable], [role=textbox], [role=combobox], [role=searchbox]')) return;
    this.box().nativeElement.focus();
    if (this.box().nativeElement.matches(':focus')) event.preventDefault();
  }

  private cancel(): void {
    clearTimeout(this.timer);
    this.generation++;
    this.pending.set(false);
  }

  protected close(): void {
    this.open.set(false);
    this.active.set(-1);
    this.cancel();
  }

  protected edit(query: string): void {
    if (this.inactive()) return;
    this.cancel();
    this.query.set(query);
    this.change(query);
    this.active.set(-1);
    if (this.async()) this.matches.set(undefined);
    if (query.trim()) this.show();
    else this.close();
  }

  protected show(): void {
    if (this.inactive()) return;
    this.open.set(true);
    const query = this.query();
    if (!this.async() || !query.trim() || this.busy()) return;
    if (this.matches() !== undefined) return;
    this.pending.set(true);
    const token = this.generation;
    this.timer = setTimeout(() => {
      if (this.inactive() || query !== this.query()) return;
      this.lookup.emit({ query, respond: matches => {
        if (token !== this.generation || this.inactive() || query !== this.query()) return;
        this.matches.set(matches);
        this.pending.set(false);
      } });
    }, 80);
  }

  protected run(query: string): void {
    if (this.inactive()) return;
    this.box().nativeElement.focus();
    this.close();
    if (query !== this.query()) {
      this.query.set(query);
      this.change(query);
      if (this.async()) this.matches.set(undefined);
    }
    this.searched.emit(query);
  }

  protected choose(item: SearchSuggestion): void {
    if (!this.results().includes(item)) return;
    if (item.query.endsWith(':')) {
      this.box().nativeElement.focus();
      this.edit(item.query);
    } else {
      this.run(item.query);
    }
  }

  protected key(event: KeyboardEvent): void {
    if (this.inactive() || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const key = event.key;
    if (key === 'Escape') {
      // Suppress the native search field's second-Escape clear.
      if (this.expanded()) event.stopPropagation();
      this.close();
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      this.show();
      const count = this.results().length;
      if (!count) return;
      this.active.update(i => key === 'ArrowDown' ? (i + 1) % count : (i <= 0 ? count : i) - 1);
    } else if (key === 'Enter') {
      const item = this.results()[this.active()];
      if (item) this.choose(item);
      else this.run(this.query());
    } else {
      return;
    }
    event.preventDefault();
  }
}
