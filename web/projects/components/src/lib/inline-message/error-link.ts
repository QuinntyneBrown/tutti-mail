import { ChangeDetectionStrategy, Component, DOCUMENT, inject, input } from '@angular/core';
import { followInPage } from '../shared/follow-in-page';

/**
 * `<a tmErrorLink="name">Enter your name.</a>`, in an error summary: following it focuses the control with that
 * id, without changing the address or what was typed.
 */
@Component({
  selector: 'a[tmErrorLink]',
  templateUrl: './error-link.html',
  styleUrl: './error-link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-message inline-message--error',
    '[attr.href]': "'#' + control()",
    '(click)': 'follow($event)',
  },
})
export class ErrorLink {
  /** The id of the control to correct. */
  readonly control = input.required<string>({ alias: 'tmErrorLink' });
  private readonly document = inject(DOCUMENT);

  protected follow(event: MouseEvent): void {
    // Focusing scrolls the control into view and leaves room above it for its label.
    followInPage(event, this.document, this.control())?.focus();
  }
}
