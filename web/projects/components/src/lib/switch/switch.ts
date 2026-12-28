import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, contentChild, input } from '@angular/core';
import { SWITCH_ITEM, type SwitchContext, type SwitchLabelPosition } from './switch-context';
import { SwitchControl } from './switch-control';

let items = 0;

/**
 * ```html
 * <tm-switch description="Only for new mail">
 *   Desktop alerts
 *   <button tmSwitch [formControl]="alerts"></button>
 * </tm-switch>
 * ```
 *
 * One persistent preference: its visible setting label, an optional supporting `description` linked through
 * `aria-describedby` outside the label so the accessible name stays constant, and a projected native
 * `<button tmSwitch>` beside it (`labelPosition="left"` by default, or `"right"`).
 */
@Component({
  selector: 'tm-switch',
  imports: [NgTemplateOutlet],
  templateUrl: './switch.html',
  styleUrl: './switch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: SWITCH_ITEM, useExisting: Switch }],
  host: {
    '[class]': "'switch switch--label-' + labelPosition()",
    '[class.switch--on]': 'control()?.isOn() ?? false',
    '[class.switch--disabled]': 'control()?.disabled() ?? false',
  },
})
export class Switch implements SwitchContext {
  readonly labelPosition = input<SwitchLabelPosition>('left');
  readonly description = input('');

  protected readonly control = contentChild(SwitchControl);
  private readonly base = `tm-switch-${++items}`;
  readonly labelId = `${this.base}-label`;
  protected readonly descriptionId = `${this.base}-description`;

  readonly describedBy = computed(() => (this.description() ? [this.descriptionId] : []));
}
