import { booleanAttribute, ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ContainerVariant = 'container' | 'grid' | 'stack' | 'cluster';

/**
 * `<tm-container>` bounds the content and centres it. `variant="stack"` puts the children in a column,
 * `"cluster"` in a row that wraps, and `"grid"` in equal tiles that wrap. Where the element matters, put it on a
 * native one: `<ul tmContainer variant="cluster">`.
 *
 * A grid with `columns` has the page's own columns instead: 4 on phones, 8 on tablets and 12 on desktop. A child
 * takes 4 of them (the whole row, half or a third) unless it sets its own `grid-column: span n`; more than 4 does
 * not fit a phone.
 *
 * Children are drawn in document order, so the order read and tabbed through is the order seen. Do not reorder
 * them with `order` or grid placement.
 */
@Component({
  selector: 'tm-container, [tmContainer]',
  templateUrl: './container.html',
  styleUrl: './container.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'container container--' + variant()",
    '[class.container--columns]': 'inColumns()',
  },
})
export class Container {
  readonly variant = input<ContainerVariant>('container');
  /** Gives a grid the page's 4, 8 or 12 columns. The other variants ignore it. */
  readonly columns = input(false, { transform: booleanAttribute });

  protected readonly inColumns = computed(() => this.columns() && this.variant() === 'grid');
}
