import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ErrorLink, InlineMessage } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-inline-message-story',
  imports: [ErrorLink, InlineMessage],
  templateUrl: './inline-message.stories.html',
  styleUrl: './inline-message.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class InlineMessageStory {
  readonly story = input.required<string>();
  // The guide's variants and their words.
  protected readonly examples = [
    ['hint', 'Shown on outgoing mail.', 'Sam'],
    ['error', 'Enter a display name.', ''],
    ['success', 'Name saved.', 'Sam'],
  ] as const;
  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all' || story === 'state-default';
  }
}
