import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Skeleton } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-skeleton-story',
  imports: [Skeleton],
  templateUrl: './skeleton.stories.html',
  styleUrl: './skeleton.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SkeletonStory {
  readonly story = input.required<string>();
  protected readonly variants = computed(() => {
    const story = this.story();
    return (['text', 'title', 'circle', 'rectangle', 'row'] as const).filter((variant) =>
      [variant, 'all', 'state-default'].includes(story),
    );
  });
  protected readonly rows = [1, 2, 3];
}
