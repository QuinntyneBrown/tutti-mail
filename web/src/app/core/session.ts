import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api, ApiError } from './api';
import type { Account, Session, Settings, SetupStatus } from './types';

/** Who is signed in, and what this server is called. */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly api = inject(Api);
  private readonly router = inject(Router);

  readonly setup = signal<SetupStatus | null>(null);
  readonly account = signal<Account | null>(null);
  readonly settings = computed<Settings>(() => this.account()?.settings ?? DEFAULTS);
  readonly computer = computed(() => this.setup()?.computerName ?? 'the server');
  readonly me = computed(() => this.account()?.address ?? '');
  private starting?: Promise<void>;
  /** Tabs of one browser share the session, so signing out in one signs out all. */
  private readonly tabs = new BroadcastChannel('tutti-mail');
  private readonly ending: (() => void)[] = [];

  constructor() {
    this.api.onSignedOut = () => this.ended();
    this.tabs.onmessage = (event) => event.data === 'signed-out' && this.ended();
  }

  onEnd(run: () => void): void {
    this.ending.push(run);
  }

  /** Asks the server once what it is and whether this browser has a session. */
  start(): Promise<void> {
    this.starting ??= this.load().catch((error) => {
      this.starting = undefined;
      throw error;
    });
    return this.starting;
  }

  private async load(): Promise<void> {
    const setup = await this.api.get<SetupStatus>('/setup');
    this.setup.set(setup);
    if (!setup.initialized) return;
    if (setup.canSignInLocally && location.pathname !== '/signin') {
      try {
        this.signedIn(await this.api.post<Session>('/session/local'));
        return;
      } catch (error) {
        // Another tab may have signed in or out since the setup check.
        if (!(error instanceof ApiError && (error.status === 403 || error.status === 429))) throw error;
      }
    }
    try {
      this.signedIn(await this.api.get<Session>('/session'));
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) throw error;
    }
  }

  async create(body: { domain: string; localPart: string; displayName: string; password: string }): Promise<void> {
    this.signedIn(await this.api.post<Session>('/setup', body));
    this.setup.set(await this.api.get<SetupStatus>('/setup'));
    await this.adoptTimeZone();
  }

  async signIn(address: string, password: string): Promise<void> {
    this.signedIn(await this.api.post<Session>('/session', { address, password }));
    await this.adoptTimeZone();
  }

  async signOut(): Promise<void> {
    await this.api.delete('/session');
    this.tabs.postMessage('signed-out');
    this.ended();
  }

  async update(change: { displayName?: string; signature?: string; settings?: Partial<Settings> }): Promise<void> {
    this.account.set(await this.api.patch<Account>('/account', change));
  }

  async reload(): Promise<void> {
    this.signedIn(await this.api.get<Session>('/session'));
  }

  private signedIn(session: Session): void {
    this.api.csrf = session.csrfToken;
    this.account.set(session.account);
  }

  private ended(): void {
    if (!this.account()) return;
    this.account.set(null);
    this.api.csrf = '';
    for (const run of this.ending) run();
    void this.router.navigateByUrl('/signin');
  }

  /** `before:` and `after:` use the account's time zone; a new account starts with this device's. */
  private async adoptTimeZone(): Promise<void> {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (this.settings().timeZone === 'UTC' && zone && zone !== 'UTC') await this.update({ settings: { timeZone: zone } }).catch(() => {});
  }
}

const DEFAULTS: Settings = {
  theme: 'system',
  density: 'comfortable',
  conversationView: true,
  keyboardShortcuts: true,
  notifications: false,
  undoSendSeconds: 10,
  timeZone: 'UTC',
};
