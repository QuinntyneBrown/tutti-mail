import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { FormField, Select } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-select-story',
  imports: [FormField, ReactiveFormsModule, Select],
  templateUrl: './select.stories.html',
  styleUrl: './select.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SelectStory {
  readonly story = input.required<string>();
  protected readonly sizes = ['sm', 'md', 'lg'] as const;
  protected readonly off = new FormControl({ value: 'Toronto', disabled: true }, { nonNullable: true });
  protected readonly zone = new FormControl('', { nonNullable: true });
  protected readonly correction = toSignal(
    this.zone.valueChanges.pipe(map((zone) => (zone ? '' : 'Choose a time zone.'))),
    { initialValue: 'Choose a time zone.' },
  );

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
