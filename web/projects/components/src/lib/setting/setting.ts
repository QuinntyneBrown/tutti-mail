import {
  afterEveryRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  Directive,
  ElementRef,
  inject,
  input,
} from '@angular/core';
import { FieldControl } from '../form-field/field-control';
import { FORM_FIELD, type FormFieldContext } from '../form-field/form-field-context';
import { InlineMessage, type InlineMessageVariant } from '../inline-message/inline-message';
import { SWITCH_ITEM, type SwitchContext } from '../switch/switch-context';
import { SwitchControl } from '../switch/switch-control';

let settings = 0;

/** The leading icon tile before a setting's text: `<span tmSettingIcon><svg tmIcon="laptop"></svg></span>`. */
@Directive({ selector: '[tmSettingIcon]', host: { class: 'setting__icon' } })
export class SettingIcon {}

/**
 * ```html
 * <tm-setting name="Desktop alerts" description="On this device" [changed]="saved()">
 *   <button tmSwitch [formControl]="alerts"></button>
 * </tm-setting>
 * ```
 *
 * One preference row: an optional leading `[tmSettingIcon]`, the visible `name` and supporting `description` (or
 * `changedLabel` / `error` announced politely in place through `small[tmInlineMessage]`), and the projected control
 * (`button[tmSwitch]`, `select[tmSelect]`, `tm-form-field` or `button[tmButton]`).
 *
 * A direct `button[tmSwitch]` or `FieldControl` (`select[tmSelect]`) is labelled by `name` and described by the
 * explanation or status without moving focus on save. A nested `tm-form-field` keeps its own label, and a direct
 * action button or link keeps its own accessible name while receiving the setting's name and explanation through
 * `aria-describedby`.
 */
@Component({
  selector: 'tm-setting, [tmSetting]',
  imports: [InlineMessage],
  templateUrl: './setting.html',
  styleUrl: './setting.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    { provide: SWITCH_ITEM, useExisting: Setting },
    { provide: FORM_FIELD, useExisting: Setting },
  ],
  host: {
    class: 'setting',
    '[class.setting--changed]': 'changed()',
    '[class.setting--invalid]': 'invalid()',
    '[class.setting--disabled]': 'controlDisabled()',
  },
})
export class Setting implements SwitchContext, FormFieldContext {
  readonly name = input.required<string>();
  readonly description = input('');
  /** Whether the setting has just been saved; replaces `description` with `changedLabel` in the status region. */
  readonly changed = input(false, { transform: booleanAttribute });
  readonly changedLabel = input('Saved');
  /** An error on a direct `FieldControl` such as `select[tmSelect]`, announced in place of `description`. */
  readonly error = input('');

  protected readonly switchControl = contentChild(SwitchControl, { descendants: false });
  protected readonly fieldControl = contentChild(FieldControl, { descendants: false });

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly base = `tm-setting-${++settings}`;
  readonly labelId = `${this.base}-label`;
  protected readonly messageId = `${this.base}-message`;

  readonly invalid = computed(() => !!this.error());
  protected readonly message = computed(
    () => this.error() || (this.changed() ? this.changedLabel() : this.description()),
  );
  protected readonly messageVariant = computed<InlineMessageVariant>(() =>
    this.error() ? 'error' : this.changed() ? 'success' : 'hint',
  );
  readonly describedBy = computed(() => (this.message() ? [this.messageId] : []));

  protected readonly targetControlId = computed(
    () => this.switchControl()?.controlId() ?? this.fieldControl()?.controlId() ?? null,
  );
  protected readonly requiredSuffix = computed(() => (this.fieldControl()?.required() ? ' (required)' : ''));
  protected readonly controlDisabled = computed(
    () => (this.switchControl()?.disabled() ?? false) || (this.fieldControl()?.disabled() ?? false),
  );

  constructor() {
    afterEveryRender({ write: () => this.syncActions() });
  }

  private syncActions(): void {
    const actions = this.element.querySelectorAll<HTMLElement>(':scope > button:not([tmSwitch]), :scope > a');
    for (const action of actions) {
      const labelled = (action.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean);
      const current = (action.getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter((token) => token && token !== this.labelId && token !== this.messageId);
      const context = [
        ...(labelled.includes(this.labelId) ? [] : [this.labelId]),
        ...(this.message() ? [this.messageId] : []),
      ];
      const next = [...current, ...context].join(' ');
      if (next) {
        if (action.getAttribute('aria-describedby') !== next) {
          action.setAttribute('aria-describedby', next);
        }
      } else if (action.hasAttribute('aria-describedby')) {
        action.removeAttribute('aria-describedby');
      }
    }
  }
}
