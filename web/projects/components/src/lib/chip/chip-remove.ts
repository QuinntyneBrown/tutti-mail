import { booleanAttribute, ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { ChipSize } from './chip';

/**
 * `<button tmChipRemove="Sam" [focusTo]="to" (removed)="remove(sam)"></button>`: the whole chip is the button that
 * removes Sam, read out as "Remove Sam". Give each a name of its own, such as the address where two people share
 * one. On Enter, Space or a click it asks the host to remove that one item and moves focus to `focusTo`, normally
 * the recipient or search field, so focus is not lost with the chip.
 */
@Component({
  selector: 'button[tmChipRemove]',
  templateUrl: './chip-remove.html',
  styleUrl: './chip-remove.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    type: 'button',
    '[class]': "'chip chip--removable chip--' + size()",
    '[class.chip--on]': 'selected()',
    '[attr.aria-label]': "'Remove ' + name()",
    '[attr.aria-description]': "selected() ? 'Selected' : null",
    '[attr.disabled]': "disabled() ? '' : null",
    '(click)': 'remove()',
  },
})
export class ChipRemove {
  /** What the chip shows and removes. */
  readonly name = input.required<string>({ alias: 'tmChipRemove' });
  readonly focusTo = input.required<HTMLElement>();
  readonly selected = input(false, { transform: booleanAttribute });
  readonly size = input<ChipSize>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly removed = output<void>();

  protected remove(): void {
    this.removed.emit();
    this.focusTo().focus();
  }
}
