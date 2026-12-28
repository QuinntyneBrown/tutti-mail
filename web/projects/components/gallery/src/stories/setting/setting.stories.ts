import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  Button,
  Card,
  FormField,
  Icon,
  Select,
  Setting,
  SettingIcon,
  SwitchControl,
} from '../../../../src/public-api';
import stories from './stories.json';

export { stories };

@Component({
  selector: 'gallery-setting-story',
  imports: [ReactiveFormsModule, Button, Card, FormField, Icon, Select, Setting, SettingIcon, SwitchControl],
  templateUrl: './setting.stories.html',
  styleUrl: './setting.stories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SettingStory {
  readonly story = input.required<string>();

  protected readonly alerts = new FormControl(false, { nonNullable: true });
  protected readonly alertsSaved = signal(false);
  protected readonly zone = new FormControl('Toronto', { nonNullable: true });
  protected readonly zoneSaved = signal(false);
  protected readonly delay = new FormControl(10, { nonNullable: true });
  protected readonly delaySaved = signal(false);
  protected readonly editSaved = signal(false);

  protected readonly changedAlerts = new FormControl(false, { nonNullable: true });
  protected readonly changedZone = new FormControl('Toronto', { nonNullable: true });
  protected readonly disabledAlerts = new FormControl({ value: false, disabled: true }, { nonNullable: true });
  protected readonly disabledZone = new FormControl({ value: 'Toronto', disabled: true }, { nonNullable: true });
  protected readonly narrowZone = new FormControl('America/Argentina/ComodRivadavia', { nonNullable: true });

  protected shows(name: string): boolean {
    const story = this.story();
    return story === name || story === 'all';
  }
}
