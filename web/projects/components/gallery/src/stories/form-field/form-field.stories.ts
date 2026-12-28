import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ErrorLink, FieldControl, FormField } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-form-field-story',
  imports: [ErrorLink, FieldControl, FormField, ReactiveFormsModule],
  templateUrl: './form-field.stories.html',
  styleUrl: './form-field.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class FormFieldStory {
  readonly story = input.required<string>();
  protected readonly name = new FormControl('Sam', { nonNullable: true });
  protected readonly off = new FormControl({ value: 'Sam', disabled: true }, { nonNullable: true });
  protected readonly typed = signal('');
  // The form's own correction, so the Error story can be tried: it goes once a name is typed.
  protected readonly correction = computed(() => (this.typed().trim() ? '' : 'Enter a display name.'));

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
