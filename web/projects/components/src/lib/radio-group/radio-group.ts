import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { InlineMessage } from '../inline-message/inline-message';
import { RADIO_GROUP, type RadioGroupContext, type RadioGroupVariant } from './radio-context';

let groups = 0;

/**
 * `<fieldset tmRadioGroup legend="Appearance" [error]="appearanceError()">`: a native `fieldset` around mutually
 * exclusive `tm-radio` choices, named by its visible `legend` and sharing one generated or explicit radio `name` so
 * that Tab enters the checked option and arrow keys move and select within the group. Supports `vertical` (default),
 * `horizontal` and `cards` variants (`variant="cards"` or `tmRadioGroup="cards"`). An `error` replaces `help`, is
 * announced politely, is read with each radio through `aria-describedby`, and marks the radios invalid without
 * clearing the current choice.
 */
@Component({
  selector: 'fieldset[tmRadioGroup]',
  imports: [InlineMessage],
  templateUrl: './radio-group.html',
  styleUrl: './radio-group.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: RADIO_GROUP, useExisting: RadioGroup }],
  host: {
    '[class]': "'radio-group radio-group--' + variant()",
    '[class.radio-group--invalid]': 'invalid()',
  },
})
export class RadioGroup implements RadioGroupContext {
  readonly legend = input.required<string>();
  readonly layout = input<RadioGroupVariant>('vertical', { alias: 'variant' });
  readonly shorthand = input<RadioGroupVariant | ''>('', { alias: 'tmRadioGroup' });
  readonly name = input('');
  readonly help = input('');
  readonly error = input('');

  private readonly base = `tm-radio-group-${++groups}`;
  protected readonly messageId = `${this.base}-message`;
  private readonly listeners = new Set<() => void>();

  readonly variant = computed<RadioGroupVariant>(() => this.shorthand() || this.layout());
  readonly groupName = computed(() => this.name() || this.base);
  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.help());
  readonly describedBy = computed(() => (this.message() ? [this.messageId] : []));

  register(measure: () => void): () => void {
    this.listeners.add(measure);
    return () => this.listeners.delete(measure);
  }

  sync(): void {
    for (const measure of this.listeners) measure();
  }
}
