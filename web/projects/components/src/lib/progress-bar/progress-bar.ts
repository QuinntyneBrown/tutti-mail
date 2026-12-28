import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

export type ProgressBarVariant = 'determinate' | 'indeterminate' | 'label' | 'success' | 'danger';

/**
 * `<tm-progress-bar label="thermostat.pdf" [value]="sent" [max]="size" />` or
 * `<tm-progress-bar variant="label" label="Uploading" [value]="42" />`.
 *
 * The transfer of one attachment, as a native `<progress>` named by `label`. Leave `value` null, or `max` null or
 * zero, while the amount or the total is unknown: the bar then shows no percentage. The `label` variant writes the
 * percentage after the label. For `success` and `danger` the words must say how it ended ("Attached",
 * "Transfer failed"), since the colour only repeats it; a change to either is announced once. It takes no focus
 * and moves none: the page keeps Cancel, Retry or Remove beside it.
 */
@Component({
  selector: 'tm-progress-bar',
  templateUrl: './progress-bar.html',
  styleUrl: './progress-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'progress-bar progress-bar--' + variant()" },
})
export class ProgressBar {
  readonly label = input.required<string>();
  readonly value = input<number | null | undefined>(null);
  readonly max = input<number | null | undefined>(100);
  readonly variant = input<ProgressBarVariant>('determinate');

  /** Whole percent, rounded down so that it reads 100 only when done; null when unknown. */
  protected readonly percent = computed(() => {
    const variant = this.variant();
    if (variant === 'success') return 100;
    if (variant === 'indeterminate') return null;
    const value = this.value() ?? NaN;
    const max = this.max() ?? NaN;
    if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return null;
    return Math.floor((Math.min(Math.max(value, 0), max) * 100) / max);
  });

  /** The words to announce: set when a transfer ends while it is shown, not for one that had already ended. */
  protected readonly outcome = linkedSignal<{ variant: ProgressBarVariant; label: string }, string>({
    source: () => ({ variant: this.variant(), label: this.label() }),
    computation: ({ variant, label }, previous) => {
      if (!previous || (variant !== 'success' && variant !== 'danger')) return '';
      return variant !== previous.source.variant || previous.value ? label : '';
    },
  });
}
