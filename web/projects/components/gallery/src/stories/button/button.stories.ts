import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { Button, Icon, type ButtonVariant } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

interface Example {
  readonly name: string;
  readonly variant: ButtonVariant;
  readonly text: string;
  readonly leading?: 'pencil';
  readonly trailing?: 'chevron-right';
  readonly label?: string;
  readonly block?: boolean;
}

const examples: readonly Example[] = [
  { name: 'primary', variant: 'primary', text: 'Send' },
  { name: 'secondary', variant: 'secondary', text: 'Cancel' },
  { name: 'ghost', variant: 'ghost', text: 'Close' },
  { name: 'link', variant: 'link', text: 'Learn more' },
  { name: 'danger', variant: 'danger', text: 'Delete draft' },
  { name: 'leading-icon', variant: 'primary', text: 'Write', leading: 'pencil' },
  { name: 'trailing-icon', variant: 'primary', text: 'Next', trailing: 'chevron-right' },
  { name: 'icon-only', variant: 'ghost', text: '', leading: 'pencil', label: 'Write' },
  { name: 'block', variant: 'primary', text: 'Send', block: true },
];

@Component({
  selector: 'gallery-button-story',
  imports: [Button, Icon],
  templateUrl: './button.stories.html',
  styleUrl: './button.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ButtonStory {
  readonly story = input.required<string>();
  protected readonly state = computed(() =>
    this.story().startsWith('state-') ? this.story().slice('state-'.length) : '',
  );
  protected readonly shown = computed(() => {
    const one = examples.filter((example) => example.name === this.story());
    return one.length ? one : examples;
  });
  // The toggle and the trigger start in the state their story names and then follow the person.
  protected readonly pressed = linkedSignal(() => this.state() === 'pressed');
  protected readonly expanded = linkedSignal(() => this.state() === 'expanded');
}
