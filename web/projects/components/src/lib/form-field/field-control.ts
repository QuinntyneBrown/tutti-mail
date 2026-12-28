import {
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';
import { FORM_FIELD } from './form-field-context';

export type ControlSize = 'sm' | 'md' | 'lg';

let controls = 0;

/**
 * `<input tmControl />`, `<textarea tmControl>` or `<select tmControl>`: a native control drawn as the design
 * system's, so that typing, selection, paste, password managers and Angular forms work as the browser has them.
 * Inside a `tm-form-field` or `tm-text-field` it is named and described by the field, and marked invalid while the
 * field has an error.
 */
@Component({
  selector: 'input[tmControl], textarea[tmControl], select[tmControl]',
  templateUrl: './field-control.html',
  styleUrl: './field-control.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'control',
    '[class.control--sm]': "controlSize() === 'sm'",
    '[class.control--lg]': "controlSize() === 'lg'",
    '[id]': 'controlId()',
    '[required]': 'required()',
    '[attr.aria-invalid]': "field?.invalid() ? 'true' : null",
    '[attr.aria-describedby]': 'describedBy()',
    '(input)': 'measure()',
    '(change)': 'measure()',
  },
})
export class FieldControl {
  /** The control's id; one is made when the page gives none. */
  readonly id = input('');
  readonly required = input(false, { transform: booleanAttribute });
  /** `size` is the native input's width in characters, so the drawn size has its own name. */
  readonly controlSize = input<ControlSize>('md');
  /** The page's own description of the control, read before the field's. */
  readonly description = input('', { alias: 'aria-describedby' });

  protected readonly field = inject(FORM_FIELD, { optional: true });
  private readonly generated = `tm-control-${++controls}`;
  readonly controlId = computed(() => this.id() || this.generated);
  protected readonly describedBy = computed(
    () => [this.description(), ...(this.field?.describedBy() ?? [])].filter(Boolean).join(' ') || null,
  );

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly written = signal(0);
  /** The length of the value, for the field's counter. */
  readonly length = this.written.asReadonly();
  private readonly off = signal(false);
  readonly disabled = this.off.asReadonly();
  private readonly secret = signal(false);
  /** A password input, whether or not it is shown just now. */
  readonly password = this.secret.asReadonly();
  private readonly shown = signal(false);
  readonly revealed = this.shown.asReadonly();

  constructor() {
    const forms = inject(NgControl, { optional: true, self: true });
    const destroy = inject(DestroyRef);
    // A value can be set without an input event: by a binding, seen after a render, or through Angular forms.
    afterEveryRender({ read: () => this.measure() });
    afterNextRender(() => {
      forms?.valueChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.measure());
      // Angular forms disable a control without drawing the field again.
      const attributes = new MutationObserver(() => this.measure());
      attributes.observe(this.element, { attributeFilter: ['disabled', 'type'] });
      // A password goes back to dots as its form is sent, so that a password manager still sees a password.
      const form = this.element.form;
      const hide = () => this.reveal(false);
      form?.addEventListener('submit', hide, true);
      // A reset puts the first value back after its event, with no input event of its own.
      const reset = () => setTimeout(() => this.measure());
      form?.addEventListener('reset', reset);
      destroy.onDestroy(() => {
        attributes.disconnect();
        form?.removeEventListener('submit', hide, true);
        form?.removeEventListener('reset', reset);
      });
    });
  }

  /** What is in the control: a template reference such as `#box` is this component, not the element. */
  get value(): string {
    return this.element.value;
  }

  /** Shows a password as typed, or hides it again. It does nothing to any other control. */
  reveal(shown: boolean): void {
    if (!this.secret()) return;
    this.element.type = shown ? 'text' : 'password';
    this.shown.set(shown);
  }

  protected measure(): void {
    this.written.set(this.element.value.length);
    this.off.set(this.element.disabled);
    if (this.shown() || this.element.type !== 'password') return;
    this.secret.set(true);
    // A shown password is not for a spelling service or a phone's capital letters.
    this.element.setAttribute('spellcheck', 'false');
    this.element.setAttribute('autocapitalize', 'off');
  }
}
