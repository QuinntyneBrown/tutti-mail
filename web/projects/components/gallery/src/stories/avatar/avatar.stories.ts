import { ChangeDetectionStrategy, Component, input } from '@angular/core';
// The guide's picture, inlined by the build so that nothing is fetched.
import picture from '../../../../../../../docs/design/brand/mark.svg' with { loader: 'dataurl' };
import { Avatar, AVATAR_TONES, AvatarGroup } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-avatar-story',
  imports: [Avatar, AvatarGroup],
  templateUrl: './avatar.stories.html',
  styleUrl: './avatar.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class AvatarStory {
  readonly story = input.required<string>();
  protected readonly picture = picture;
  protected readonly sizes = ['xs', 'sm', 'md', 'lg'] as const;
  protected readonly tones = AVATAR_TONES;
  protected shows(variant: string): boolean {
    return !stories.variants.includes(this.story()) || this.story() === 'all' || this.story() === variant;
  }
}
