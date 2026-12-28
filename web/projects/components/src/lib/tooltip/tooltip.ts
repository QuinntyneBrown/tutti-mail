import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  Directive,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Shortcut } from '../shortcut/shortcut';

let hints = 0;

/**
 * Wrap one named control marked tmTooltipTrigger. Keep its essential label visible on touch.
 * Description and optional shortcut keys are text only. The host owns the action and shortcuts.
 */
@Component({
  selector: 'tm-tooltip',
  imports: [Shortcut],
  templateUrl: './tooltip.html',
  styleUrl: './tooltip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'tooltip',
    '(mouseenter)': 'hover.set(true)',
    '(mouseleave)': 'hover.set(false)',
    '(focusin)': 'focus.set(true)',
    '(focusout)': 'focus.set(false)',
  },
})
export class Tooltip {
  readonly description = input.required<string>();
  readonly keys = input<readonly string[]>([]);
  readonly id = `tm-tooltip-${++hints}`;

  protected readonly hover = signal(false);
  protected readonly focus = signal(false);
  protected readonly visible = computed(() => this.focus() || this.hover());
  private readonly anchor = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    afterRenderEffect((cleanup) => {
      const panel = this.panel().nativeElement;
      if (!this.visible()) {
        panel.hidePopover?.();
        return;
      }

      // The top layer escapes clipping in scrolling toolbars without moving the description in the DOM.
      panel.showPopover?.();
      const place = () => this.place(panel);
      place();
      const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
      observer?.observe(this.anchor);
      observer?.observe(panel);
      const listeners = new AbortController();
      const options = { capture: true, signal: listeners.signal };
      window.addEventListener('resize', place, options);
      document.addEventListener('scroll', place, options);
      // Hover alone can reveal the hint. Dismiss it before Escape reaches the surrounding dialog.
      document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        this.focus.set(false);
        this.hover.set(false);
      }, options);
      cleanup(() => {
        observer?.disconnect();
        listeners.abort();
      });
    });
  }

  private place(panel: HTMLElement) {
    const anchor = this.anchor.getBoundingClientRect();
    const { width, height } = panel.getBoundingClientRect();
    const viewport = document.documentElement;
    const right = viewport.clientWidth - width;
    const bottom = viewport.clientHeight - height;
    let x = anchor.right;
    let y = anchor.top + (anchor.height - height) / 2;
    // Prefer the guide's side-by-side layout. Use the other side or another row at an edge.
    if (x > right) {
      x = anchor.left - width;
      if (x < 0) {
        x = anchor.left;
        y = anchor.bottom <= bottom ? anchor.bottom : anchor.top - height;
      }
    }
    panel.style.left = Math.max(0, Math.min(right, x)) + 'px';
    panel.style.top = Math.max(0, Math.min(bottom, y)) + 'px';
  }
}

@Directive({
  selector: '[tmTooltipTrigger]',
  host: { '[attr.aria-describedby]': 'describedBy()' },
})
export class TooltipTrigger {
  private readonly tooltip = inject(Tooltip);
  readonly description = input('', { alias: 'aria-describedby' });
  protected readonly describedBy = computed(() => [this.description(), this.tooltip.id].filter(Boolean).join(' '));
}
