import { Injectable, signal } from '@angular/core';

/** Whether the mail server can be reached, and since when the mail on screen is current. */
@Injectable({ providedIn: 'root' })
export class Connection {
  readonly online = signal(true);
  readonly lastSync = signal<Date | null>(null);
  private readonly back: (() => void)[] = [];
  private probe?: ReturnType<typeof setTimeout>;

  constructor() {
    addEventListener('offline', () => this.lost());
    addEventListener('online', () => void this.check());
  }

  /** Runs each time the server is reachable again. */
  onBack(run: () => void): void {
    this.back.push(run);
  }

  reached(): void {
    this.lastSync.set(new Date());
    if (this.online()) return;
    this.online.set(true);
    clearTimeout(this.probe);
    this.probe = undefined;
    for (const run of this.back) run();
  }

  lost(): void {
    this.online.set(false);
    this.probe ??= setTimeout(() => void this.check(), 3000);
  }

  async check(): Promise<void> {
    clearTimeout(this.probe);
    this.probe = undefined;
    try {
      const answer = await fetch('/api/v1/health', { cache: 'no-store' });
      if (!answer.ok) throw new Error();
      this.reached();
    } catch {
      this.lost();
    }
  }
}
