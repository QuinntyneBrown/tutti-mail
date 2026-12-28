import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { Button, ButtonGroup, Container, Icon } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-button-group-story',
  imports: [Button, ButtonGroup, Container, Icon],
  templateUrl: './button-group.stories.html',
  styleUrl: './button-group.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ButtonGroupStory {
  readonly story = input.required<string>();

  protected readonly sizes = ['sm', 'md'] as const;

  protected readonly filter = signal<'all' | 'unread'>('all');
  protected readonly density = signal<'comfortable' | 'compact'>('comfortable');
  protected readonly starred = signal(true);

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }
}
