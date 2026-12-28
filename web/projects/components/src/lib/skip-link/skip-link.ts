import { ChangeDetectionStrategy, Component, DOCUMENT, inject, input } from '@angular/core';

/**
 * `<a tmSkipLink>Skip to content</a>`: the first thing in the page, out of sight until it has focus. Put it
 * before the sidebar, so the first Tab reaches it.
 *
 * Following it focuses the element with the id it names (`main` by default) and scrolls there, without
 * changing the address: under a `<base href>` a bare `#main` would load the start page instead. A target that
 * cannot take focus gets `tabindex="-1"`.
 */
@Component({
  selector: 'a[tmSkipLink]',
  templateUrl: './skip-link.html',
  styleUrl: './skip-link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'skip-link',
    '[attr.href]': "'#' + target()",
    '(click)': 'skip($event)',
  },
})
export class SkipLink {
  /** The id of the main landmark. */
  readonly target = input('main', { alias: 'tmSkipLink', transform: (id: string) => id || 'main' });
  private readonly document = inject(DOCUMENT);

  protected skip(event: MouseEvent): void {
    // A click for a new tab or window is the browser's.
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const target = this.document.getElementById(this.target());
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute('tabindex') && target.tabIndex < 0) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'start' });
  }
}
