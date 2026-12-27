import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon, ICON_NAMES } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-icon-story',
  imports: [Icon],
  templateUrl: './icon.stories.html',
  styleUrl: './icon.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class IconStory {
  readonly story = input.required<string>();
  protected readonly names = ICON_NAMES;
}
