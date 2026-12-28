import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Container } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-container-story',
  imports: [Container],
  templateUrl: './container.stories.html',
  styleUrl: './container.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ContainerStory {
  readonly story = input.required<string>();
  // The guide's variants and their children.
  protected readonly variants = ['container', 'grid', 'stack', 'cluster'] as const;
  protected readonly mailboxes = ['Inbox', 'Starred', 'Sent'];
  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all' || story === 'state-default';
  }
}
