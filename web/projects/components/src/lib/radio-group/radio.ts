import { ChangeDetectionStrategy, Component, computed, contentChild, inject, input } from '@angular/core';
import { InlineMessage } from '../inline-message/inline-message';
import { RADIO_GROUP, RADIO_ITEM, type RadioItemContext } from './radio-context';
import { RadioControl } from './radio-control';

let items = 0;

/**
 * ```html
 * <fieldset tmRadioGroup legend="Appearance">
 *   <tm-radio description="Follows this device.">
 *     <input type="radio" tmRadio value="system" [formControl]="appearance" />
 *     System
 *   </tm-radio>
 *   <tm-radio>
 *     <input type="radio" tmRadio value="light" [formControl]="appearance" />
 *     Light
 *   </tm-radio>
 * </fieldset>
 * ```
 *
 * One mutually exclusive option: its native `<input type="radio" tmRadio>`, the option label around the remaining
 * words, and an optional `description` beneath the label linked through `aria-describedby`. Inside a `cards` radio
 * group it draws as a selectable card surface whose chosen edge thickens to 2 px in `--color-accent`.
 */
@Component({
  selector: 'tm-radio',
  imports: [InlineMessage],
  templateUrl: './radio.html',
  styleUrl: './radio.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: RADIO_ITEM, useExisting: Radio }],
  host: {
    class: 'radio',
    '[class.radio--card]': 'inCards()',
    '[class.radio--checked]': 'control()?.isChecked() ?? false',
    '[class.radio--disabled]': 'control()?.disabled() ?? false',
    '[class.radio--invalid]': 'shownInvalid()',
  },
})
export class Radio implements RadioItemContext {
  readonly description = input('');
  readonly error = input('');

  private readonly group = inject(RADIO_GROUP, { optional: true });
  protected readonly inGroup = !!this.group;
  protected readonly control = contentChild(RadioControl);
  private readonly base = `tm-radio-${++items}`;
  protected readonly descriptionId = `${this.base}-description`;
  protected readonly messageId = `${this.base}-message`;

  protected readonly inCards = computed(() => this.group?.variant() === 'cards');
  readonly invalid = computed(() => !!this.error());
  protected readonly shownInvalid = computed(() => this.invalid() || (this.group?.invalid() ?? false));
  readonly describedBy = computed(() => [
    ...(this.description() ? [this.descriptionId] : []),
    ...(!this.inGroup && this.error() ? [this.messageId] : []),
  ]);
}
