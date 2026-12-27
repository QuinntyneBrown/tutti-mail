import { Component, ViewEncapsulation } from '@angular/core';

@Component({
  selector: 'div[appZero]',
  templateUrl: './inbox-zero.html',
  styleUrl: './inbox-zero.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'zero' },
})
export class InboxZero {
  readonly nodes = [
    [32, 9],
    [53, 27],
    [53, 54],
    [11, 54],
    [11, 27],
  ];
}
