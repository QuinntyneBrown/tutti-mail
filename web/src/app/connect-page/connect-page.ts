import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import { Icon } from '../icon/icon';

/** How to connect Tutti, and how another computer comes to trust this server. */
@Component({
  selector: 'app-connect-page',
  imports: [Icon, RouterLink],
  templateUrl: './connect-page.html',
  styleUrl: './connect-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class ConnectPage {
  readonly session = inject(SessionStore);
  private readonly toasts = inject(Toasts);
  readonly tabs = [
    ['program', 'Program'],
    ['address', 'Address'],
    ['alerts', 'Workflow alerts'],
  ];
  readonly tab = signal('program');
  readonly url = computed(() => this.session.setup()?.url ?? location.origin);
  readonly variables = computed(() => `TMAIL_URL=${this.url()}\nTMAIL_TOKEN=<your token>`);
  readonly host = computed(() => `${this.session.computer()}.local`);
  readonly fingerprint = computed(() =>
    (this.session.setup()?.certificateSha256 ?? '')
      .replace(/:/g, '')
      .toUpperCase()
      .replace(/(..)(?=.)/g, '$1:'),
  );

  copy(text: string): void {
    void navigator.clipboard.writeText(text).then(() => this.toasts.show('Copied.', { duration: 3000 }));
  }

  arrow(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const at = this.tabs.findIndex((t) => t[0] === this.tab());
    const next = this.tabs[(at + step + this.tabs.length) % this.tabs.length][0];
    this.tab.set(next);
    document.getElementById(`tab-${next}`)?.focus();
  }
}
