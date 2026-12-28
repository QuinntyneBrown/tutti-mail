import { InjectionToken, type Signal } from '@angular/core';

export type RadioGroupVariant = 'vertical' | 'horizontal' | 'cards';

export interface RadioItemContext {
  readonly describedBy: Signal<readonly string[]>;
  readonly invalid: Signal<boolean>;
}

export interface RadioGroupContext extends RadioItemContext {
  readonly groupName: Signal<string>;
  readonly variant: Signal<RadioGroupVariant>;
  register(measure: () => void): () => void;
  sync(): void;
}

export const RADIO_ITEM = new InjectionToken<RadioItemContext>('tm-radio');
export const RADIO_GROUP = new InjectionToken<RadioGroupContext>('tm-radio-group');
