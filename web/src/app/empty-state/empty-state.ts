import { Component, input, ViewEncapsulation } from '@angular/core';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';

@Component({
  selector: 'div[appEmpty]',
  imports: [Icon],
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'empty' },
})
export class EmptyState {
  readonly icon = input.required<IconName>();
  readonly heading = input.required<string>({ alias: 'appEmpty' });
  readonly text = input.required<string>();
}
