import {
  afterEveryRender,
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  forwardRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { SWITCH_ITEM } from './switch-context';

let switches = 0;

/**
 * `<button tmSwitch [formControl]="alerts"></button>`: a native `<button type="button" role="switch">` drawn from the
 * design tokens, so that Space and Enter toggle it natively, Tab moves on, and its accessible name stays constant
 * across on and off states. Inside a `tm-switch` it is named by the visible setting label and described by any
 * supporting text; outside one, give it an `aria-label` or `aria-labelledby` of its own.
 *
 * Works with Angular forms (`[formControl]`, `formControlName`, `[(ngModel)]`), two-way `[(checked)]` bindings, or
 * standalone. Calling `$event.preventDefault()` in a `(click)` listener leaves the switch unchanged until the host
 * updates `[checked]`, such as while asking for notification permission.
 */
@Component({
  selector: 'button[tmSwitch]',
  exportAs: 'tmSwitch',
  templateUrl: './switch-control.html',
  styleUrl: './switch-control.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SwitchControl), multi: true }],
  host: {
    class: 'switch-control',
    role: 'switch',
    '[id]': 'controlId()',
    '[class.switch-control--on]': 'isOn()',
    '[attr.aria-checked]': "isOn() ? 'true' : 'false'",
    '[attr.aria-label]': 'ariaLabel()',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.disabled]': "ownDisabled() ? '' : null",
    '(blur)': 'blurred()',
  },
})
export class SwitchControl implements ControlValueAccessor {
  /** The switch's id; one is generated when the page gives none. */
  readonly id = input('');
  /** Whether the switch is on when not controlled by Angular forms. */
  readonly checked = input(false, { transform: booleanAttribute });
  readonly checkedChange = output<boolean>();
  readonly disabledInput = input(false, { alias: 'disabled', transform: booleanAttribute });
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  readonly ariaLabelledby = input('', { alias: 'aria-labelledby' });
  /** The page's own description of the switch, read before `tm-switch`'s `description`. */
  readonly description = input('', { alias: 'aria-describedby' });

  private readonly item = inject(SWITCH_ITEM, { optional: true });
  private readonly element = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;
  private readonly generated = `tm-switch-control-${++switches}`;

  private readonly cvaBound = signal(false);
  private readonly cvaChecked = signal(false);
  private readonly cvaDisabled = signal(false);
  private readonly enclosedDisabled = signal(false);
  private readonly localChecked = linkedSignal(() => this.checked());

  private onChange: (value: boolean) => void = () => {};
  private onTouched: () => void = () => {};

  readonly controlId = computed(() => this.id() || this.generated);
  readonly isOn = computed(() => (this.cvaBound() ? this.cvaChecked() : this.localChecked()));
  protected readonly ownDisabled = computed(() => this.disabledInput() || this.cvaDisabled());
  readonly disabled = computed(() => this.ownDisabled() || this.enclosedDisabled());

  protected readonly labelledBy = computed(() => {
    if (this.ariaLabelledby()) return this.ariaLabelledby();
    if (this.ariaLabel() !== null) return null;
    return this.item?.labelId ?? null;
  });

  protected readonly describedBy = computed(
    () => [this.description(), ...(this.item?.describedBy() ?? [])].filter(Boolean).join(' ') || null,
  );

  constructor() {
    const destroy = inject(DestroyRef);
    if (!this.element.hasAttribute('type')) this.element.type = 'button';

    afterEveryRender({ read: () => this.measure() });
    afterNextRender(() => {
      // Registered after template `(click)` bindings so `$event.preventDefault()` can gate toggling.
      const clicked = (event: MouseEvent) => {
        if (event.defaultPrevented || this.disabled()) return;
        const next = !this.isOn();
        if (this.cvaBound()) {
          this.cvaChecked.set(next);
          this.onChange(next);
        } else {
          this.localChecked.set(next);
        }
        this.checkedChange.emit(next);
      };
      this.element.addEventListener('click', clicked);

      const attributes = new MutationObserver(() => this.measure());
      for (let node = this.element.parentElement; node; node = node.parentElement) {
        if (node instanceof HTMLFieldSetElement) {
          attributes.observe(node, { attributeFilter: ['disabled'] });
        }
      }
      const form = this.element.form;
      const reset = () =>
        setTimeout(() => {
          if (!this.cvaBound()) {
            this.localChecked.set(this.checked());
          }
          this.measure();
        });
      form?.addEventListener('reset', reset);
      destroy.onDestroy(() => {
        this.element.removeEventListener('click', clicked);
        attributes.disconnect();
        form?.removeEventListener('reset', reset);
      });
    });
  }

  writeValue(value: unknown): void {
    this.cvaBound.set(true);
    this.cvaChecked.set(Boolean(value));
  }

  registerOnChange(fn: (value: boolean) => void): void {
    this.cvaBound.set(true);
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.cvaDisabled.set(isDisabled);
    this.measure();
  }

  focus(): void {
    this.element.focus();
  }

  protected blurred(): void {
    this.onTouched();
  }

  protected measure(): void {
    this.enclosedDisabled.set(!!this.element.closest('fieldset[disabled]'));
  }
}
