import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { Avatar } from '../avatar/avatar';
import { Api, messageOf } from '../core/api';
import { shortTime } from '../core/format';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import type { Account, AuditEntry, Page } from '../core/types';
import { Dialog } from '../dialog/dialog';
import { Field } from '../field/field';
import { Icon } from '../icon/icon';
import { Menu, type MenuItem } from '../menu/menu';

type Task = { kind: 'add' } | { kind: 'rename' | 'password' | 'delete'; account: Account };

const ACTIONS: Record<string, string> = {
  setup: 'Server set up',
  signin: 'Sign-in',
  signin_failed: 'Sign-in failed',
  signout: 'Signed out',
  rate_limited: 'Too many tries',
  session_ended: 'Device signed out',
  password_changed: 'Password changed',
  password_reset: 'Password reset',
  account_created: 'Account created',
  account_updated: 'Account changed',
  account_disabled: 'Account disabled',
  account_deleted: 'Account deleted',
  token_created: 'Token created',
  token_revoked: 'Token revoked',
};

/** The owner's page: who has an account here, and what happened lately (TM-011, TM-015). */
@Component({
  selector: 'app-people-page',
  imports: [Avatar, Dialog, Field, Icon, Menu],
  templateUrl: './people-page.html',
  styleUrl: './people-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class PeoplePage {
  private readonly api = inject(Api);
  readonly session = inject(SessionStore);
  private readonly toasts = inject(Toasts);
  readonly accounts = signal<(Account & { menu: MenuItem[] })[]>([]);
  readonly log = signal<AuditEntry[]>([]);
  readonly task = signal<Task | null>(null);
  readonly name = signal('');
  readonly localPart = signal('');
  readonly password = signal('');
  readonly problem = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [accounts, audit] = await Promise.all([this.api.get<{ items: Account[] }>('/accounts'), this.api.get<Page<AuditEntry>>('/audit', { limit: 30 })]);
      this.accounts.set(accounts.items.map((account) => ({ ...account, menu: this.menuFor(account) })));
      this.log.set(audit.items);
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
  }

  private menuFor(account: Account): MenuItem[] {
    const items: MenuItem[] = [
      { label: 'Rename', icon: 'pencil', run: () => this.start({ kind: 'rename', account }) },
    ];
    if (account.role === 'owner') return items;
    return [
      ...items,
      { label: 'Reset password', icon: 'key-round', run: () => this.start({ kind: 'password', account }) },
      { label: account.disabled ? 'Enable' : 'Disable', icon: 'ban', run: () => void this.setDisabled(account, !account.disabled) },
      { label: 'Delete account', icon: 'trash-2', run: () => this.start({ kind: 'delete', account }) },
    ];
  }

  start(task: Task): void {
    this.name.set(task.kind === 'rename' ? task.account.displayName : '');
    this.localPart.set('');
    this.password.set('');
    this.problem.set('');
    this.task.set(task);
  }

  title(task: Task): string {
    if (task.kind === 'add') return 'Add a person';
    return { rename: 'Rename', password: 'Reset password for', delete: 'Delete' }[task.kind] + ` ${task.account.displayName}`;
  }

  async confirm(): Promise<void> {
    const task = this.task();
    if (!task) return;
    try {
      if (task.kind === 'add') {
        if (this.password().length < 10) return this.problem.set('Use at least 10 characters for the password.');
        await this.api.post('/accounts', { localPart: this.localPart(), displayName: this.name().trim(), password: this.password() });
      } else if (task.kind === 'rename') await this.api.patch(`/accounts/${task.account.id}`, { displayName: this.name().trim() });
      else if (task.kind === 'password') {
        if (this.password().length < 10) return this.problem.set('Use at least 10 characters for the password.');
        await this.api.patch(`/accounts/${task.account.id}`, { password: this.password() });
      } else await this.api.delete(`/accounts/${task.account.id}`);
      this.task.set(null);
      this.toasts.show({ add: 'Account created.', rename: 'Renamed.', password: 'Password reset.', delete: 'Account deleted.' }[task.kind], { duration: 4000 });
      await this.load();
    } catch (error) {
      this.problem.set(messageOf(error));
    }
  }

  private async setDisabled(account: Account, disabled: boolean): Promise<void> {
    try {
      await this.api.patch(`/accounts/${account.id}`, { disabled });
      this.toasts.show(`${account.displayName} is ${disabled ? 'disabled' : 'enabled'}.`, { duration: 4000 });
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
    await this.load();
  }

  role(account: Account): string {
    return account.disabled ? 'Disabled' : account.role === 'owner' ? 'Owner' : 'Member';
  }

  action(entry: AuditEntry): string {
    return ACTIONS[entry.action] ?? entry.action.replace(/_/g, ' ');
  }

  time(entry: AuditEntry): string {
    return shortTime(entry.at);
  }
}
