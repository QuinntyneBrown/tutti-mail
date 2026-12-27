import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SessionStore } from '../core/session';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';

/** The settings pages: a side list, pills, or a scrolling row, by width. */
@Component({
  selector: 'app-settings',
  imports: [Icon, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Settings {
  private readonly session = inject(SessionStore);
  readonly sections = computed<[string, string, IconName][]>(() => [
    ['/settings/profile', 'Profile', 'user'],
    ['/settings/appearance', 'Appearance', 'sun'],
    ['/settings/mail', 'Mail and keys', 'keyboard'],
    ['/settings/notifications', 'Notifications', 'bell'],
    ['/labels', 'Labels', 'tag'],
    ...(this.session.account()?.role === 'owner' ? [['/people', 'People', 'users'] as [string, string, IconName]] : []),
    ['/apps', 'Connected apps', 'plug'],
    ['/connect', 'Connection help', 'circle-alert'],
  ]);
}
