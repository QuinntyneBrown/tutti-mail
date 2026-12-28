import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Avatar, Badge, Button, Card, CardActions, CardHeader, CardMedia, Link } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-card-story',
  imports: [Avatar, Badge, Button, Card, CardActions, CardHeader, CardMedia, Link],
  templateUrl: './card.stories.html',
  styleUrl: './card.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CardStory {
  readonly story = input.required<string>();

  // Drawn here, so the story loads nothing (TM-045).
  protected readonly picture =
    'data:image/svg+xml,' +
    encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="160"><rect width="640" height="160" fill="gray"/></svg>');

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }

  // A link needs a destination; this one stays on the story.
  protected here(): string {
    return location.search + '#';
  }
}
