import { InjectionToken, type Signal } from '@angular/core';

/** What a checkbox item or group tells the native checkbox inside it. */
export interface CheckboxContext {
  /** The ids of the words under the permission or group, in the order they are read. */
  readonly describedBy: Signal<readonly string[]>;
  readonly invalid: Signal<boolean>;
}

export const CHECKBOX_ITEM = new InjectionToken<CheckboxContext>('tm-checkbox');
export const CHECKBOX_GROUP = new InjectionToken<CheckboxContext>('tm-checkbox-group');
