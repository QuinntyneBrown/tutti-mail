import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { Button, CODE_BLOCK_WRITE, CodeBlock, DescriptionList, Icon, InlineCode } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-description-list-story',
  imports: [Button, CodeBlock, DescriptionList, Icon, InlineCode],
  templateUrl: './description-list.stories.html',
  styleUrl: './description-list.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class DescriptionListStory {
  readonly story = input.required<string>();

  protected readonly said = signal('');
  // The list copies nothing itself: the page does, and says how it went.
  private readonly write = inject(CODE_BLOCK_WRITE);

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }

  protected async copy(value: string): Promise<void> {
    this.said.set('');
    try {
      await this.write(value);
      this.said.set('Copied');
    } catch {
      this.said.set('Copy failed. Select the text and copy it.');
    }
  }
}
