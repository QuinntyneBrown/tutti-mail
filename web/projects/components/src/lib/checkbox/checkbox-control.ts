import {
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';
import { CHECKBOX_GROUP, CHECKBOX_ITEM } from './checkbox-context';

let boxes = 0;

/**
 * `<input type="checkbox" tmCheckbox />`: a native checkbox drawn from the design tokens, so that Space, Tab, mixed
 * state, form reset and Angular forms stay the browser's and Angular's. Inside a `tm-checkbox` it is named by the
 * permission label and described by its explanation; inside a `fieldset[tmCheckboxGroup]` it also shares the
 * group's help, error and invalid state. Outside both, give it an `aria-label` of its own.
 */
@Component({
  selector: 'input[type="checkbox"][tmCheckbox]',
  exportAs: 'tmCheckbox',
  templateUrl: './checkbox-control.html',
  styleUrl: './checkbox-control.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'checkbox-control',
    '[id]': 'controlId()',
    '[attr.aria-invalid]': "markedInvalid() ? 'true' : null",
    '[attr.aria-describedby]': 'describedBy()',
    '(input)': 'measure()',
    '(change)': 'changed()',
  },
})
export class CheckboxControl {
  /** The checkbox's id; one is made when the page gives none. */
  readonly id = input('');
  /** Mixed state, where some of a parent choice's permissions are on and some are off. */
  readonly indeterminate = input(false, { transform: booleanAttribute });
  readonly indeterminateChange = output<boolean>();
  /** Marks a standalone checkbox invalid when it sits outside a `tm-checkbox` or `fieldset[tmCheckboxGroup]`. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** The page's own description of the checkbox, read before the item's and the group's. */
  readonly description = input('', { alias: 'aria-describedby' });

  private readonly item = inject(CHECKBOX_ITEM, { optional: true });
  private readonly group = inject(CHECKBOX_GROUP, { optional: true });
  private readonly generated = `tm-checkbox-control-${++boxes}`;
  readonly controlId = computed(() => this.id() || this.generated);
  protected readonly markedInvalid = computed(
    () => this.invalid() || (this.item?.invalid() ?? false) || (this.group?.invalid() ?? false),
  );
  protected readonly describedBy = computed(
    () =>
      [this.description(), ...(this.item?.describedBy() ?? []), ...(this.group?.describedBy() ?? [])]
        .filter(Boolean)
        .join(' ') || null,
  );

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly off = signal(false);
  readonly disabled = this.off.asReadonly();

  constructor() {
    const forms = inject(NgControl, { optional: true, self: true });
    const destroy = inject(DestroyRef);
    effect(() => {
      this.element.indeterminate = this.indeterminate();
    });
    afterEveryRender({ read: () => this.measure() });
    afterNextRender(() => {
      forms?.valueChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.measure());
      forms?.statusChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.measure());
      // Angular forms or an enclosing fieldset can disable the control without drawing its wrapper again.
      const attributes = new MutationObserver(() => this.measure());
      attributes.observe(this.element, { attributeFilter: ['disabled'] });
      const fieldset = this.element.closest('fieldset');
      if (fieldset) attributes.observe(fieldset, { attributeFilter: ['disabled'] });
      const form = this.element.form;
      const reset = () =>
        setTimeout(() => {
          this.element.indeterminate = this.indeterminate();
          this.measure();
        });
      form?.addEventListener('reset', reset);
      destroy.onDestroy(() => {
        attributes.disconnect();
        form?.removeEventListener('reset', reset);
      });
    });
  }

  /** Whether the checkbox is checked: a template reference such as `#box` is this component, not the element. */
  get checked(): boolean {
    return this.element.checked;
  }

  protected changed(): void {
    this.measure();
    if (this.indeterminate() && !this.element.indeterminate) {
      this.indeterminateChange.emit(false);
    }
  }

  protected measure(): void {
    this.off.set(this.element.disabled || this.element.matches(':disabled') || !!this.element.closest('fieldset[disabled]'));
  }
}
