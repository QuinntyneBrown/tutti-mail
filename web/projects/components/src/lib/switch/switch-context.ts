import { InjectionToken, type Signal } from '@angular/core';

export type SwitchLabelPosition = 'left' | 'right';

export interface SwitchContext {
  readonly labelId: string;
  readonly describedBy: Signal<readonly string[]>;
}

export const SWITCH_ITEM = new InjectionToken<SwitchContext>('SWITCH_ITEM');
