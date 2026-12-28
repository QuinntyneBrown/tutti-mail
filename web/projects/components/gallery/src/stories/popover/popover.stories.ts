import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Button, FieldControl, Popover, TextField } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-popover-story',
  imports: [Button, FieldControl, Popover, ReactiveFormsModule, TextField],
  templateUrl: './popover.stories.html',
  styleUrl: './popover.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class PopoverStory {
  readonly story = input.required<string>();
  protected readonly name = new FormControl('Sam', { nonNullable: true });
  protected saved = this.name.value;
}
