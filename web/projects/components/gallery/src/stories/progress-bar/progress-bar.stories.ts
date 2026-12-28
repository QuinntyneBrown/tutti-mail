import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Button, ProgressBar } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

const EXAMPLES = [
  { variant: 'determinate', label: 'Attachment', value: 42 },
  { variant: 'indeterminate', label: 'Attachment', value: null },
  { variant: 'label', label: 'Uploading', value: 42 },
  { variant: 'success', label: 'Attached', value: 100 },
  { variant: 'danger', label: 'Transfer failed', value: 42 },
] as const;

@Component({
  selector: 'gallery-progress-bar-story',
  imports: [Button, ProgressBar],
  templateUrl: './progress-bar.stories.html',
  styleUrl: './progress-bar.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ProgressBarStory {
  readonly story = input.required<string>();
  protected readonly examples = computed(() => {
    const story = this.story();
    return EXAMPLES.filter(({ variant }) => [variant, 'all', 'state-default'].includes(story));
  });
  protected readonly sent = signal(0);
}
