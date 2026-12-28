import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Avatar, Button, Link, List, ListActions, ListItem, ListMedia, ListMeta } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-list-story',
  imports: [Avatar, Button, Link, List, ListActions, ListItem, ListMedia, ListMeta],
  templateUrl: './list.stories.html',
  styleUrl: './list.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ListStory {
  readonly story = input.required<string>();

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }

  // A link needs a destination; this one stays on the story.
  protected here(): string {
    return location.search + '#';
  }
}
