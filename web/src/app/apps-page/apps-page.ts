import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { Api, messageOf } from '../core/api';
import { dayMonth, shortTime } from '../core/format';
import { Toasts } from '../core/toast';
import type { AppToken, Scope } from '../core/types';
import { Dialog } from '../dialog/dialog';
import { EmptyState } from '../empty-state/empty-state';
import { Field } from '../field/field';
import { Icon } from '../icon/icon';

const SCOPES: { scope: Scope; name: string; help: string }[] = [
  { scope: 'mail.read', name: 'Read', help: 'List, search and read this account’s mail' },
  { scope: 'mail.send', name: 'Send', help: 'Send mail as this account' },
  { scope: 'mail.modify', name: 'Organise', help: 'Label, archive, mark read, manage drafts' },
];

/** App tokens: each program gets its own key, shown once (TM-014). */
@Component({
  selector: 'app-apps-page',
  imports: [Dialog, EmptyState, Field, Icon],
  templateUrl: './apps-page.html',
  styleUrl: './apps-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class AppsPage {
  private readonly api = inject(Api);
  private readonly toasts = inject(Toasts);
  readonly scopes = SCOPES;
  readonly tokens = signal<AppToken[] | null>(null);
  readonly making = signal(false);
  readonly secret = signal('');
  readonly revoking = signal<AppToken | null>(null);
  readonly name = signal('');
  readonly chosen = signal<ReadonlySet<Scope>>(new Set(['mail.read', 'mail.send']));
  readonly problem = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.tokens.set((await this.api.get<{ items: AppToken[] }>('/tokens')).items);
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
  }

  start(): void {
    this.name.set('');
    this.chosen.set(new Set(['mail.read', 'mail.send']));
    this.problem.set('');
    this.making.set(true);
  }

  choose(scope: Scope, on: boolean): void {
    this.chosen.update((set) => {
      const next = new Set(set);
      if (on) next.add(scope);
      else next.delete(scope);
      return next;
    });
  }

  async create(): Promise<void> {
    if (!this.name().trim()) return this.problem.set('Give the program a name.');
    if (!this.chosen().size) return this.problem.set('Choose at least one kind of access.');
    try {
      const scopes = SCOPES.map((s) => s.scope).filter((s) => this.chosen().has(s));
      const made = await this.api.post<{ token: string }>('/tokens', { name: this.name().trim(), scopes });
      this.making.set(false);
      this.secret.set(made.token);
      await this.load();
    } catch (error) {
      this.problem.set(messageOf(error));
    }
  }

  async revoke(): Promise<void> {
    const token = this.revoking();
    if (!token) return;
    this.revoking.set(null);
    try {
      await this.api.delete(`/tokens/${token.id}`);
      this.toasts.show(`${token.name} is revoked.`, { duration: 4000 });
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
    await this.load();
  }

  copy(): void {
    void navigator.clipboard.writeText(this.secret()).then(() => this.toasts.show('Token copied.', { duration: 3000 }));
  }

  used(token: AppToken): string {
    if (!token.lastUsedAt) return `Never used. Made ${dayMonth(token.createdAt)}`;
    return `Last used ${shortTime(token.lastUsedAt)}`;
  }

  names(scopes: Scope[]): string[] {
    return SCOPES.filter((s) => scopes.includes(s.scope)).map((s) => s.name);
  }
}
