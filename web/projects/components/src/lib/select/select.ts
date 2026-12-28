import { ChangeDetectionStrategy, Component, ElementRef, inject, input, OnInit, signal } from '@angular/core';
import { FieldControl } from '../form-field/field-control';

/**
 * ```html
 * <tm-form-field label="Time zone">
 *   <select tmSelect required placeholder="Choose a zone" [formControl]="zone">
 *     <option>America/Toronto</option>
 *     <option>Europe/London</option>
 *   </select>
 * </tm-form-field>
 * ```
 *
 * A native `select` drawn as `tmControl` draws one, so that type-to-match, the arrows, the phone's own picker and
 * Angular forms (with `value` or `ngValue` options) are the browser's and Angular's. Inside a `tm-form-field` it is
 * labelled, described and marked invalid by the field. A `placeholder` is a first option with an empty value: it
 * shows, muted, while there is no choice, also for a form value of null or one that no option has, and it fails
 * `required`. Whether there is one is settled when the select is made; its words may change.
 *
 * Options that may arrive after the value, such as a loaded list, need `[value]` or `[ngValue]`: Angular writes the
 * value again only for those.
 */
@Component({
  selector: 'select[tmSelect]',
  templateUrl: './select.html',
  styleUrls: ['../form-field/field-control.scss', './select.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: FieldControl, useExisting: Select }],
  host: { class: 'select', '[class.select--placeholder]': 'blank()' },
})
export class Select extends FieldControl implements OnInit {
  readonly placeholder = input('');

  private readonly list = inject<ElementRef<HTMLSelectElement>>(ElementRef).nativeElement;
  private readonly empty = signal(false);
  /** The placeholder is showing: nothing is chosen. */
  protected readonly blank = this.empty.asReadonly();

  ngOnInit(): void {
    // The option is made with the view, ahead of the page's own, so that the browser starts on it as it would on
    // one written by hand. A select without a placeholder gives it up, and starts on its own first choice.
    if (!this.placeholder()) this.list.querySelector(':scope > .select__placeholder')!.remove();
  }

  protected override measure(): void {
    super.measure();
    if (!this.list.options[0]?.classList.contains('select__placeholder')) return;
    // A value that no option has would leave the box blank: show that nothing is chosen. The form keeps its value,
    // and chooses the option if it arrives.
    if (this.list.selectedIndex < 0) this.list.selectedIndex = 0;
    this.empty.set(this.list.selectedIndex === 0);
  }
}
