import { Component, input, model, signal, ViewEncapsulation } from '@angular/core';
import { Icon } from '../icon/icon';

let fields = 0;

/** A labelled input with help or an error under it; passwords can be shown. */
@Component({
  selector: 'div[appField]',
  imports: [Icon],
  templateUrl: './field.html',
  styleUrl: './field.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'field', '[class.field--invalid]': '!!error()' },
})
export class Field {
  readonly label = input.required<string>({ alias: 'appField' });
  readonly value = model('');
  readonly type = input<'text' | 'password'>('text');
  readonly suffix = input('');
  readonly help = input('');
  readonly error = input('');
  readonly autocomplete = input('off');
  readonly maxlength = input(256);
  readonly id = `field-${++fields}`;
  readonly shown = signal(false);
}
