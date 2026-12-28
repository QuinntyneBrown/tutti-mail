import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { InlineMessage } from '../inline-message/inline-message';
import { CHECKBOX_GROUP, type CheckboxContext } from './checkbox-context';

let groups = 0;

/**
 * `<fieldset tmCheckboxGroup legend="Mail access" [error]="accessError()">`: a native `fieldset` around related
 * `tm-checkbox` permissions, named by its `legend`. An `error` takes the place of `help`, is announced politely, is
 * read with each permission through `aria-describedby`, and marks the permissions invalid without clearing any
 * chosen access.
 */
@Component({
  selector: 'fieldset[tmCheckboxGroup]',
  imports: [InlineMessage],
  templateUrl: './checkbox-group.html',
  styleUrl: './checkbox-group.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: CHECKBOX_GROUP, useExisting: CheckboxGroup }],
  host: {
    class: 'checkbox-group',
    '[class.checkbox-group--invalid]': 'invalid()',
  },
})
export class CheckboxGroup implements CheckboxContext {
  readonly legend = input.required<string>();
  readonly help = input('');
  readonly error = input('');

  private readonly base = `tm-checkbox-group-${++groups}`;
  protected readonly messageId = `${this.base}-message`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(() => this.error() || this.help());
  readonly describedBy = computed(() => (this.message() ? [this.messageId] : []));
}
