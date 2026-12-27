import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Divider } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-divider-story',
  imports: [Divider],
  templateUrl: './divider.stories.html',
  styleUrl: './divider.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class DividerStory {
  readonly story = input.required<string>();
  protected shows(variant: string): boolean {
    return !['horizontal', 'vertical', 'label', 'inset', 'wrapping'].includes(this.story()) || this.story() === variant;
  }
}
