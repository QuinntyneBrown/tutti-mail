import { ChangeDetectionStrategy, Component, computed, contentChild, input, signal, type Signal } from '@angular/core';
import { InlineMessage } from '../inline-message/inline-message';
import { FieldControl } from './field-control';
import { FORM_FIELD, type FormFieldContext } from './form-field-context';

let fields = 0;

/**
 * ```html
 * <tm-form-field label="Name" help="Shown on outgoing mail." [error]="nameError()" [limit]="40">
 *   <input tmControl required maxlength="40" [formControl]="name" />
 * </tm-form-field>
 * ```
 *
 * A label, the native control with `tmControl`, and a message under it. An `error` takes the place of `help` and
 * marks the control invalid: say how to correct it, and keep what was typed. A `limit` adds a counter, read with
 * the control; it stops nothing, so put `maxlength` on the control for that. `required` on the control adds
 * "(required)" to the label. For an error summary give the control an `id` and use `a[tmErrorLink]`.
 */
@Component({
  selector: 'tm-form-field',
  imports: [InlineMessage],
  templateUrl: './form-field.html',
  styleUrl: './form-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: FORM_FIELD, useExisting: FormField }],
  host: { class: 'form-field', '[class.form-field--invalid]': 'invalid()' },
})
export class FormField implements FormFieldContext {
  readonly label = input.required<string>();
  readonly help = input('');
  readonly error = input('');
  /** The most characters the value should have: shows "3 of 40". */
  readonly limit = input<number | null, number | string | null>(null, {
    transform: (value) => (value === null || value === '' ? null : Number(value)),
  });

  protected readonly control = contentChild(FieldControl);
  protected readonly base = `tm-form-field-${++fields}`;
  /** The ids of words beside the control, which a field with any reads first. */
  protected readonly affixes: Signal<readonly string[]> = signal([]);
  protected readonly messageId = `${this.base}-message`;
  protected readonly counterId = `${this.base}-counter`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.help());
  readonly describedBy = computed(() => [
    ...this.affixes(),
    ...(this.message() ? [this.messageId] : []),
    ...(this.limit() === null ? [] : [this.counterId]),
  ]);
}
