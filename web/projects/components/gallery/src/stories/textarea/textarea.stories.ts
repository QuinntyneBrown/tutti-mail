import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, FormField, Textarea } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-textarea-story',
  imports: [Button, FormField, ReactiveFormsModule, Textarea],
  templateUrl: './textarea.stories.html',
  styleUrl: './textarea.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TextareaStory {
  readonly story = input.required<string>();
  protected readonly off = new FormControl({ value: 'Thank you.', disabled: true }, { nonNullable: true });
  protected readonly sent = signal(0);
  protected readonly typed = signal('');
  protected readonly correction = computed(() => (this.typed().trim() ? '' : 'Write a message before sending.'));

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
