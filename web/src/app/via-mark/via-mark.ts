import { Component, input, ViewEncapsulation } from '@angular/core';

/** The mark on mail a program sent (TM-047). */
@Component({
  selector: 'span[appVia]',
  templateUrl: './via-mark.html',
  styleUrl: './via-mark.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'via', '[attr.title]': "'Sent by a program with the token “' + appVia() + '”'" },
})
export class ViaMark {
  readonly appVia = input.required<string>();
}
