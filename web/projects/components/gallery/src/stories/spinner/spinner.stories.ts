import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Button, Spinner } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-spinner-story',
  imports: [Button, Spinner],
  templateUrl: './spinner.stories.html',
  styleUrl: './spinner.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SpinnerStory {
  readonly story = input.required<string>();
  protected readonly variants = computed(() => {
    const story = this.story();
    return (['standalone', 'inline'] as const).filter((variant) =>
      [variant, 'all', 'state-default'].includes(story),
    );
  });
  protected readonly sizes = ['sm', 'md', 'lg'] as const;
  protected readonly sending = signal(false);
}
