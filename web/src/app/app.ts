import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SessionStore } from './core/session';
import { Toast } from './toast/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toast],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  encapsulation: ViewEncapsulation.None,
})
export class App {
  private readonly session = inject(SessionStore);
  readonly unreachable = signal(false);

  constructor() {
    this.session.start().catch(() => this.unreachable.set(true));
  }

  retry(): void {
    location.reload();
  }
}
