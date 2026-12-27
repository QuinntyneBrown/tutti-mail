import { inject, Injectable, signal } from '@angular/core';
import { Api, ApiError, messageOf } from './api';
import { SessionStore } from './session';
import type { Conversation } from './types';

/** Conversations already read once, and ones fetched before they are asked for. */
@Injectable({ providedIn: 'root' })
export class Threads {
  private readonly api = inject(Api);
  private readonly cache = new Map<string, Conversation>();
  private readonly fetching = new Map<string, Promise<Conversation>>();

  readonly openId = signal<string | null>(null);
  readonly current = signal<Conversation | null>(null);
  readonly failed = signal<string | null>(null);

  constructor() {
    inject(SessionStore).onEnd(() => {
      this.cache.clear();
      this.open(null);
    });
  }

  private fetch(id: string): Promise<Conversation> {
    let fetching = this.fetching.get(id);
    if (!fetching) {
      fetching = this.api
        .get<Conversation>(`/conversations/${id}`)
        .then((conversation) => {
          this.cache.delete(id);
          this.cache.set(id, conversation);
          if (this.cache.size > 50) this.cache.delete(this.cache.keys().next().value!);
          return conversation;
        })
        .finally(() => this.fetching.delete(id));
      this.fetching.set(id, fetching);
    }
    return fetching;
  }

  prefetch(id: string | null | undefined): void {
    if (id && !this.cache.has(id)) void this.fetch(id).catch(() => {});
  }

  async open(id: string | null): Promise<void> {
    this.openId.set(id);
    this.failed.set(null);
    this.current.set((id && this.cache.get(id)) || null);
    if (id) await this.reload();
  }

  async reload(): Promise<void> {
    const id = this.openId();
    if (!id) return;
    try {
      const conversation = await this.fetch(id);
      if (this.openId() === id) this.current.set(conversation);
    } catch (error) {
      if (this.openId() !== id) return;
      // Deleted elsewhere, or never this account's.
      if (error instanceof ApiError && error.status === 404) this.current.set(null);
      if (!this.current()) this.failed.set(messageOf(error));
    }
  }

  async changed(ids: Set<string>): Promise<void> {
    for (const id of ids) this.cache.delete(id);
    const open = this.openId();
    if (open && ids.has(open)) await this.reload();
  }

  forgetAll(): void {
    this.cache.clear();
  }
}
