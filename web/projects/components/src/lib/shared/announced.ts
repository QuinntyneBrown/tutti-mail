import { afterNextRender, computed, DestroyRef, inject, signal, type Signal } from '@angular/core';

// A screen reader reports what changes in a status region it already knows, and often stays silent about one that
// arrives with its words in it.
const ANNOUNCE_AFTER_MS = 100;

/**
 * The words for a status region: empty as it appears, then `words`, so that they are announced once.
 * Call it where `inject` works.
 */
export function announced(words: Signal<string>): Signal<string> {
  const ready = signal(false);
  const destroyed = inject(DestroyRef);
  afterNextRender(() => {
    const timer = setTimeout(() => ready.set(true), ANNOUNCE_AFTER_MS);
    destroyed.onDestroy(() => clearTimeout(timer));
  });
  return computed(() => (ready() ? words() : ''));
}
