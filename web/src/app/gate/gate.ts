import { Component, input, ViewEncapsulation } from '@angular/core';
import { Brand } from '../brand/brand';
import { Icon } from '../icon/icon';

/** The two halves of setup and sign-in: the house on the left, the form on the right. */
@Component({
  selector: 'div[appGate]',
  imports: [Brand, Icon],
  templateUrl: './gate.html',
  styleUrl: './gate.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'gate' },
})
export class Gate {
  readonly line = input.required<string>({ alias: 'appGate' });
}
