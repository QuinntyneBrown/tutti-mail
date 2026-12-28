import {
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';
import { FORM_FIELD } from './form-field-context';

let controls = 0;

/**
 * `<input tmControl />`, `<textarea tmControl>` or `<select tmControl>`: a native control drawn as the design
 * system's, so that typing, selection, paste, password managers and Angular forms work as the browser has them.
 * Inside a `tm-form-field` it is named and described by the field, and marked invalid while the field has an error.
 */
@Component({
  selector: 'input[tmControl], textarea[tmControl], select[tmControl]',
  templateUrl: './field-control.html',
  styleUrl: './field-control.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'control',
    '[id]': 'controlId()',
    '[required]': 'required()',
    '[attr.aria-invalid]': "field?.invalid() ? 'true' : null",
    '[attr.aria-describedby]': 'describedBy()',
    '(input)': 'measure()',
  },
})
export class FieldControl {
  /** The control's id; one is made when the page gives none. */
  readonly id = input('');
  readonly required = input(false, { transform: booleanAttribute });
  /** The page's own description of the control, read before the field's. */
  readonly description = input('', { alias: 'aria-describedby' });

  protected readonly field = inject(FORM_FIELD, { optional: true });
  private readonly generated = `tm-control-${++controls}`;
  readonly controlId = computed(() => this.id() || this.generated);
  protected readonly describedBy = computed(
    () => [this.description(), ...(this.field?.describedBy() ?? [])].filter(Boolean).join(' ') || null,
  );

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly written = signal(0);
  /** The length of the value, for the field's counter. */
  readonly length = this.written.asReadonly();

  constructor() {
    const forms = inject(NgControl, { optional: true, self: true });
    const destroy = inject(DestroyRef);
    // A value can be set without an input event: by a binding, seen after a render, or through Angular forms.
    afterEveryRender({ read: () => this.measure() });
    afterNextRender(() => forms?.valueChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.measure()));
  }

  /** What is in the control: a template reference such as `#box` is this component, not the element. */
  get value(): string {
    return this.element.value;
  }

  protected measure(): void {
    this.written.set(this.element.value.length);
  }
}
