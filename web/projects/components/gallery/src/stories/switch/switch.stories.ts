import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Switch, SwitchControl } from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-switch-story',
  imports: [ReactiveFormsModule, Switch, SwitchControl],
  templateUrl: './switch.stories.html',
  styleUrl: './switch.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SwitchStory {
  readonly story = input.required<string>();

  protected readonly leftAlerts = new FormControl(false, { nonNullable: true });
  protected readonly rightAlerts = new FormControl(false, { nonNullable: true });
  protected readonly describedAlerts = new FormControl(false, { nonNullable: true });
  protected readonly onLeft = new FormControl(true, { nonNullable: true });
  protected readonly onRight = new FormControl(true, { nonNullable: true });
  protected readonly onDescribed = new FormControl(true, { nonNullable: true });
  protected readonly offLeft = new FormControl(false, { nonNullable: true });
  protected readonly offRight = new FormControl(false, { nonNullable: true });
  protected readonly offDescribed = new FormControl(false, { nonNullable: true });
  protected readonly disabledOff = new FormControl({ value: false, disabled: true }, { nonNullable: true });
  protected readonly disabledOn = new FormControl({ value: true, disabled: true }, { nonNullable: true });

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
