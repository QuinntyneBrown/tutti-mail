import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type InlineMessageVariant = 'hint' | 'error' | 'success';

/**
 * `<small tmInlineMessage="error" id="name-help">Enter a display name.</small>` under a control that has
 * `aria-describedby="name-help"`, so the message is read with it. It takes a hint unless told otherwise.
 *
 * The words carry the meaning, so say what to do: an error is also coloured, but a success looks like a hint. It is
 * a polite status region: keep the element in place and change its words and variant, so that the change is heard.
 * One that arrives in the page with its words already in it may stay silent. It never touches the control, so
 * keep what was typed and set the control's own `aria-invalid`. In an error summary use `a[tmErrorLink]`.
 */
@Component({
  selector: 'small[tmInlineMessage]',
  templateUrl: './inline-message.html',
  styleUrl: './inline-message.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'status',
    '[class]': "'inline-message inline-message--' + variant()",
  },
})
export class InlineMessage {
  readonly variant = input('hint', {
    alias: 'tmInlineMessage',
    transform: (value: InlineMessageVariant | ''): InlineMessageVariant => value || 'hint',
  });
}
