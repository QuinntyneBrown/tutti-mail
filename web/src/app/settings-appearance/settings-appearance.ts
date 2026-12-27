import { Component, inject, ViewEncapsulation } from '@angular/core';
import { messageOf } from '../core/api';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import type { Settings } from '../core/types';

@Component({
  selector: 'app-settings-appearance',
  templateUrl: './settings-appearance.html',
  styleUrl: './settings-appearance.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SettingsAppearance {
  readonly session = inject(SessionStore);
  private readonly toasts = inject(Toasts);
  readonly themes: [Settings['theme'], string][] = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']];
  readonly densities: [Settings['density'], string][] = [['comfortable', 'Comfortable'], ['compact', 'Compact']];

  set(settings: Partial<Settings>): void {
    void this.session.update({ settings }).catch((error) => this.toasts.error(`Not saved. ${messageOf(error)}`));
  }

  arrow(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const choices = [...(event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const next = choices[(choices.indexOf(event.target as HTMLButtonElement) + step + choices.length) % choices.length];
    next.focus();
    next.click();
  }
}
