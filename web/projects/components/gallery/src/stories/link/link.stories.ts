import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Link } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-link-story',
  imports: [Link],
  templateUrl: './link.stories.html',
  styleUrl: './link.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class LinkStory {
  readonly story = input.required<string>();
  protected readonly disabled = computed(() => this.story() === 'state-disabled');
  // The visited story points at itself, which the browser has certainly visited.
  protected readonly here = computed(() => (this.story() === 'state-visited' ? '' : '#destination'));
  protected shows(variant: string): boolean {
    return !['inline', 'standalone', 'external'].includes(this.story()) || this.story() === variant;
  }
}
