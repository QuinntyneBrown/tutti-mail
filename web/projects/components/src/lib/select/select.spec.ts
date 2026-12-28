// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField } from '../form-field/form-field';
import { press } from '../../testing/testing';
import { Select } from './select';

@Component({
  imports: [FormField, ReactiveFormsModule, Select],
  templateUrl: './select.spec.html',
  styleUrl: './select.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly error = signal('');
  readonly zones = signal(['Toronto', 'London']);
  readonly prompt = signal('Choose a zone');
  readonly zone = new FormControl<string | null>(null, Validators.required);
  readonly saved = new FormControl('London', { nonNullable: true });
  readonly delay = new FormControl(10, { nonNullable: true });
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const [zone, saved, delay, bare, chosen, large] = root.querySelectorAll('select');
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    zone,
    saved,
    delay,
    bare,
    chosen,
    large,
    label: root.querySelector('label')!,
    words: (select: HTMLSelectElement) => [...select.options].map((option) => option.text),
    shown: (select: HTMLSelectElement) => select.options[select.selectedIndex]?.text,
    described: () =>
      (zone.getAttribute('aria-describedby')?.split(' ') ?? []).map((id) =>
        document.getElementById(id)!.textContent!.trim(),
      ),
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

function choose(select: HTMLSelectElement, value: string) {
  select.value = value;
  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Select', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native select named by its field (TM-041, L2-048)', async () => {
    const { zone, label } = await open();
    expect(label.control).toBe(zone);
    expect(zone.classList).toContain('control');
    expect(zone.classList).toContain('select');
    expect(zone.multiple).toBe(false);
  });

  it('adds nothing to a native list of choices (TM-041)', async () => {
    const { bare, chosen, words, shown, settle } = await open();
    expect(words(bare)).toEqual(['Toronto', 'London']);
    expect(shown(bare)).toBe('Toronto');
    expect(bare.classList).not.toContain('select--placeholder');
    expect(shown(chosen)).toBe('London');
    expect(chosen.classList).not.toContain('select--placeholder');
    chosen.value = '';
    chosen.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    expect(chosen.classList).toContain('select--placeholder');
  });

  it('shows the placeholder first, as no choice at all (L2-047, L2-048)', async () => {
    const { zone, words, shown, label, held } = await open();
    expect(words(zone)).toEqual(['Choose a zone', 'Toronto', 'London']);
    expect(shown(zone)).toBe('Choose a zone');
    expect(zone.value).toBe('');
    expect(zone.classList).toContain('select--placeholder');
    expect(label.textContent!.trim()).toBe('Time zone (required)');
    expect(zone.validity.valueMissing).toBe(true);
    expect(held.zone.value).toBeNull();
  });

  it('gives Angular forms the choice, and nothing for the placeholder (L2-047)', async () => {
    const { zone, held, settle } = await open();
    choose(zone, 'London');
    await settle();
    expect(held.zone.value).toBe('London');
    expect(zone.classList).not.toContain('select--placeholder');
    choose(zone, '');
    await settle();
    expect(held.zone.value).toBe('');
    expect(held.zone.invalid).toBe(true);
    expect(zone.classList).toContain('select--placeholder');
  });

  it('shows the value Angular forms write, and the placeholder for none (L2-047)', async () => {
    const { zone, saved, delay, held, shown, settle } = await open();
    expect(shown(saved)).toBe('London');
    expect(shown(delay)).toBe('10 seconds');
    held.zone.setValue('London');
    await settle();
    expect(shown(zone)).toBe('London');
    expect(zone.classList).not.toContain('select--placeholder');
    held.zone.reset();
    await settle();
    expect(shown(zone)).toBe('Choose a zone');
    expect(zone.classList).toContain('select--placeholder');
    choose(delay, delay.options[2].value);
    expect(held.delay.value).toBe(30);
  });

  it('takes a value whose option arrives later (L2-047)', async () => {
    const { zone, held, shown, settle } = await open();
    held.zone.setValue('Vancouver');
    await settle();
    expect(shown(zone)).toBe('Choose a zone');
    expect(held.zone.value).toBe('Vancouver');
    held.zones.set(['Toronto', 'London', 'Vancouver']);
    await settle();
    expect(shown(zone)).toBe('Vancouver');
    expect(zone.classList).not.toContain('select--placeholder');
  });

  it('keeps the placeholder words current (L2-048)', async () => {
    const { zone, held, shown, settle } = await open();
    held.prompt.set('Choose your zone');
    await settle();
    expect(shown(zone)).toBe('Choose your zone');
  });

  it('goes back to its first choice when its form is reset (L2-047)', async () => {
    const { large, form, shown, settle } = await open();
    choose(large, 'London');
    await settle();
    expect(large.classList).not.toContain('select--placeholder');
    form.reset();
    await settle();
    expect(shown(large)).toBe('Choose a zone');
    expect(large.classList).toContain('select--placeholder');
  });

  it('leaves type-to-match, arrows, Enter and Tab to the browser (TM-041, L2-048)', async () => {
    const { zone } = await open();
    for (const key of ['t', 'ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter', ' ', 'Escape', 'Tab']) {
      expect(press(zone, key)).toBe(true);
    }
    expect(zone.hasAttribute('tabindex')).toBe(false);
  });

  it('marks invalid and disabled on the native select, and keeps the choice (L2-047, L2-048)', async () => {
    const { zone, saved, held, described, shown, settle } = await open();
    held.error.set('Choose a time zone.');
    await settle();
    expect(zone.getAttribute('aria-invalid')).toBe('true');
    expect(described()).toEqual(['Choose a time zone.']);
    held.saved.disable();
    await settle();
    expect(saved.disabled).toBe(true);
    expect(shown(saved)).toBe('London');
  });

  it('is medium unless told otherwise (TM-042)', async () => {
    const { zone, large, bare } = await open();
    expect([...zone.classList]).not.toContain('control--lg');
    expect(large.classList).toContain('control--lg');
    expect(bare.classList).toContain('control--sm');
  });
});
