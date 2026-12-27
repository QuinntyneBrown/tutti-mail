import { Component, computed, inject, signal, ViewEncapsulation } from '@angular/core';
import { Avatar } from '../avatar/avatar';
import { Api, ApiError, messageOf } from '../core/api';
import { dayMonth, shortTime } from '../core/format';
import { SessionStore } from '../core/session';
import { Toasts } from '../core/toast';
import type { SessionInfo } from '../core/types';
import { Dialog } from '../dialog/dialog';
import { Field } from '../field/field';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-settings-profile',
  imports: [Avatar, Dialog, Field, Icon],
  templateUrl: './settings-profile.html',
  styleUrl: './settings-profile.scss',
  encapsulation: ViewEncapsulation.None,
})
export class SettingsProfile {
  private readonly api = inject(Api);
  readonly session = inject(SessionStore);
  private readonly toasts = inject(Toasts);
  readonly face = computed(() => ({ address: this.session.me(), name: this.session.account()?.displayName }));
  readonly name = signal(this.session.account()?.displayName ?? '');
  readonly signature = signal(this.session.account()?.signature ?? '');
  readonly devices = signal<SessionInfo[]>([]);
  readonly changing = signal(false);
  readonly current = signal('');
  readonly next = signal('');
  readonly problem = signal('');

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.devices.set((await this.api.get<{ items: SessionInfo[] }>('/sessions')).items);
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
  }

  async save(): Promise<void> {
    if (!this.name().trim()) return this.toasts.error('Give a display name.');
    try {
      await this.session.update({ displayName: this.name().trim(), signature: this.signature() });
      this.toasts.show('Changes saved.', { duration: 4000 });
    } catch (error) {
      this.toasts.error(`Not saved. ${messageOf(error)}`);
    }
  }

  async signOutDevice(id: string): Promise<void> {
    try {
      await this.api.delete(`/sessions/${id}`);
      this.toasts.show('That device is signed out.', { duration: 4000 });
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
    await this.load();
  }

  async changePassword(): Promise<void> {
    if (this.next().length < 10) return this.problem.set('Use at least 10 characters for the new password.');
    try {
      await this.api.put('/account/password', { currentPassword: this.current(), newPassword: this.next() });
      this.closePassword();
      this.toasts.show('Password changed. Other devices are signed out.');
      await this.load();
    } catch (error) {
      this.problem.set(error instanceof ApiError && error.status === 422 && error.code !== 'weak_password' ? 'The current password is not right.' : messageOf(error));
    }
  }

  closePassword(): void {
    this.changing.set(false);
    this.current.set('');
    this.next.set('');
    this.problem.set('');
  }

  device(agent: string | null | undefined): string {
    if (!agent) return 'A program';
    const system = /iPhone|iPad/.test(agent) ? 'iPhone or iPad' : /Android/.test(agent) ? 'Android' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'Mac' : /Linux/.test(agent) ? 'Linux' : 'device';
    const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : 'Browser';
    return `${browser} on ${system}`;
  }

  seen(device: SessionInfo): string {
    return `Signed in ${dayMonth(device.createdAt)}, ${device.current ? 'active now' : 'active ' + shortTime(device.lastSeenAt)}`;
  }

  phone(agent: string | null | undefined): boolean {
    return /iPhone|Android|Mobile/.test(agent ?? '');
  }
}
