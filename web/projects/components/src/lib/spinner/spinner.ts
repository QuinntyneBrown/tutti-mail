import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';

export type SpinnerVariant = 'standalone' | 'inline';
export type SpinnerSize = 'sm' | 'md' | 'lg';

// A screen reader reports what changes in a status region it already knows, and often stays silent about one that
// arrives with its words in it.
const ANNOUNCE_AFTER_MS = 100;

/**
 * `<tm-spinner label="Loading mail" />` or `<tm-spinner variant="inline" label="Sending…" />`.
 *
 * A brief wait of unknown length. The `label` names the pending action: inline shows it beside the ring, standalone
 * keeps it for screen readers. The host is a status region that takes the words just after it appears, so they are
 * announced once. It takes no focus and moves none: put it beside the control that started the wait, not inside it,
 * and leave that control in place. `button[tmButton]` has `loading` for this: a `loadingLabel` longer than the
 * button’s words widens it, so to keep its width leave that off and let an inline spinner say what is happening.
 */
@Component({
  selector: 'tm-spinner',
  templateUrl: './spinner.html',
  styleUrl: './spinner.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'status',
    '[class]': "'spinner spinner--' + variant() + ' spinner--' + size()",
  },
})
export class Spinner {
  readonly label = input.required<string>();
  readonly variant = input<SpinnerVariant>('standalone');
  readonly size = input<SpinnerSize>('md');

  private readonly ready = signal(false);
  protected readonly announced = computed(() => (this.ready() ? this.label() : ''));

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const timer = setTimeout(() => this.ready.set(true), ANNOUNCE_AFTER_MS);
      destroyed.onDestroy(() => clearTimeout(timer));
    });
  }
}
