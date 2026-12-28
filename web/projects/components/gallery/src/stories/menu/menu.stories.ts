import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Menu, type MenuItem } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-menu-story',
  imports: [Menu],
  templateUrl: './menu.stories.html',
  styleUrl: './menu.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class MenuStory {
  readonly story = input.required<string>();
  protected readonly toggled = signal(false);
  protected readonly items = computed<MenuItem[]>(() => {
    const story = this.story();
    const archive: MenuItem = { label: 'Archive' };
    if (['icons', 'state-default', 'state-open'].includes(story)) archive.icon = 'archive';
    if (story === 'shortcuts') archive.shortcut = ['E'];
    if (story === 'checkable' || story === 'state-checked') {
      return [archive, { label: 'Starred', checked: (story === 'state-checked') !== this.toggled() }];
    }
    return [archive, {
      label: story === 'danger' ? 'Delete forever' : 'Mark unread',
      section: story === 'sections',
      disabled: story === 'state-disabled-item',
    }];
  });
}
