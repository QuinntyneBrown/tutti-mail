import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Badge } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-badge-story',
  imports: [Badge],
  templateUrl: './badge.stories.html',
  styleUrl: './badge.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class BadgeStory {
  readonly story = input.required<string>();
  // The guide's variants and their words.
  protected readonly examples = [
    ['neutral', 'Member'],
    ['info', 'Read only'],
    ['success', 'Active'],
    ['warning', 'Expiring'],
    ['danger', 'Revoked'],
    ['solid', 'New'],
    ['count', '3 unread'],
  ] as const;
  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all' || story === 'state-default';
  }
}
