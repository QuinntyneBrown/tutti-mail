import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { AVATAR_TONES, Chip, ChipLabel, ChipRemove, Container } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-chip-story',
  imports: [Chip, ChipLabel, ChipRemove, Container],
  templateUrl: './chip.stories.html',
  styleUrl: './chip.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ChipStory {
  readonly story = input.required<string>();

  protected readonly tones = AVATAR_TONES;
  protected readonly sizes = ['sm', 'md'] as const;
  protected readonly people = signal(['Sam', 'Avery', 'Robin']);

  protected shows(variant: string): boolean {
    const story = this.story();
    return story === variant || story === 'all';
  }

  protected remove(person: string): void {
    this.people.update((people) => people.filter((other) => other !== person));
  }
}
