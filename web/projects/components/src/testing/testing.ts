// Helpers for the library's tests. Angular runs without zone.js, so each step waits for the view to settle.
import { inputBinding, outputBinding, signal, type Binding, type Type, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';

export interface Rendered<T> {
  readonly fixture: ComponentFixture<T>;
  readonly host: HTMLElement;
  /** Changes inputs given to render() and waits for the view. */
  set(inputs: Record<string, unknown>): Promise<void>;
  /** The one element that matches; fails when there is none or more than one. */
  get<E extends Element = HTMLElement>(selector: string): E;
}

export interface RenderOptions {
  readonly inputs?: Record<string, unknown>;
  /** Called with each value the named output emits. */
  readonly outputs?: Record<string, (value: unknown) => void>;
}

export async function render<T>(component: Type<T>, options: RenderOptions = {}): Promise<Rendered<T>> {
  const inputs = new Map<string, WritableSignal<unknown>>();
  const bindings: Binding[] = Object.entries(options.inputs ?? {}).map(([name, value]) => {
    const held = signal(value);
    inputs.set(name, held);
    return inputBinding(name, held);
  });
  for (const [name, listener] of Object.entries(options.outputs ?? {})) {
    bindings.push(outputBinding(name, listener));
  }
  const fixture = TestBed.createComponent(component, { bindings });
  await fixture.whenStable();
  const host = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    host,
    async set(changes) {
      for (const [name, value] of Object.entries(changes)) {
        const held = inputs.get(name);
        if (!held) throw new Error(`Give "${name}" to render() before changing it.`);
        held.set(value);
      }
      await fixture.whenStable();
    },
    get<E extends Element>(selector: string) {
      const found = host.matches(selector) ? [host] : [...host.querySelectorAll(selector)];
      if (found.length !== 1) throw new Error(`${found.length} elements match "${selector}".`);
      return found[0] as unknown as E;
    },
  };
}

/** Sends a key to an element; false when a handler prevented the default action. */
export function press(target: Element, key: string, modifiers: KeyboardEventInit = {}): boolean {
  return target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }));
}
