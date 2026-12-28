import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * `<code tmCode>home.arpa</code>`: a literal inside a line of text, such as a host name. It is the native element,
 * takes no focus and wraps rather than widens its line.
 */
@Component({
  selector: 'code[tmCode]',
  templateUrl: './code-inline.html',
  styleUrl: './code-inline.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-code' },
})
export class InlineCode {}
