// Traces to: TM-040, TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press } from '../../testing/testing';
import type { AvatarTone } from '../avatar/avatar';
import { Chip } from './chip';
import { ChipLabel } from './chip-label';
import { ChipRemove } from './chip-remove';

@Component({
  imports: [Chip, ChipLabel, ChipRemove],
  templateUrl: './chip.spec.html',
  styleUrl: './chip.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly unread = signal(false);
  readonly disabled = signal(false);
  readonly selected = signal(false);
  readonly tone = signal<AvatarTone>('green');
  readonly people = signal(['Sam', 'Avery']);
  sent = 0;

  remove(person: string): void {
    this.people.update((people) => people.filter((other) => other !== person));
  }
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = <E extends HTMLElement = HTMLButtonElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const removers = () => [...root.querySelectorAll<HTMLButtonElement>('.chip--removable')];
  return { held: fixture.componentInstance, get, removers, settle: () => fixture.whenStable() };
}

describe('Chip', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native toggle that says whether it is selected (TM-041, TM-042, L2-048)', async () => {
    const { get, held, settle } = await open();
    const chip = get('unread');
    expect(chip.type).toBe('button');
    expect(chip.textContent?.trim()).toBe('Unread');
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    expect([...chip.classList].sort()).toEqual(['chip', 'chip--filter', 'chip--md']);
    // Space and Enter are the browser's own on a button: nothing takes them from it.
    expect(press(chip, ' ')).toBe(true);
    expect(press(chip, 'Enter')).toBe(true);
    chip.click();
    await settle();
    expect(held.unread()).toBe(true);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(chip.classList).toContain('chip--on');
    chip.click();
    await settle();
    expect(held.unread()).toBe(false);
    expect(chip.classList).not.toContain('chip--on');
  });

  it('follows the host, and toggles without one (TM-042)', async () => {
    const { get, held, settle } = await open();
    held.unread.set(true);
    await settle();
    expect(get('unread').getAttribute('aria-pressed')).toBe('true');
    get('starred').click();
    await settle();
    expect(get('starred').getAttribute('aria-pressed')).toBe('true');
  });

  it('does not submit the form it is in (L2-046)', async () => {
    const { get, held, removers } = await open();
    get('starred').click();
    removers()[0].click();
    expect(held.sent).toBe(0);
  });

  it('does nothing while disabled, and takes each size (TM-041)', async () => {
    const { get, held, removers, settle } = await open();
    held.disabled.set(true);
    await settle();
    expect(get('attached').classList).toContain('chip--sm');
    for (const chip of [get('attached'), removers()[0]]) {
      expect(chip.disabled).toBe(true);
      chip.click();
    }
    await settle();
    expect(get('attached').getAttribute('aria-pressed')).toBe('false');
    expect(held.people()).toEqual(['Sam', 'Avery']);
  });

  it('names each removal after what it removes (TM-042, L2-048)', async () => {
    const { removers } = await open();
    expect(removers().map((chip) => chip.getAttribute('aria-label'))).toEqual(['Remove Sam', 'Remove Avery']);
    const [sam] = removers();
    expect(sam.type).toBe('button');
    expect(sam.querySelector('.chip__label')?.textContent).toBe('Sam');
    expect(sam.querySelector('.chip__remove')?.getAttribute('aria-hidden')).toBe('true');
    expect(sam.hasAttribute('aria-pressed')).toBe(false);
  });

  it('removes only its own recipient and returns focus to the field (TM-041, L2-048)', async () => {
    const { get, held, removers, settle } = await open();
    const sam = removers()[0];
    sam.focus();
    expect(press(sam, 'Enter')).toBe(true);
    // Enter on a native button arrives as a click.
    sam.click();
    await settle();
    expect(held.people()).toEqual(['Avery']);
    expect(removers()).toHaveLength(1);
    expect(document.activeElement).toBe(get<HTMLInputElement>('to'));
  });

  it('shows a selected removable chip, and says so (TM-042)', async () => {
    const { held, removers, settle } = await open();
    const sam = removers()[0];
    expect(sam.hasAttribute('aria-description')).toBe(false);
    held.selected.set(true);
    await settle();
    expect(sam.classList).toContain('chip--on');
    expect(sam.getAttribute('aria-description')).toBe('Selected');
  });

  it('draws a static label as words, with no role or tab stop (TM-040, TM-042)', async () => {
    const { get, held, settle } = await open();
    const chip = get<HTMLElement>('garden');
    expect(chip.textContent).toBe('Garden');
    expect([...chip.classList].sort()).toEqual(['chip', 'chip--green', 'chip--static']);
    expect(chip.hasAttribute('role')).toBe(false);
    expect(chip.hasAttribute('tabindex')).toBe(false);
    expect(chip.querySelector('button, a')).toBeNull();
    expect(get<HTMLElement>('plain').classList).toContain('chip--grey');
    held.tone.set('red');
    await settle();
    expect(chip.classList).toContain('chip--red');
    expect(chip.classList).not.toContain('chip--green');
  });
});
