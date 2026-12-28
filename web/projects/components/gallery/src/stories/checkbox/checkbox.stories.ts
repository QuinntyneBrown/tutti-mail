import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { Checkbox, CheckboxControl, CheckboxGroup, InlineCode } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-checkbox-story',
  imports: [Checkbox, CheckboxControl, CheckboxGroup, InlineCode, ReactiveFormsModule],
  templateUrl: './checkbox.stories.html',
  styleUrl: './checkbox.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CheckboxStory {
  readonly story = input.required<string>();

  protected readonly checkedRead = new FormControl(true, { nonNullable: true });
  protected readonly checkedSend = new FormControl(true, { nonNullable: true });

  protected readonly mixedRead = signal(true);
  protected readonly mixedSend = signal(false);
  protected readonly allMixedChosen = computed(() => this.mixedRead() && this.mixedSend());
  protected readonly someMixedChosen = computed(() => this.mixedRead() !== this.mixedSend());

  protected readonly requiredAccess = new FormGroup({
    read: new FormControl(false, { nonNullable: true }),
    send: new FormControl(false, { nonNullable: true }),
  });
  protected readonly correction = toSignal(
    this.requiredAccess.valueChanges.pipe(
      map(({ read, send }) => (read || send ? '' : 'Select a permission.')),
    ),
    { initialValue: 'Select a permission.' },
  );

  protected readonly disabledOn = new FormControl({ value: true, disabled: true }, { nonNullable: true });

  protected toggleAll(checked: boolean): void {
    this.mixedRead.set(checked);
    this.mixedSend.set(checked);
  }

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
