import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { Radio, RadioControl, RadioGroup } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-radio-group-story',
  imports: [Radio, RadioControl, RadioGroup, ReactiveFormsModule],
  templateUrl: './radio-group.stories.html',
  styleUrl: './radio-group.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class RadioGroupStory {
  readonly story = input.required<string>();

  protected readonly verticalChoice = new FormControl<'light' | 'dark'>('light', { nonNullable: true });
  protected readonly horizontalChoice = new FormControl<'light' | 'dark'>('light', { nonNullable: true });
  protected readonly cardsChoice = new FormControl<'system' | 'light' | 'dark'>('light', { nonNullable: true });
  protected readonly checkedChoice = new FormControl<'light' | 'dark'>('dark', { nonNullable: true });
  protected readonly requiredChoice = new FormControl<'light' | 'dark' | ''>('', { nonNullable: true });
  protected readonly correction = toSignal(
    this.requiredChoice.valueChanges.pipe(
      map((choice) => (choice ? '' : 'Choose an appearance for this device.')),
    ),
    { initialValue: 'Choose an appearance for this device.' },
  );
  protected readonly disabledChoice = new FormControl<'light' | 'dark'>(
    { value: 'light', disabled: true },
    { nonNullable: true },
  );

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
