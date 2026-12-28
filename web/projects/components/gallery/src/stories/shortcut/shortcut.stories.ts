import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Shortcut } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-shortcut-story',
  imports: [Shortcut],
  templateUrl: './shortcut.stories.html',
  styleUrl: './shortcut.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ShortcutStory {
  readonly story = input.required<string>();
  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all' || story === 'state-default';
  }
}
