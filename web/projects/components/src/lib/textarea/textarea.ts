import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';
import { FieldControl } from '../form-field/field-control';

/**
 * ```html
 * <tm-form-field label="Message" limit="200">
 *   <textarea tmTextarea grow maxlength="200" [formControl]="body" sendKey (send)="send()"></textarea>
 * </tm-form-field>
 * ```
 *
 * A native `textarea` drawn as `tmControl` draws one, so Enter adds a line and Tab leaves. Inside a `tm-form-field`
 * it is labelled, described, counted and marked invalid by the field. It is three lines tall, never fewer than two.
 * With `grow` it follows its text as far as `--textarea-max-height`, then scrolls, so that what comes after it
 * stays in reach; without, the reader can drag it taller. A composer sets `sendKey` to hear `send` on Ctrl or
 * Command and Enter; plain Enter never sends.
 */
@Component({
  selector: 'textarea[tmTextarea]',
  templateUrl: './textarea.html',
  styleUrls: ['../form-field/field-control.scss', './textarea.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: FieldControl, useExisting: Textarea }],
  host: {
    class: 'textarea',
    '[class.textarea--grow]': 'grow()',
    '[rows]': 'rows()',
    '(keydown)': 'key($event)',
  },
})
export class Textarea extends FieldControl {
  readonly grow = input(false, { transform: booleanAttribute });
  /** The lines shown before anything makes it taller. */
  readonly rows = input(3, { transform: (value: number | string) => Math.max(2, Number(value) || 3) });
  readonly sendKey = input(false, { transform: booleanAttribute });
  /** The reader asked to send what is written. */
  readonly send = output<void>();

  private readonly box = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  /** What the height was last worked out from. */
  private fitted = '';

  constructor() {
    super();
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      // A new width wraps the text again; a textarea that was hidden has its first height to find.
      if (typeof ResizeObserver === 'undefined') return;
      // Fitted in the next frame: a height changed inside the observer's own call is reported as a loop.
      const width = new ResizeObserver(() => requestAnimationFrame(() => this.fit()));
      width.observe(this.box);
      destroy.onDestroy(() => width.disconnect());
    });
  }

  protected override measure(): void {
    super.measure();
    this.fit();
  }

  protected key(event: KeyboardEvent): void {
    if (!this.sendKey() || this.box.readOnly || event.isComposing) return;
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return;
    // Marked as handled, so that a page listening around the textarea does not send a second time.
    event.preventDefault();
    if (!event.repeat) this.send.emit();
  }

  private fit(): void {
    const { box } = this;
    const from = this.grow() ? `${box.clientWidth} ${this.rows()} ${box.value}` : '';
    if (from === this.fitted) return;
    this.fitted = from;
    if (!from) {
      box.style.height = '';
      return;
    }
    // Letting go of the height shortens the page for a moment, which would move a scrolled one: hold it open.
    const around = box.parentElement;
    const held = around?.style.minHeight ?? '';
    const scrolled = box.scrollTop;
    if (around) around.style.minHeight = `${around.offsetHeight}px`;
    box.style.height = 'auto';
    // scrollHeight leaves out the border, which a height counts.
    box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
    box.scrollTop = scrolled;
    if (around) around.style.minHeight = held;
  }
}
