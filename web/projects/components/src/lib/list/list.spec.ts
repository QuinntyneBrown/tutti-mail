// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { List, type ListVariant } from './list';
import { ListActions, ListItem, ListMedia, ListMeta } from './list-item';

@Component({
  imports: [List, ListActions, ListItem, ListMedia, ListMeta],
  templateUrl: './list.spec.html',
  styleUrl: './list.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<ListVariant | ''>('');
  readonly shortcuts = signal(false);
  readonly selected = signal(false);
  archived = 0;
}

async function open(variant: ListVariant | '' = '') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const list = root.querySelector('ul') as HTMLElement;
  return {
    held: fixture.componentInstance,
    list,
    items: [...list.children] as HTMLElement[],
    link: (name: string) => [...list.querySelectorAll('a')].find((a) => a.textContent!.trim() === name)!,
    settle: () => fixture.whenStable(),
  };
}

function press(from: Element, key: string, more: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  from.dispatchEvent(event);
  return event;
}

const style = (element: Element) => getComputedStyle(element);
const words = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();

describe('List', () => {
  afterEach(() => document.body.replaceChildren());

  it('is simple unless told otherwise, and takes each variant (TM-042, L2-046)', async () => {
    const { list, items, held, settle } = await open();
    expect([...list.classList].sort()).toEqual(['list', 'list--simple']);
    for (const variant of ['two-lines', 'avatar', 'interactive', 'dividers', 'simple'] as const) {
      held.variant.set(variant);
      await settle();
      expect([...list.classList].sort()).toEqual(['list', `list--${variant}`]);
      for (const item of items) expect(item.classList).toContain(`list__item--${variant}`);
    }
  });

  it('stays a native list, and says so where styling would hide it (TM-041, L2-048)', async () => {
    const { list, items } = await open();
    expect(list.getAttribute('role')).toBe('list');
    expect(list.getAttribute('aria-label')).toBe('People');
    expect(items.map((item) => item.tagName)).toEqual(['LI', 'LI', 'LI', 'LI']);
    expect(list.hasAttribute('tabindex')).toBe(false);
    for (const item of items) expect(item.hasAttribute('tabindex')).toBe(false);
  });

  it('reads the portrait, primary text, metadata and actions in that order (TM-041, L2-048)', async () => {
    const { items } = await open('two-lines');
    const parts = [...items[0].children].filter((part) => !part.matches('.list__state'));
    expect(parts.map(words)).toEqual(['SO', 'Sam Thermostat schedule', 'Archive']);
    expect(parts[0].classList).toContain('list__media');
    expect(parts[1].querySelector('.list__meta')!.textContent).toBe('Thermostat schedule');
    expect(parts[2].classList).toContain('list__actions');
    expect(style(parts[1].querySelector('.list__meta')!).display).toBe('block');
    for (const part of items[0].querySelectorAll('*')) expect(['', '0']).toContain(style(part).order);
  });

  it('keeps actions beside the link, never inside it (TM-041, L2-048)', async () => {
    const { list, held, link } = await open('interactive');
    expect(link('Sam').querySelector('button, a, input')).toBeNull();
    const reachable = [...list.querySelectorAll('a[href], button, input')];
    expect(reachable.map((el) => el.getAttribute('aria-label') ?? words(el))).toEqual([
      'Sam',
      'Archive Sam',
      'Avery',
      'Note',
    ]);
    (reachable[1] as HTMLButtonElement).click();
    expect(held.archived).toBe(1);
  });

  it('says that an item is selected, in words and not by colour alone (TM-041, L2-048)', async () => {
    const { items, held, settle } = await open();
    expect(items[0].classList).not.toContain('list__item--selected');
    expect(items[0].querySelector('.list__state')).toBeNull();
    held.selected.set(true);
    await settle();
    expect(items[0].classList).toContain('list__item--selected');
    const state = items[0].firstElementChild!;
    expect(state.textContent!.trim()).toBe('Selected');
    expect(style(state).position).toBe('absolute');
  });

  it('moves focus with J and K between the items that have an action (TM-041, L2-048)', async () => {
    const { held, settle, link } = await open('interactive');
    held.shortcuts.set(true);
    await settle();
    link('Sam').focus();
    expect(press(link('Sam'), 'j').defaultPrevented).toBe(true);
    // Kitchen has no action and Riley's is disabled.
    expect(document.activeElement).toBe(link('Avery'));
    press(link('Avery'), 'j');
    expect(document.activeElement).toBe(link('Avery'));
    press(link('Avery'), 'k');
    expect(document.activeElement).toBe(link('Sam'));
    press(link('Sam'), 'k');
    expect(document.activeElement).toBe(link('Sam'));
  });

  it('moves from a secondary action of the item too (TM-041, L2-048)', async () => {
    const { list, held, settle, link } = await open('interactive');
    held.shortcuts.set(true);
    await settle();
    const archive = list.querySelector('button')!;
    archive.focus();
    press(archive, 'j');
    expect(document.activeElement).toBe(link('Avery'));
  });

  it('leaves J and K alone while shortcuts are off (TM-041, L2-048)', async () => {
    const { link } = await open('interactive');
    link('Sam').focus();
    expect(press(link('Sam'), 'j').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(link('Sam'));
  });

  it('never takes a key from typing, a chord or a handler before it (TM-041, L2-048)', async () => {
    const { list, held, settle, link } = await open('interactive');
    held.shortcuts.set(true);
    await settle();
    const note = list.querySelector('input')!;
    note.focus();
    expect(press(note, 'k').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(note);
    link('Sam').focus();
    for (const more of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      expect(press(link('Sam'), 'j', more).defaultPrevented).toBe(false);
    }
    const taken = (event: Event) => event.preventDefault();
    link('Sam').addEventListener('keydown', taken);
    press(link('Sam'), 'j');
    expect(document.activeElement).toBe(link('Sam'));
  });

  it('listens only inside itself, not to the whole page (TM-041, L2-048)', async () => {
    const { held, settle } = await open('interactive');
    held.shortcuts.set(true);
    await settle();
    expect(press(document.body, 'j').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(document.body);
  });

  it('wraps long words and stays hidden when hidden (TM-042, L2-046)', async () => {
    const { list, items } = await open();
    expect(style(items[0]).overflowWrap).toBe('anywhere');
    expect(parseFloat(style(items[0].querySelector('.list__text')!).minWidth)).toBe(0);
    items[1].hidden = true;
    expect(style(items[1]).display).toBe('none');
    list.hidden = true;
    expect(style(list).display).toBe('none');
  });
});
