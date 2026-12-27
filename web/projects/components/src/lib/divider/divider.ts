import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DividerVariant = 'horizontal' | 'vertical' | 'label';

/**
 * `<tm-divider />`, `<tm-divider variant="vertical" />` or `<tm-divider variant="label">Earlier</tm-divider>`.
 * The rule is a native `hr`: a separator that is never in the tab sequence. The label is ordinary text before
 * it, and may be a heading.
 */
@Component({
  selector: 'tm-divider',
  templateUrl: './divider.html',
  styleUrl: './divider.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'divider divider--' + variant()",
    '[class.divider--inset]': 'inset()',
  },
})
export class Divider {
  readonly variant = input<DividerVariant>('horizontal');
  /** Starts a horizontal rule, and its label, where the message body starts. Phones have no such indent. */
  readonly inset = input(false, { transform: booleanAttribute });
}
