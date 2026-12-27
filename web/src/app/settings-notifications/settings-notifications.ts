import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { messageOf } from '../core/api';
import { Notifications } from '../core/notifications';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-settings-notifications',
  imports: [Icon],
  templateUrl: './settings-notifications.html',
  styleUrl: './settings-notifications.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SettingsNotifications {
  private readonly session = inject(SessionStore);
  readonly notifications = inject(Notifications);
  private readonly toasts = inject(Toasts);
  readonly on = computed(() => this.session.settings().notifications && this.notifications.permission() === 'granted');

  /** The browser is asked only here, when the person turns it on (TM-043). */
  async toggle(): Promise<void> {
    const wanted = !this.on();
    if (wanted && !(await this.notifications.ask())) return;
    await this.session.update({ settings: { notifications: wanted } }).catch((error) => this.toasts.error(`Not saved. ${messageOf(error)}`));
  }
}
