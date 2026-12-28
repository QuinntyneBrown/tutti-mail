import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DescriptionListVariant = 'horizontal' | 'vertical';

/**
 * `<dl tmDescriptionList="vertical">`: the native description list, for details such as a server's address.
 * Put each term and its value in a `<div>`, which HTML allows in a `dl`, so they stay together:
 * `<div><dt>Host</dt><dd>home.arpa</dd></div>`. Horizontal sets the pairs in a row, with each term beside its
 * value on a wide screen and over it on a phone; vertical stacks them, term over value.
 *
 * The list is not a control: Tab reaches only what the page puts in a value, normally its copy action, which
 * goes to the end of the row. Give an icon action its own name, such as "Copy host". The page does the copying;
 * `tm-code-block` with `copy` does it for a literal.
 */
@Component({
  selector: 'dl[tmDescriptionList]',
  templateUrl: './description-list.html',
  styleUrl: './description-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'description-list description-list--' + variant()" },
})
export class DescriptionList {
  readonly variant = input('horizontal', {
    alias: 'tmDescriptionList',
    transform: (value: DescriptionListVariant | ''): DescriptionListVariant => value || 'horizontal',
  });
}
