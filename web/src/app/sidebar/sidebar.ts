import { Component, computed, inject, ViewEncapsulation } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Brand } from '../brand/brand';
import { Connection } from '../core/connection';
import { LabelStore } from '../core/labels';
import { SessionStore } from '../core/session';
import { Ui } from '../core/ui';
import { Icon } from '../icon/icon';
import type { IconName } from '../icon/icons';

@Component({
  selector: 'nav[appSidebar]',
  imports: [Brand, Icon, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'sidebar', 'aria-label': 'Mailboxes', '[class.sidebar--open]': 'ui.drawer()', '(click)': 'close($event)' },
})
export class Sidebar {
  readonly ui = inject(Ui);
  readonly labels = inject(LabelStore);
  readonly session = inject(SessionStore);
  readonly connection = inject(Connection);

  readonly folders: [string, string, IconName][] = [
    ['inbox', 'Inbox', 'inbox'],
    ['starred', 'Starred', 'star'],
    ['sent', 'Sent', 'send'],
    ['drafts', 'Drafts', 'file-text'],
    ['all', 'All mail', 'archive'],
    ['spam', 'Spam', 'shield-alert'],
    ['bin', 'Bin', 'trash-2'],
  ];
  /** Unread mail in the inbox, and how many drafts there are. */
  readonly counts = computed<Record<string, number>>(() => ({
    inbox: this.labels.byId().get('inbox')?.unreadCount ?? 0,
    drafts: this.labels.byId().get('drafts')?.totalCount ?? 0,
    spam: this.labels.byId().get('spam')?.unreadCount ?? 0,
  }));
  readonly host = location.hostname;

  close(event: Event): void {
    if ((event.target as HTMLElement).closest('a, .compose-button')) this.ui.drawer.set(false);
  }
}
