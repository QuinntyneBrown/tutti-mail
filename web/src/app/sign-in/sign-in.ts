import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError, messageOf } from '../core/api';
import { SessionStore } from '../core/session';
import { Field } from '../field/field';
import { Gate } from '../gate/gate';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-sign-in',
  imports: [Field, Gate, Icon],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SignIn {
  readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  readonly address = signal('');
  readonly password = signal('');
  readonly busy = signal(false);
  readonly problem = signal<{ kind: 'danger' | 'warning'; title?: string; text: string } | null>(null);

  async submit(): Promise<void> {
    if (this.busy()) return;
    let address = this.address().trim();
    if (!address || !this.password()) return this.problem.set({ kind: 'danger', text: 'Give your address and password.' });
    if (!address.includes('@')) address = `${address}@${this.session.setup()?.domain}`;
    this.busy.set(true);
    this.problem.set(null);
    try {
      await this.session.signIn(address, this.password());
      await this.router.navigateByUrl('/inbox');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) this.problem.set({ kind: 'danger', text: 'That address and password don’t match.' });
      else if (error instanceof ApiError && error.status === 429) this.problem.set({ kind: 'warning', title: 'Too many tries.', text: 'Wait 60 seconds, then try again.' });
      else this.problem.set({ kind: 'danger', text: messageOf(error) });
    } finally {
      this.busy.set(false);
    }
  }
}
