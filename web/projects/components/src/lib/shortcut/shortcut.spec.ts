// Traces to: TM-041, TM-042, L2-046, L2-048, L2-049
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press } from '../../testing/testing';
import { Shortcut, type ShortcutVariant } from './shortcut';

@Component({
  imports: [Shortcut],
  templateUrl: './shortcut.spec.html',
  styleUrl: './shortcut.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly keys = signal<readonly string[]>(['E']);
  readonly variant = signal<ShortcutVariant | undefined>(undefined);
}

async function open(keys: readonly string[] = ['E'], variant?: ShortcutVariant) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.keys.set(keys);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const page = fixture.nativeElement as HTMLElement;
  const host = page.querySelector('tm-shortcut')!;
  return {
    page,
    host,
    held: fixture.componentInstance,
    settle: () => fixture.whenStable(),
    caps: () => [...host.querySelectorAll('kbd')].map((cap) => cap.textContent!.trim()),
    // What is read: everything but what is hidden from assistive technology.
    read: () => {
      const copy = host.cloneNode(true) as Element;
      copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
      return [...copy.querySelectorAll('.shortcut__action, .shortcut__keys > *')]
        .map((part) => part.textContent!.trim())
        .join(' ');
    },
  };
}

const classes = (element: Element) => [...element.classList].sort();

describe('Shortcut', () => {
  it('names the action first, then one key cap in a native kbd (TM-042, L2-048)', async () => {
    const { host, caps, read } = await open();
    expect(classes(host)).toEqual(['shortcut', 'shortcut--single']);
    const action = host.querySelector('.shortcut__action')!;
    expect(action.textContent!.trim()).toBe('Archive');
    expect(action.nextElementSibling).toBe(host.querySelector('.shortcut__keys'));
    expect(caps()).toEqual(['E']);
    expect(host.querySelector('kbd')!.classList).toContain('shortcut__key');
    expect(read()).toBe('Archive E');
  });

  it('reads a sequence as one key then the next (TM-042, L2-048)', async () => {
    const { host, caps, read } = await open(['G', 'I']);
    expect(classes(host)).toEqual(['shortcut', 'shortcut--sequence']);
    expect(caps()).toEqual(['G', 'I']);
    expect(read()).toBe('Archive G then I');
    expect(host.querySelector('.shortcut__join')!.closest('kbd')).toBeNull();
  });

  it('reads a chord as keys held together, with its modifier first (TM-042, L2-049)', async () => {
    const { host, caps, read } = await open(['Ctrl', 'K']);
    expect(classes(host)).toEqual(['shortcut', 'shortcut--chord']);
    expect(caps()).toEqual(['Ctrl', 'K']);
    expect(read()).toBe('Archive Ctrl plus K');
  });

  it('takes the variant it is told over the one the keys suggest (TM-042)', async () => {
    const { host, held, settle, read } = await open(['G', 'I'], 'chord');
    expect(classes(host)).toEqual(['shortcut', 'shortcut--chord']);
    expect(read()).toBe('Archive G plus I');
    held.variant.set('sequence');
    held.keys.set(['Shift', 'Tab']);
    await settle();
    expect(read()).toBe('Archive Shift then Tab');
    held.variant.set(undefined);
    await settle();
    expect(classes(host)).toEqual(['shortcut', 'shortcut--chord']);
  });

  it('says the name of a key drawn as a symbol (TM-042, L2-048)', async () => {
    const names = {
      '⌘': 'Command',
      '⌃': 'Control',
      '⌥': 'Option',
      '⇧': 'Shift',
      '↵': 'Enter',
      '⌫': 'Backspace',
      '↑': 'Up arrow',
      '↓': 'Down arrow',
      '←': 'Left arrow',
      '→': 'Right arrow',
      '?': 'Question mark',
      '/': 'Slash',
      '#': 'Number sign',
      '!': 'Exclamation mark',
    };
    const { host, held, settle, read } = await open();
    for (const [symbol, name] of Object.entries(names)) {
      held.keys.set([symbol]);
      await settle();
      const cap = host.querySelector('kbd')!;
      expect(cap.querySelector('[aria-hidden="true"]')!.textContent, symbol).toBe(symbol);
      expect(read(), symbol).toBe(`Archive ${name}`);
    }
    held.keys.set(['⌘', 'K']);
    await settle();
    expect(classes(host)).toEqual(['shortcut', 'shortcut--chord']);
    expect(read()).toBe('Archive Command plus K');
  });

  it('can show keys alone, for use beside a control that already says the action (L2-048)', async () => {
    const { page, held, settle } = await open();
    held.keys.set(['Ctrl', 'K']);
    await settle();
    const bare = page.querySelector('.bare tm-shortcut')!;
    const action = bare.querySelector('.shortcut__action')!;
    // Empty, so the stylesheet can take it out of the row and leave no gap before the keys.
    expect(action.matches(':empty')).toBe(true);
    expect(bare.querySelectorAll('kbd')).toHaveLength(2);
  });

  it('adds no tab stop and takes no key from the person typing (TM-041, L2-048)', async () => {
    const { page, host } = await open(['?']);
    expect(page.querySelectorAll('tm-shortcut [tabindex], tm-shortcut a, tm-shortcut button')).toHaveLength(0);
    expect(host.hasAttribute('tabindex')).toBe(false);
    expect(host.hasAttribute('role')).toBe(false);
    const field = page.querySelector('textarea')!;
    for (const target of [document.body, field, host]) {
      for (const key of ['?', 'e', 'g', 'i', 'Escape']) expect(press(target, key), key).toBe(true);
      expect(press(target, 'k', { ctrlKey: true })).toBe(true);
    }
  });
});
