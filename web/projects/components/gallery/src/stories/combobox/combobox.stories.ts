import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { map, startWith, Subject, switchMap, timer } from 'rxjs';
import { Combobox, type ComboboxValue, type ComboboxVariant } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

const suggestions = ['Sam Okafor', 'Search for Sam'];
const longNames = Array.from({ length: 12 }, (_, i) => 'Directory entry ' + (i + 1) + ' ' + 'long'.repeat(18));

@Component({
  selector: 'gallery-combobox-story',
  imports: [Combobox, ReactiveFormsModule],
  templateUrl: './combobox.stories.html',
  styleUrl: './combobox.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ComboboxStory {
  readonly story = input.required<string>();
  protected readonly variant = computed<ComboboxVariant>(() => {
    switch (this.story()) {
      case 'multiple': return 'multiple';
      case 'async':
      case 'state-loading': return 'async';
      default: return 'single';
    }
  });
  protected readonly control = computed(() => new FormControl<ComboboxValue>({
    value: this.variant() === 'multiple' ? ['Avery'] : null,
    disabled: this.story() === 'state-disabled',
  }));

  // A local lookup that discards superseded replies.
  protected readonly query = new Subject<string>();
  protected readonly reply = toSignal(this.query.pipe(
    switchMap(text => timer(80).pipe(
      map(() => suggestions.filter(name => name.toLowerCase().includes(text.toLowerCase()))),
      startWith(null),
    )),
  ), { initialValue: suggestions });
  protected readonly options = computed(() => {
    switch (this.story()) {
      case 'state-no-results': return [];
      case 'state-long': return longNames;
      case 'async': return this.reply() ?? [];
      default: return suggestions;
    }
  });
}
