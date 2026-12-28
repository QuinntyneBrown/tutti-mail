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
  type OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgControl } from '@angular/forms';
import { RADIO_GROUP, RADIO_ITEM } from './radio-context';

let radios = 0;

/**
 * `<input type="radio" tmRadio value="light" />`: a native radio button drawn as a token-styled circle so that Tab
 * enters the checked option, arrow keys move and select within the group, and form reset and Angular forms stay native.
 * Inside a `fieldset[tmRadioGroup]` it shares the group's `name`, help, error and invalid state automatically; inside a
 * `tm-radio` it is named by the option label and described by its explanation. Outside both, give it a `name` and an
 * `aria-label` of its own.
 */
@Component({
  selector: 'input[type="radio"][tmRadio]',
  exportAs: 'tmRadio',
  templateUrl: './radio-control.html',
  styleUrl: './radio-control.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'radio-control',
    '[id]': 'controlId()',
    '[attr.name]': 'controlName()',
    '[attr.aria-invalid]': "markedInvalid() ? 'true' : null",
    '[attr.aria-describedby]': 'describedBy()',
    '(input)': 'changed()',
    '(change)': 'changed()',
  },
})
export class RadioControl implements OnInit {
  /** The radio input's id; one is made when the page gives none. */
  readonly id = input('');
  /** Explicit group name; defaults to `formControlName` or the enclosing `fieldset[tmRadioGroup]`'s name. */
  readonly name = input('');
  /** Read alongside `NgControl` so `formControlName` sets a matching DOM `name` for native arrow navigation. */
  readonly formControlName = input('');
  /** Marks a standalone radio invalid when it sits outside a `tm-radio` or `fieldset[tmRadioGroup]`. */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** The page's own description of the radio, read before the option's and the group's. */
  readonly description = input('', { alias: 'aria-describedby' });

  private readonly item = inject(RADIO_ITEM, { optional: true });
  private readonly group = inject(RADIO_GROUP, { optional: true });
  private readonly forms = inject(NgControl, { optional: true, self: true });
  private readonly generated = `tm-radio-control-${++radios}`;
  readonly controlId = computed(() => this.id() || this.generated);
  protected readonly controlName = computed(
    () =>
      this.name() ||
      this.formControlName() ||
      (this.forms?.name != null ? String(this.forms.name) : '') ||
      this.group?.groupName() ||
      null,
  );
  protected readonly markedInvalid = computed(
    () => this.invalid() || (this.item?.invalid() ?? false) || (this.group?.invalid() ?? false),
  );
  protected readonly describedBy = computed(
    () =>
      [this.description(), ...(this.item?.describedBy() ?? []), ...(this.group?.describedBy() ?? [])]
        .filter(Boolean)
        .join(' ') || null,
  );

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly on = signal(false);
  private readonly off = signal(false);
  readonly isChecked = this.on.asReadonly();
  readonly disabled = this.off.asReadonly();

  constructor() {
    const destroy = inject(DestroyRef);
    const unregister = this.group?.register(() => this.measure());
    destroy.onDestroy(() => unregister?.());

    afterEveryRender({ read: () => this.measure() });
    afterNextRender(() => {
      this.forms?.valueChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.changed());
      this.forms?.statusChanges?.pipe(takeUntilDestroyed(destroy)).subscribe(() => this.changed());
      // Angular forms or an enclosing fieldset can disable the control without drawing its wrapper again.
      const attributes = new MutationObserver(() => this.measure());
      attributes.observe(this.element, { attributeFilter: ['disabled', 'checked'] });
      const fieldset = this.element.closest('fieldset');
      if (fieldset) attributes.observe(fieldset, { attributeFilter: ['disabled'] });
      const form = this.element.form;
      const reset = () =>
        setTimeout(() => {
          if (this.forms) {
            this.forms.valueAccessor?.writeValue(this.forms.value);
          }
          this.changed();
        });
      form?.addEventListener('reset', reset);
      destroy.onDestroy(() => {
        attributes.disconnect();
        form?.removeEventListener('reset', reset);
      });
    });
  }

  ngOnInit(): void {
    // Standalone [formControl] radios omit `name` on Angular's RadioControlValueAccessor, which would merge distinct
    // groups on the same page in RadioControlRegistry. Give the accessor this group's name when none was supplied.
    const accessor = this.forms?.valueAccessor as { name?: string; formControlName?: string } | null;
    if (accessor && !accessor.name && !accessor.formControlName && !this.formControlName()) {
      const groupName = this.controlName();
      if (groupName) accessor.name = groupName;
    }
  }

  /** Whether the radio is checked: a template reference such as `#lightRadio="tmRadio"` is this component. */
  get checked(): boolean {
    return this.element.checked;
  }

  protected changed(): void {
    if (this.group) this.group.sync();
    else this.measure();
  }

  protected measure(): void {
    this.on.set(this.element.checked);
    this.off.set(this.element.disabled || this.element.matches(':disabled') || !!this.element.closest('fieldset[disabled]'));
  }
}
