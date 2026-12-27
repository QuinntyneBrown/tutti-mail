import { booleanAttribute, ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'link' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

/**
 * `<button tmButton="primary">Send</button>`: a native button, so Enter and Space work as the browser does them.
 * Icons are projected (`<svg tmIcon="pencil"></svg>` before or after the text); a button with only an icon needs
 * an `aria-label`. It is `type="button"` unless the template says otherwise.
 *
 * While `loading` it stays focusable but does nothing. The page announces the pending action in its own status
 * region.
 */
@Component({
  selector: 'button[tmButton]',
  templateUrl: './button.html',
  styleUrl: './button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': "'button button--' + variant() + ' button--' + size()",
    '[class.button--block]': 'block()',
    '[attr.disabled]': "disabled() ? '' : null",
    '[attr.aria-disabled]': "loading() ? 'true' : null",
    '[attr.aria-busy]': "loading() ? 'true' : null",
    '[attr.aria-pressed]': 'pressed() ?? null',
    '[attr.aria-expanded]': 'expanded() ?? null',
  },
})
export class Button {
  readonly variant = input('secondary', {
    alias: 'tmButton',
    transform: (value: ButtonVariant | ''): ButtonVariant => value || 'secondary',
  });
  readonly size = input<ButtonSize>('md');
  readonly block = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });
  /** Shown in place of the content while loading, for example "Sending…". */
  readonly loadingLabel = input('');
  /** Set on a toggle only. */
  readonly pressed = input<boolean>();
  /** Set on a button that opens and closes something only. */
  readonly expanded = input<boolean>();

  constructor() {
    const button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
    if (!button.hasAttribute('type')) button.type = 'button';
    // In the capture phase, so it comes before the host's own (click) listeners and before a form is submitted.
    button.addEventListener(
      'click',
      (event) => {
        if (!this.loading()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      },
      true,
    );
  }
}
