import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BadgeVariant = 'neutral' | 'info' | 'success' | 'warning' | 'danger' | 'solid' | 'count';

/**
 * `<tm-badge variant="danger">Revoked</tm-badge>` or `<tm-badge variant="count">3 unread</tm-badge>`.
 *
 * The words carry the status, so give them: the colour only repeats it, and a bare number or dot says nothing.
 * It is plain text, with no role and no tab stop. A short label stays whole and the parent row wraps round it.
 */
@Component({
  selector: 'tm-badge',
  templateUrl: './badge.html',
  styleUrl: './badge.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'badge badge--' + variant()" },
})
export class Badge {
  readonly variant = input<BadgeVariant>('neutral');
}
