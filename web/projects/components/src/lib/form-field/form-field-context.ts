import { InjectionToken, type Signal } from '@angular/core';

/** What a field tells the control inside it. */
export interface FormFieldContext {
  /** The ids of the words under the control, in the order they are read. */
  readonly describedBy: Signal<readonly string[]>;
  readonly invalid: Signal<boolean>;
}

export const FORM_FIELD = new InjectionToken<FormFieldContext>('tm-form-field');
