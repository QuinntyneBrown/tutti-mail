import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ButtonGroupVariant = 'segmented' | 'toolbar';

let groups = 0;

/**
 * `<tm-button-group label="Show">` around `button[tmButton]`s: related choices (`segmented`) or related actions
 * (`variant="toolbar"`), read out under one name. Keep unrelated actions, such as account and message actions, in
 * groups of their own. Put the groups in a `tm-container variant="cluster"`, which wraps between them, and give it
 * a wider `column-gap` than a group has, so that side by side they do not read as one.
 *
 * The buttons stay native: Tab reaches each one, and Space or Enter presses it. The group holds no selection: the
 * host sets `[pressed]` on each toggle, and leaves it off an action.
 */
@Component({
  selector: 'tm-button-group, [tmButtonGroup]',
  templateUrl: './button-group.html',
  styleUrl: './button-group.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'button-group button-group--' + variant()",
    role: 'group',
    '[attr.aria-label]': 'showLabel() ? null : label()',
    '[attr.aria-labelledby]': 'showLabel() ? labelId : null',
  },
})
export class ButtonGroup {
  readonly variant = input<ButtonGroupVariant>('segmented');
  /** The group's name, which says what its buttons act on or choose. */
  readonly label = input.required<string>();
  /** Draws the name before the buttons as well. */
  readonly showLabel = input(false, { transform: booleanAttribute });

  protected readonly labelId = `tm-button-group-${++groups}`;
}
