import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * `<section tmCard>` or `<tm-card>`: one surface for a heading, its details and an optional action. The parts
 * marked `tmCardMedia`, `tmCardHeader` and `tmCardActions` are drawn first, second and last; everything else is
 * the details.
 *
 * The card itself is not a control: it has no role, tab stop or click of its own, so Tab reaches its links and
 * buttons only. An interactive card is one that holds a link. Where the card needs a name or list semantics, put
 * it on the element that has them.
 */
@Component({
  selector: 'tm-card, [tmCard]',
  templateUrl: './card.html',
  styleUrl: './card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'card',
    '[class.card--selected]': 'selected()',
  },
})
export class Card {
  /** Marks the card as the chosen one. The page decides which; the card does not select itself. */
  readonly selected = input(false, { transform: booleanAttribute });
  /** Said before a selected card's content. */
  readonly selectedLabel = input('Selected');
}
