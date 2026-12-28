import {
  afterRenderEffect, booleanAttribute, ChangeDetectionStrategy, Component, computed, ElementRef,
  input, linkedSignal, model, output, signal, viewChild,
} from '@angular/core';
import { NG_VALUE_ACCESSOR, type ControlValueAccessor } from '@angular/forms';
import { ChipRemove } from '../chip/chip-remove';
import { FieldControl } from '../form-field/field-control';
import { FormField } from '../form-field/form-field';

export type ComboboxVariant = 'single' | 'multiple' | 'async';
export type ComboboxValue = string | readonly string[] | null;

let lists = 0;

/**
 * Bind a string (null until accepted) or an array of distinct strings for multiple.
 * For async, handle queryChange in the host and supply loading and the latest results
 * only. Local variants filter options by name. The query remains editable during lookup.
 */
@Component({
  selector: 'tm-combobox',
  imports: [ChipRemove, FieldControl, FormField],
  templateUrl: './combobox.html',
  styleUrl: './combobox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: Combobox, multi: true }],
})
export class Combobox implements ControlValueAccessor {
  readonly label = input.required<string>();
  readonly variant = input<ComboboxVariant>('single');
  readonly options = input.required<readonly string[]>();
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly open = model(false);
  readonly queryChange = output<string>();
  readonly selectionChange = output<ComboboxValue>();

  protected readonly listId = `tm-suggestions-${++lists}`;
  protected readonly box = viewChild.required(FieldControl, { read: ElementRef<HTMLInputElement> });
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private readonly formDisabled = signal(false);
  protected readonly inactive = computed(() => this.disabled() || this.formDisabled());
  protected readonly expanded = computed(() => this.open() && !this.inactive());
  protected readonly query = signal('');
  protected readonly chips = signal<readonly string[]>([]);
  private selected: string | null = null;

  protected readonly results = computed(() => {
    if (!this.expanded() || this.loading()) return [];
    const term = this.query().trim().toLowerCase();
    const multiple = this.variant() === 'multiple';
    const matches = this.options().filter(option =>
      (!multiple || !this.chips().includes(option)) &&
      (this.variant() === 'async' || option.toLowerCase().includes(term)));
    return [...new Set(matches)].slice(0, multiple ? 6 : 12);
  });
  protected readonly active = linkedSignal<number>(() => this.results().length ? 0 : -1);
  protected readonly status = computed(() => {
    if (!this.expanded()) return '';
    if (this.loading()) return 'Looking up…';
    return this.results().length ? '' : 'No matches. Try another name.';
  });

  private change: (value: ComboboxValue) => void = () => {};
  protected touch: () => void = () => {};

  constructor() {
    // Filtering can change the active result even when the list keeps its previous scroll position.
    afterRenderEffect(() => {
      const option = this.results()[this.active()];
      const box = this.box().nativeElement;
      if (option && box === box.ownerDocument.activeElement) {
        this.list().nativeElement.children[this.active()]?.scrollIntoView?.({ block: 'nearest' });
      }
    });
  }

  writeValue(value: ComboboxValue): void {
    this.selected = typeof value === 'string' ? value : null;
    this.query.set(this.selected ?? '');
    this.chips.set(Array.isArray(value) ? value : []);
  }

  registerOnChange(fn: (value: ComboboxValue) => void): void { this.change = fn; }
  registerOnTouched(fn: () => void): void { this.touch = fn; }
  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
    if (disabled) this.open.set(false);
  }

  private commit(value: ComboboxValue): void {
    this.change(value);
    this.selectionChange.emit(value);
  }

  protected edit(text: string): void {
    if (this.inactive()) return;
    this.query.set(text);
    if (this.selected !== null && this.selected !== text) {
      this.selected = null;
      this.commit(null);
    }
    this.open.set(true);
    this.queryChange.emit(text);
  }

  protected accept(option: string): void {
    if (!this.results().includes(option)) return;
    this.box().nativeElement.focus();
    this.open.set(false);
    const value = this.variant() === 'multiple' ? [...this.chips(), option] : option;
    this.writeValue(value);
    this.commit(value);
  }

  protected remove(option: string): void {
    if (this.inactive()) return;
    this.chips.update(items => items.filter(item => item !== option));
    this.commit(this.chips());
  }

  protected key(event: KeyboardEvent): void {
    if (this.inactive() || event.isComposing || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const key = event.key;
    const count = this.results().length;
    if (key === 'Escape' && this.expanded()) {
      this.open.set(false);
      event.stopPropagation();
    } else if (key === 'ArrowDown' || key === 'ArrowUp') {
      this.open.set(true);
      if (count) {
        this.active.update(i => (i + (key === 'ArrowDown' ? 1 : -1) + count) % count);
      } else if (key === 'ArrowUp') {
        this.active.set(this.results().length - 1);
      }
    } else if (key === 'Enter' && count) {
      this.accept(this.results()[this.active()]);
    } else if (key === 'Backspace' && !this.query() && this.chips().length) {
      this.remove(this.chips().at(-1)!);
    } else {
      return;
    }
    event.preventDefault();
  }
}
