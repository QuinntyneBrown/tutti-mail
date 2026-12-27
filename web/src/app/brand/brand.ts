import { Component, input, ViewEncapsulation } from '@angular/core';

/** The lockup or the mark, drawn as in docs/design/brand. */
@Component({
  selector: 'span[appBrand]',
  templateUrl: './brand.html',
  styleUrl: './brand.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Brand {
  readonly appBrand = input.required<'lockup' | 'mark'>();
}
