import { Component, ViewEncapsulation } from '@angular/core';
import { Brand } from '../brand/brand';

@Component({
  selector: 'div[appZero]',
  imports: [Brand],
  templateUrl: './inbox-zero.html',
  styleUrl: './inbox-zero.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'zero' },
})
export class InboxZero {}
