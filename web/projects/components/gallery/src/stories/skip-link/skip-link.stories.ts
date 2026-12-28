import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';
import { SkipLink } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-skip-link-story',
  imports: [SkipLink],
  templateUrl: './skip-link.stories.html',
  styleUrl: './skip-link.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SkipLinkStory {
  readonly story = input.required<string>();
  private readonly link = viewChild.required(SkipLink, { read: ElementRef });

  constructor() {
    afterNextRender(() => {
      if (['wrapping', 'state-focused'].includes(this.story())) this.link().nativeElement.focus();
    });
  }
}
