import { Component, inject, signal, ViewEncapsulation } from '@angular/core';
import { messageOf } from '../core/api';
import { LabelStore } from '../core/labels';
import { Toasts } from '../core/toast';
import { LABEL_COLOURS, type Label, type LabelColour } from '../core/types';
import { Field } from '../field/field';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-labels-page',
  imports: [Field, Icon],
  templateUrl: './labels-page.html',
  styleUrl: './labels-page.scss',
  encapsulation: ViewEncapsulation.None,
})
export class LabelsPage {
  readonly labels = inject(LabelStore);
  private readonly toasts = inject(Toasts);
  readonly colours = LABEL_COLOURS;
  readonly editing = signal<string | null>(null);
  readonly removing = signal<string | null>(null);
  readonly name = signal('');
  readonly colour = signal<LabelColour>('teal');
  readonly problem = signal('');

  constructor() {
    void this.labels.load().catch((error) => this.toasts.error(messageOf(error)));
  }

  edit(label: Label): void {
    this.editing.set(label.id);
    this.name.set(label.name);
    this.colour.set(label.colour ?? 'grey');
    this.problem.set('');
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>('.label-form input')?.focus());
  }

  stop(): void {
    this.editing.set(null);
    this.name.set('');
    this.problem.set('');
  }

  async save(): Promise<void> {
    if (!this.name().trim()) return this.problem.set('Give the label a name.');
    try {
      await this.labels.save(this.editing(), this.name().trim(), this.colour());
      this.toasts.show(this.editing() ? 'Label changed.' : 'Label created.', { duration: 4000 });
      this.stop();
    } catch (error) {
      this.problem.set(messageOf(error));
    }
  }

  async remove(label: Label): Promise<void> {
    this.removing.set(null);
    try {
      await this.labels.remove(label.id);
      this.toasts.show(`Label ${label.name} deleted. Its mail is kept.`, { duration: 5000 });
    } catch (error) {
      this.toasts.error(messageOf(error));
    }
  }

  arrow(event: KeyboardEvent): void {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = this.colours[(this.colours.indexOf(this.colour()) + step + this.colours.length) % this.colours.length];
    this.colour.set(next);
    (event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[aria-label="${next}"]`)?.focus();
  }
}
