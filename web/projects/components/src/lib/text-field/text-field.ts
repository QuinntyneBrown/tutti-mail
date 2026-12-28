import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Button } from '../button/button';
import { FORM_FIELD } from '../form-field/form-field-context';
import { FormField } from '../form-field/form-field';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';
import { InlineMessage } from '../inline-message/inline-message';

/**
 * ```html
 * <tm-text-field label="Username" suffix="@home.arpa" help="Letters and numbers.">
 *   <input tmControl autocomplete="username" [formControl]="username" />
 * </tm-text-field>
 * ```
 *
 * A `tm-form-field` for one line of text, with its label, help, error, count and "(required)". The input is the
 * page's own, so its `type` (text, email, password, number, search), `autocomplete`, `readonly`, keys, paste,
 * password managers and Angular forms are the browser's. A `password` gets a Show and Hide button. `prefix` and
 * `suffix` are read with the input; an `icon` is decoration, so the label must say what the field is for.
 */
@Component({
  selector: 'tm-text-field',
  imports: [Button, Icon, InlineMessage],
  templateUrl: './text-field.html',
  styleUrls: ['../form-field/form-field.scss', './text-field.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: FORM_FIELD, useExisting: TextField }],
})
export class TextField extends FormField {
  readonly prefix = input('');
  readonly suffix = input('');
  readonly icon = input<IconName | ''>('');

  protected readonly prefixId = `${this.base}-prefix`;
  protected readonly suffixId = `${this.base}-suffix`;
  protected override readonly affixes = computed(() => [
    ...(this.prefix() ? [this.prefixId] : []),
    ...(this.suffix() ? [this.suffixId] : []),
  ]);
}
