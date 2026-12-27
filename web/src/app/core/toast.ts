import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  text: string;
  action?: { label: string; run: () => void };
  /** How long it stays, in milliseconds; 0 keeps it until something replaces it. */
  duration: number;
  error?: boolean;
  /** Changes when the toast is a new one, so that the countdown bar starts over. */
  id: number;
}

/** One toast at a time, and the last thing that can be undone. */
@Injectable({ providedIn: 'root' })
export class Toasts {
  readonly current = signal<ToastMessage | null>(null);
  private undoLast?: () => void;
  private timer?: ReturnType<typeof setTimeout>;
  private count = 0;

  show(text: string, options: { action?: ToastMessage['action']; duration?: number; error?: boolean } = {}): number {
    clearTimeout(this.timer);
    const toast = { text, duration: 10_000, ...options, id: ++this.count };
    this.current.set(toast);
    if (toast.action?.label === 'Undo') this.undoLast = toast.action.run;
    if (toast.duration) this.timer = setTimeout(() => this.dismiss(toast.id), toast.duration);
    return toast.id;
  }

  undoable(text: string, undo: () => void, duration = 10_000): number {
    return this.show(text, { action: { label: 'Undo', run: undo }, duration });
  }

  error(text: string): void {
    this.show(text, { error: true });
  }

  /** Changes the words of a toast that is still showing, for a countdown. */
  update(id: number, text: string): void {
    this.current.update((toast) => (toast?.id === id ? { ...toast, text } : toast));
  }

  act(): void {
    const toast = this.current();
    this.dismiss();
    toast?.action?.run();
  }

  /** Z undoes the last undoable thing, also once its toast has gone. */
  undo(): void {
    const run = this.undoLast;
    if (!run) return;
    this.undoLast = undefined;
    this.dismiss();
    run();
  }

  forget(): void {
    this.undoLast = undefined;
  }

  dismiss(id?: number): void {
    if (id !== undefined && this.current()?.id !== id) return;
    clearTimeout(this.timer);
    this.current.set(null);
  }
}
