import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Api } from './api';
import { nameOf } from './format';
import { SessionStore } from './session';
import type { Message } from './types';

/** Desktop notifications, asked for only when the person turns them on (TM-043). */
@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly api = inject(Api);
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);

  readonly permission = signal<NotificationPermission | 'unsupported'>('Notification' in window ? Notification.permission : 'unsupported');

  async ask(): Promise<boolean> {
    if (!('Notification' in window)) return false;
    this.permission.set(await Notification.requestPermission());
    return this.permission() === 'granted';
  }

  async arrived(messageId: string): Promise<void> {
    if (!this.session.settings().notifications || this.permission() !== 'granted') return;
    if (document.visibilityState === 'visible' && document.hasFocus()) return;
    const message = await this.api.get<Message>(`/messages/${messageId}`).catch(() => null);
    if (!message || message.read || message.from.address === this.session.me()) return;
    // The tag makes several tabs show one notification.
    const notification = new Notification(nameOf(message.from), { body: message.subject || '(no subject)', tag: message.id, icon: '/icon-192.png' });
    notification.onclick = () => {
      focus();
      notification.close();
      void this.router.navigate(['/inbox/c', message.conversationId]);
    };
  }
}
