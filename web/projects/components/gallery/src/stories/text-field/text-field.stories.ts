import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FieldControl, TextField } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-text-field-story',
  imports: [FieldControl, ReactiveFormsModule, TextField],
  templateUrl: './text-field.stories.html',
  styleUrl: './text-field.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TextFieldStory {
  readonly story = input.required<string>();
  protected readonly off = new FormControl({ value: 'Sam', disabled: true }, { nonNullable: true });
  protected readonly offPassword = new FormControl({ value: 'example', disabled: true }, { nonNullable: true });
  protected readonly typed = signal('sam@');
  // The form's own correction, so the Invalid story can be tried: it goes once an address is whole.
  protected readonly correction = computed(() =>
    /.@./.test(this.typed()) ? '' : 'Enter an address such as sam@home.arpa.',
  );

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
