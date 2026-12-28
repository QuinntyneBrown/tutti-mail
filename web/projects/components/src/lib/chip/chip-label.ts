import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { AvatarTone } from '../avatar/avatar';

/**
 * `<tm-chip tone="green">Garden</tm-chip>`: the static chip, a label's name in its colour. It is plain text, with
 * no role and no tab stop, and the words carry the meaning.
 */
@Component({
  selector: 'tm-chip',
  templateUrl: './chip-label.html',
  styleUrl: './chip-label.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'chip chip--static chip--' + tone()" },
})
export class ChipLabel {
  readonly tone = input<AvatarTone>('grey');
}
