import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { Button, type ButtonSize } from '../button/button';
import { InlineMessage } from '../inline-message/inline-message';

export type DialogVariant = 'default' | 'destructive' | 'form' | 'scrollable' | 'full-screen';

let dialogs = 0;

/**
 * Bind [(open)] and project the body and optional [tmDialogAction] controls.
 * Set actionLabel for a confirmation button. The host owns validation and saves,
 * closes on success and manages the state of any extra actions it supplies.
 */
@Component({
  selector: 'tm-dialog',
  imports: [Button, InlineMessage],
  templateUrl: './dialog.html',
  styleUrl: './dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Dialog {
  readonly open = model(false);
  readonly heading = input.required<string>();
  readonly variant = input<DialogVariant>('default');
  readonly size = input<ButtonSize>('md');
  readonly cancelLabel = input('Cancel');
  readonly actionLabel = input('');
  readonly busyLabel = input('Saving…');
  readonly busy = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly error = input('');
  readonly confirmed = output<void>();

  protected readonly id = `tm-dialog-${++dialogs}`;
  private readonly panel = viewChild.required<ElementRef<HTMLDialogElement>>('panel');
  private readonly cancel = viewChild.required<Button, ElementRef<HTMLButtonElement>>('cancel', { read: ElementRef });

  constructor() {
    afterRenderEffect((cleanup) => {
      if (!this.open()) return;
      const panel = this.panel().nativeElement;
      const opener = panel.ownerDocument.activeElement;
      panel.showModal?.();
      this.cancel().nativeElement.focus();
      cleanup(() => {
        panel.close?.();
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      });
    });
  }

  close() {
    this.open.set(false);
  }

  protected backdrop(event: MouseEvent) {
    const panel = this.panel().nativeElement;
    if (event.target !== panel) return;
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) this.close();
  }

  // Some browsers skip buttons on Tab. Include them even when the only stops are actions.
  protected cycle(event: KeyboardEvent) {
    if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const panel = this.panel().nativeElement;
    const candidates = panel.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]',
    );
    const visible = [...candidates].filter((item) =>
      item.tabIndex >= 0 && !item.matches(':disabled, input[type=hidden]') &&
      !item.closest('[inert], [hidden]') && (item.checkVisibility?.({ visibilityProperty: true }) ?? true),
    );
    // A native radio group is one stop. Arrow keys still belong to the browser.
    const stops = visible.filter((item) => {
      if (!(item instanceof HTMLInputElement) || item.type !== 'radio' || !item.name) return true;
      const group = visible.filter((other) => other instanceof HTMLInputElement &&
        other.type === 'radio' && other.name === item.name && other.form === item.form);
      return item === (group.find((option) => option.matches(':checked')) ?? group[0]);
    });
    const current = stops.findIndex((item) => item === event.target);
    if (current < 0) return;
    event.preventDefault();
    stops[(current + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  }
}
