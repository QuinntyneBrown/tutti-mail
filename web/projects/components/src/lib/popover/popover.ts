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
      panel.showPopover?.();
      const trigger = this.trigger().nativeElement;
      this.place(trigger, panel);
      // Resizing the trigger also changes the observed panel. Write outside observer delivery.
      let frame: number | undefined;
      const place = () => {
        if (frame !== undefined) return;
        frame = requestAnimationFrame(() => {
          frame = undefined;
          this.place(trigger, panel);
        });
      };
      panel.querySelector<HTMLElement>(
        'input:enabled:not([type=hidden]), textarea:enabled, select:enabled, button:enabled, a[href], [tabindex="0"]',
      )?.focus({ preventScroll: true });

      const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
      observer?.observe(trigger);
      observer?.observe(panel);
      const listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      const dismiss = (event: Event) => {
        if (!event.composedPath().includes(this.host)) this.open.set(false);
      };
      document.addEventListener('focusin', dismiss, options);
      document.addEventListener('click', dismiss, options);
      document.addEventListener('scroll', place, options);
      window.addEventListener('resize', place, options);
      cleanup(() => {
        if (frame !== undefined) cancelAnimationFrame(frame);
        observer?.disconnect();
        listeners.abort();
      });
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

  private place(trigger: HTMLElement, panel: HTMLElement) {
    const rect = trigger.getBoundingClientRect();
    const viewport = document.documentElement;
    const gap = parseFloat(getComputedStyle(this.host).rowGap);
    const below = viewport.clientHeight - rect.bottom - gap;
    const above = rect.top - gap;
    // Measure the full content even if the previous placement required scrolling.
    panel.style.width = rect.width + 'px';
    const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
    const flip = height > below && above > below;
    const available = Math.max(0, flip ? above : below);
    panel.style.maxHeight = available + 'px';
    const top = flip ? above - Math.min(height, available) : rect.bottom + gap;
    panel.style.top = Math.max(0, Math.min(top, viewport.clientHeight - panel.offsetHeight)) + 'px';
    panel.style.left = Math.max(0, Math.min(rect.left, viewport.clientWidth - panel.offsetWidth)) + 'px';
  }
}
