import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { Button, Tooltip, TooltipTrigger } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-tooltip-story',
  imports: [Button, Tooltip, TooltipTrigger],
  templateUrl: './tooltip.stories.html',
  styleUrl: './tooltip.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TooltipStory {
  readonly story = input.required<string>();

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      if (this.story() === 'state-visible') host.nativeElement.querySelector('button')?.focus();
    });
  }
}
