import { ChangeDetectionStrategy, Component, input, numberAttribute } from '@angular/core';

/**
 * `<tm-avatar-group [more]="2"><tm-avatar name="Sam" /></tm-avatar-group>`: portraits in a row, and a count of
 * the people not drawn. With a `label` the group is one picture with that name.
 */
@Component({
  selector: 'tm-avatar-group',
  templateUrl: './avatar-group.html',
  styleUrl: './avatar-group.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'avatar-group',
    '[attr.role]': "label() ? 'img' : null",
    '[attr.aria-label]': 'label() || null',
  },
})
export class AvatarGroup {
  readonly more = input(0, { transform: numberAttribute });
  /** Text that follows the number for assistive technology. */
  readonly moreLabel = input('more');
  readonly label = input('');
}
