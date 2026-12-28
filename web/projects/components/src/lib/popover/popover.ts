import {
  afterRenderEffect,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  effect,
  ElementRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { Button } from '../button/button';
import { anchorPanel } from '../shared/anchor-panel';

let panels = 0;

/**
 * A non-modal account disclosure. Project the body and optional [tmPopoverAction] controls.
 * The host owns form values and calls close() after a successful action.
 */
@Component({
  selector: 'tm-popover',
  imports: [Button],
  templateUrl: './popover.html',
  styleUrl: './popover.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'popover',
    '(keydown.escape)': 'escape($event)',
  },
})
export class Popover {
  readonly anchor = input.required<string>();
  readonly heading = input.required<string>();
  readonly cancelLabel = input('Cancel');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly open = model(false);
  protected readonly id = `tm-popover-${++panels}`;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly trigger = viewChild.required<Button, ElementRef<HTMLButtonElement>>('trigger', { read: ElementRef });
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    effect(() => {
      if (this.disabled() && this.open()) this.open.set(false);
    });

    afterRenderEffect((cleanup) => {
      const panel = this.panel().nativeElement;
      if (!this.open()) {
        panel.hidePopover?.();
        return;
      }
      cleanup(anchorPanel(this.host, this.trigger().nativeElement, panel, () => this.open.set(false)));
      panel.querySelector<HTMLElement>(
        'input:enabled:not([type=hidden]), textarea:enabled, select:enabled, button:enabled, a[href], [tabindex="0"]',
      )?.focus({ preventScroll: true });
    });
  }

  close() {
    this.open.set(false);
    this.trigger().nativeElement.focus();
  }

  protected escape(event: Event) {
    if (!this.open() || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    this.close();
  }
}
