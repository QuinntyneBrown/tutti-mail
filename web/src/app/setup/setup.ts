import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { ApiError, messageOf } from '../core/api';
import { SessionStore } from '../core/session';
import { Field } from '../field/field';
import { Gate } from '../gate/gate';
import { Icon } from '../icon/icon';

/** First run: only on the server computer itself (TM-010). */
@Component({
  selector: 'app-setup',
  imports: [Field, Gate, Icon],
  templateUrl: './setup.html',
  styleUrl: './setup.scss',
  encapsulation: ViewEncapsulation.None,
})
export class Setup {
  readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  readonly name = signal('');
  readonly localPart = signal('');
  readonly domain = signal(this.session.setup()?.domain ?? 'home.arpa');
  readonly password = signal('');
  readonly busy = signal(false);
  readonly tried = signal(false);
  readonly failed = signal('');
  readonly done = computed(() => !!this.session.setup()?.initialized);
  readonly port = location.port || '443';

  readonly errors = computed(() => ({
    name: this.tried() && !this.name().trim() ? 'Give your name.' : '',
    localPart: this.tried() && !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(this.localPart()) ? 'Letters, digits, dot, dash or underscore, starting with a letter or digit.' : '',
    password: this.tried() && this.password().length < 10 ? 'Use at least 10 characters.' : '',
  }));

  async create(): Promise<void> {
    this.tried.set(true);
    this.failed.set('');
    if (this.busy() || Object.values(this.errors()).some(Boolean)) return;
    this.busy.set(true);
    try {
      await this.session.create({ domain: this.domain().trim().toLowerCase(), localPart: this.localPart(), displayName: this.name().trim(), password: this.password() });
    } catch (error) {
      this.failed.set(error instanceof ApiError && error.code === 'already_set_up' ? 'This server is already set up. Sign in instead.' : messageOf(error));
    } finally {
      this.busy.set(false);
    }
  }

  open(): void {
    void this.router.navigateByUrl('/inbox');
  }

  copy(text: string): void {
    void navigator.clipboard.writeText(text);
  }

  print(fingerprint: string): string {
    return fingerprint.replace(/:/g, '').toUpperCase().match(/../g)!.join(':');
  }
}
