import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  InjectionToken,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Button } from '../button/button';

/** How the Copy action writes to the clipboard: the browser's, unless the host has another way. */
export const CODE_BLOCK_WRITE = new InjectionToken<(text: string) => Promise<void>>('CODE_BLOCK_WRITE', {
  providedIn: 'root',
  // Rejects where there is no clipboard, as on a page that is not served securely.
  factory: () => async (text) => navigator.clipboard.writeText(text),
});

const RESET_AFTER_MS = 3000;

let blocks = 0;

/**
 * `<tm-code-block value="mail.home.arpa" copy />`: a literal on its own lines, with a Copy button when
 * asked. What it shows is what it copies: `value`, without trailing line breaks, so a pasted command does not run
 * by itself. A long line scrolls inside the block, which then takes focus so the keyboard can scroll it; `label`
 * names it. Never give it a real secret as an example.
 *
 * After a copy the button reads "Copied" for a few seconds and a status region says so. Where the browser refuses
 * the clipboard it asks the person to select the text, and `copyFailed` carries the reason.
 */
@Component({
  selector: 'tm-code-block',
  imports: [Button],
  templateUrl: './code-block.html',
  styleUrl: './code-block.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'code-block' },
})
export class CodeBlock {
  readonly value = input.required<string>();
  readonly copy = input(false, { transform: booleanAttribute });
  /** Disables the Copy button. */
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly label = input('Code');
  readonly copied = output<string>();
  readonly copyFailed = output<unknown>();

  protected readonly id = `tm-code-block-${++blocks}`;
  protected readonly shown = computed(() => this.value().replace(/[\r\n]+$/, ''));
  // A new value has not been copied.
  protected readonly state = linkedSignal<string, 'idle' | 'copied' | 'failed'>({
    source: this.shown,
    computation: () => 'idle',
  });
  protected readonly scrolls = signal(false);

  private readonly write = inject(CODE_BLOCK_WRITE);
  private readonly region = viewChild.required<ElementRef<HTMLElement>>('region');
  private reset?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  constructor() {
    const destroy = inject(DestroyRef);
    destroy.onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.reset);
    });
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') return;
      const region = this.region().nativeElement;
      const observer = new ResizeObserver(() => this.scrolls.set(region.scrollWidth > region.clientWidth));
      // The block for a narrower window, the text for a new value or a late font.
      observer.observe(region);
      observer.observe(region.firstElementChild!);
      destroy.onDestroy(() => observer.disconnect());
    });
  }

  protected async copyValue(): Promise<void> {
    const text = this.shown();
    clearTimeout(this.reset);
    // Emptied first, so that a second copy is announced again.
    this.state.set('idle');
    let failure: { readonly error: unknown } | undefined;
    try {
      await this.write(text);
    } catch (error) {
      failure = { error };
    }
    if (this.destroyed || text !== this.shown()) return;
    clearTimeout(this.reset);
    this.state.set(failure ? 'failed' : 'copied');
    this.reset = setTimeout(() => this.state.set('idle'), RESET_AFTER_MS);
    if (failure) this.copyFailed.emit(failure.error);
    else this.copied.emit(text);
  }
}
