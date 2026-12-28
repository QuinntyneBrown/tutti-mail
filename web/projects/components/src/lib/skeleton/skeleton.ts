import { ChangeDetectionStrategy, Component, computed, input, numberAttribute } from '@angular/core';
import { announced } from '../shared/announced';

export type SkeletonVariant = 'text' | 'title' | 'circle' | 'rectangle' | 'row';

/**
 * `<tm-skeleton variant="row" label="Loading mail" />` or `<tm-skeleton lines="3" />`.
 *
 * Holds the place of content that is on its way: put it where that content will be, at the same density. It is a
 * busy region of decorative bones, hidden from screen readers, with no tab stop. A page decides when to show it
 * (after 150 ms, L2-039) and removes it when the content arrives. `label` names the wait for screen readers, from
 * a status region beside the busy one; give it to one skeleton of a group, not to each.
 */
@Component({
  selector: 'tm-skeleton',
  templateUrl: './skeleton.html',
  styleUrl: './skeleton.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'skeleton-group skeleton-group--' + variant()",
  },
})
export class Skeleton {
  readonly variant = input<SkeletonVariant>('text');
  /** How many lines of text are coming; the last is drawn short. The other variants take no notice. */
  readonly lines = input(1, { transform: numberAttribute });
  readonly label = input('');

  protected readonly bones = computed(() => {
    const variant = this.variant();
    if (variant === 'row') return ['row', 'text'];
    const count = variant === 'text' ? Math.max(1, Math.floor(this.lines()) || 1) : 1;
    return new Array<string>(count).fill(variant);
  });
  protected readonly announced = announced(this.label);
}
