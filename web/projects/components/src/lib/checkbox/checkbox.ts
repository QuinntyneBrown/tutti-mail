import { ChangeDetectionStrategy, Component, computed, contentChild, inject, input } from '@angular/core';
import { InlineMessage } from '../inline-message/inline-message';
import { CHECKBOX_GROUP, CHECKBOX_ITEM, type CheckboxContext } from './checkbox-context';
import { CheckboxControl } from './checkbox-control';

let items = 0;

/**
 * ```html
 * <fieldset tmCheckboxGroup legend="Mail access" [error]="accessError()">
 *   <tm-checkbox description="Includes attachments.">
 *     <input type="checkbox" tmCheckbox [formControl]="read" />
 *     Read mail
 *   </tm-checkbox>
 *   <tm-checkbox>
 *     <input type="checkbox" tmCheckbox [formControl]="send" />
 *     Send mail
 *   </tm-checkbox>
 * </fieldset>
 * ```
 *
 * One permission: its native `<input type="checkbox" tmCheckbox>`, the permission label around the remaining words,
 * and an optional `description` beneath the label, read through `aria-describedby` so the accessible name stays
 * short and the explanation wraps without clipping. A standalone checkbox outside a group may also carry its own
 * `error`, which marks the control invalid and keeps what was chosen.
 */
@Component({
  selector: 'tm-checkbox',
  imports: [InlineMessage],
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: CHECKBOX_ITEM, useExisting: Checkbox }],
  host: {
    class: 'checkbox',
    '[class.checkbox--disabled]': 'control()?.disabled() ?? false',
    '[class.checkbox--invalid]': 'shownInvalid()',
  },
})
export class Checkbox implements CheckboxContext {
  readonly description = input('');
  readonly error = input('');

  private readonly group = inject(CHECKBOX_GROUP, { optional: true });
  protected readonly control = contentChild(CheckboxControl);
  private readonly base = `tm-checkbox-${++items}`;
  protected readonly descriptionId = `${this.base}-description`;
  protected readonly messageId = `${this.base}-message`;

  readonly invalid = computed(() => !!this.error());
  protected readonly shownInvalid = computed(() => this.invalid() || (this.group?.invalid() ?? false));
  readonly describedBy = computed(() => [
    ...(this.description() ? [this.descriptionId] : []),
    ...(this.error() ? [this.messageId] : []),
  ]);
}
