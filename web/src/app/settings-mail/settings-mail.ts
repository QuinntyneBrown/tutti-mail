import { Component, inject, ViewEncapsulation } from '@angular/core';
import { messageOf } from '../core/api';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import type { Settings } from '../core/types';
import { Ui } from '../core/ui';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-settings-mail',
  imports: [Icon],
  templateUrl: './settings-mail.html',
  styleUrl: './settings-mail.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SettingsMail {
  readonly session = inject(SessionStore);
  readonly ui = inject(Ui);
  private readonly toasts = inject(Toasts);
  readonly delays = [0, 5, 10, 20, 30];
  readonly zones = [...new Set([this.session.settings().timeZone, 'Etc/UTC', ...Intl.supportedValuesOf('timeZone')])];

  set(settings: Partial<Settings>): void {
    void this.session.update({ settings }).then(
      () => this.toasts.show('Saved.', { duration: 2000 }),
      (error) => this.toasts.error(`Not saved. ${messageOf(error)}`),
    );
  }
}
