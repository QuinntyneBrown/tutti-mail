import { afterEveryRender, booleanAttribute, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';

export type LinkVariant = 'inline' | 'standalone' | 'external';

/**
 * `<a tmLink href="/settings">settings guide</a>`: a native anchor, so Enter, history, the context menu and
 * `routerLink` work as they do without the component.
 *
 * `external` opens a new tab and says so in the link; it is the only variant that sets `target` and `rel`.
 * While `disabled` the anchor has no destination and cannot be followed or focused.
 */
@Component({
  selector: 'a[tmLink]',
  templateUrl: './link.html',
  styleUrl: './link.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'link link--' + variant()",
    '[attr.target]': "variant() === 'external' ? '_blank' : null",
    '[attr.rel]': "variant() === 'external' ? 'noopener noreferrer' : null",
    '[attr.role]': "disabled() ? 'link' : null",
    '[attr.aria-disabled]': "disabled() ? 'true' : null",
  },
})
export class Link {
  readonly variant = input('inline', {
    alias: 'tmLink',
    transform: (value: LinkVariant | ''): LinkVariant => value || 'inline',
  });
  /** A decorative → after the text, for a standalone link that leads onwards. */
  readonly arrow = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Follows an external link's text. */
  readonly newTabLabel = input('(opens in new tab)');

  constructor() {
    const anchor = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement;
    // The destination belongs to whoever bound it (`href` or `routerLink`), so it is not bound here. It is
    // set aside after each render while disabled, and put back.
    let held: string | null = null;
    afterEveryRender(() => {
      const href = anchor.getAttribute('href');
      if (this.disabled()) {
        if (href === null) return;
        held = href;
        anchor.removeAttribute('href');
      } else if (held !== null) {
        if (href === null) anchor.setAttribute('href', held);
        held = null;
      }
    });
    // In the capture phase, so it comes before a router link's and the host's own (click) listeners.
    anchor.addEventListener(
      'click',
      (event) => {
        if (!this.disabled()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    );
  }
}
