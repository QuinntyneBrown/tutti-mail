import { computed, inject, Injectable, signal } from '@angular/core';
import { Api } from './api';
import { SessionStore } from './session';
import type { Label, LabelColour } from './types';

/** Folders and the person's own labels, with their counts. */
@Injectable({ providedIn: 'root' })
export class LabelStore {
  private readonly api = inject(Api);
  private latestLoad = 0;
  readonly all = signal<Label[]>([]);
  readonly own = computed(() => this.all().filter((label) => !label.system));
  readonly byId = computed(() => new Map(this.all().map((label) => [label.id, label])));

  constructor() {
    inject(SessionStore).onEnd(() => {
      this.latestLoad++;
      this.all.set([]);
    });
  }

  async load(): Promise<void> {
    const load = ++this.latestLoad;
    const { items } = await this.api.get<{ items: Label[] }>('/labels');
    if (load === this.latestLoad) this.all.set(items);
  }

  async save(id: string | null, name: string, colour: LabelColour): Promise<void> {
    if (id) await this.api.patch(`/labels/${id}`, { name, colour });
    else await this.api.post('/labels', { name, colour });
    await this.load();
  }

  async remove(id: string): Promise<void> {
    await this.api.delete(`/labels/${id}`);
    await this.load();
  }
}
