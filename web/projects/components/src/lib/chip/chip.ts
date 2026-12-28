import { booleanAttribute, ChangeDetectionStrategy, Component, input, model } from '@angular/core';

export type ChipSize = 'sm' | 'md';

/**
 * `<button tmChip [(selected)]="unread">Unread</button>`: a filter that is on or off. It is a native button, so
 * Tab reaches it and Space or Enter toggles it, and it is read as pressed or not. Keep its words the same in
 * both states. Put a set of them in a `tm-container variant="cluster"`, which wraps them.
 */
@Component({
  selector: 'button[tmChip]',
  templateUrl: './chip.html',
  styleUrl: './chip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    type: 'button',
    '[class]': "'chip chip--filter chip--' + size()",
    '[class.chip--on]': 'selected()',
    '[attr.aria-pressed]': 'selected()',
    '[attr.disabled]': "disabled() ? '' : null",
    '(click)': 'selected.set(!selected())',
  },
})
export class Chip {
  readonly selected = model(false);
  readonly size = input<ChipSize>('md');
  readonly disabled = input(false, { transform: booleanAttribute });
}
