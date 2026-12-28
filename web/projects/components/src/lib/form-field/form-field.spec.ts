// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { FieldControl } from './field-control';
import { FormField } from './form-field';

@Component({
  imports: [FieldControl, FormField, FormsModule, ReactiveFormsModule],
  templateUrl: './form-field.spec.html',
  styleUrl: './form-field.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly help = signal('Shown on outgoing mail.');
  readonly error = signal('');
  readonly limit = signal<number | null>(null);
  readonly required = signal(false);
  readonly value = signal('Sam');
  readonly reactive = new FormControl('Sam', { nonNullable: true, validators: Validators.maxLength(40) });
  model = 'Toronto';
  seen = '';
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const fields = [...root.querySelectorAll<HTMLElement>('tm-form-field')];
  const field = (index: number) => ({
    label: fields[index].querySelector('label')!,
    control: fields[index].querySelector<HTMLInputElement>('input, textarea, select')!,
    message: fields[index].querySelector<HTMLElement>('.form-field__message')!,
    counter: () => fields[index].querySelector<HTMLElement>('.form-field__counter'),
    /** The words that describe the control, in the order they are read. */
    description() {
      const ids = this.control.getAttribute('aria-describedby')?.split(' ') ?? [];
      return ids.map((id) => document.getElementById(id)!.textContent!.trim());
    },
  });
  return {
    held: fixture.componentInstance,
    name: field(0),
    notes: field(1),
    zone: field(2),
    settle: () => fixture.whenStable(),
  };
}

function type(control: HTMLInputElement, value: string) {
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('FormField', () => {
  afterEach(() => document.body.replaceChildren());

  it('names each native control with its label, so that the label focuses it (TM-041, L2-048)', async () => {
    const { name, notes, zone } = await open();
    for (const field of [name, notes, zone]) {
      expect(field.control.id).toBeTruthy();
      expect(field.label.htmlFor).toBe(field.control.id);
      expect(field.label.control).toBe(field.control);
      expect(field.control.classList).toContain('control');
    }
    expect(name.label.textContent!.trim()).toBe('Name');
    expect(new Set([name.control.id, notes.control.id, zone.control.id]).size).toBe(3);
  });

  it('keeps an id the page gave the control, for an error summary to focus (L2-048)', async () => {
    const { notes } = await open();
    expect(notes.control.id).toBe('notes');
    expect(notes.label.htmlFor).toBe('notes');
  });

  it('describes the control with its help, which takes no tab stop (TM-041, L2-048)', async () => {
    const { name } = await open();
    expect(name.description()).toEqual(['Shown on outgoing mail.']);
    expect(name.message.hasAttribute('tabindex')).toBe(false);
    expect(name.message.closest('label')).toBeNull();
    expect(name.control.hasAttribute('aria-invalid')).toBe(false);
  });

  it('keeps the page’s own description of the control (L2-048)', async () => {
    const { notes } = await open();
    expect(notes.control.getAttribute('aria-describedby')!.split(' ')[0]).toBe('outside');
  });

  it('shows an error under its input in place of the help, and keeps what was typed (L2-047, L2-048)', async () => {
    const { name, held, settle } = await open();
    type(name.control, 'quinntyne@home');
    held.error.set('Enter a display name.');
    await settle();
    expect(name.description()).toEqual(['Enter a display name.']);
    expect(name.message.getAttribute('role')).toBe('status');
    expect(name.message.classList).toContain('inline-message--error');
    expect(name.control.getAttribute('aria-invalid')).toBe('true');
    expect(name.control.value).toBe('quinntyne@home');
    expect(name.control.compareDocumentPosition(name.message) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    held.error.set('');
    await settle();
    expect(name.description()).toEqual(['Shown on outgoing mail.']);
    expect(name.message.classList).toContain('inline-message--hint');
    expect(name.control.hasAttribute('aria-invalid')).toBe(false);
  });

  it('keeps the status region in place without words, and describes nothing with it (L2-048)', async () => {
    const { name, held, settle } = await open();
    const region = name.message;
    held.help.set('');
    await settle();
    expect(region.isConnected).toBe(true);
    expect(region.textContent).toBe('');
    expect(name.control.hasAttribute('aria-describedby')).toBe(false);
  });

  it('counts what is typed against the limit, read with the control and not on every key (L2-048)', async () => {
    const { name, held, settle } = await open();
    expect(name.counter()).toBeNull();
    held.limit.set(40);
    await settle();
    expect(name.description()).toEqual(['Shown on outgoing mail.', '3 of 40']);
    expect(name.counter()!.closest('[role="status"], [aria-live]')).toBeNull();
    type(name.control, 'Sam Okafor');
    await settle();
    expect(name.counter()!.textContent!.trim()).toBe('10 of 40');
  });

  it('counts a value the page sets, by binding or through Angular forms (L2-047)', async () => {
    const { name, notes, held, settle } = await open();
    held.limit.set(40);
    held.value.set('Avery');
    await settle();
    expect(name.counter()!.textContent!.trim()).toBe('5 of 40');
    held.reactive.setValue('Thank you.');
    await settle();
    expect(notes.counter()!.textContent!.trim()).toBe('10 of 200');
    held.reactive.reset();
    await settle();
    expect(notes.counter()!.textContent!.trim()).toBe('3 of 200');
  });

  it('marks a required field in its label and on the native control (L2-047, L2-048)', async () => {
    const { name, zone, held, settle } = await open();
    expect(name.control.required).toBe(false);
    expect(zone.control.required).toBe(true);
    expect(zone.label.textContent!.trim()).toBe('Time zone (required)');
    held.required.set(true);
    await settle();
    expect(name.control.required).toBe(true);
    expect(name.label.textContent!.trim()).toBe('Name (required)');
    held.required.set(false);
    await settle();
    expect(name.control.required).toBe(false);
    expect(name.label.textContent!.trim()).toBe('Name');
  });

  it('gives a template reference to the control its value (L2-047)', async () => {
    const { name, held, settle } = await open();
    type(name.control, 'Sam Okafor');
    name.control.dispatchEvent(new Event('blur'));
    await settle();
    expect(held.seen).toBe('Sam Okafor');
  });

  it('leaves the value, the validation and the disabling of a control to Angular forms (L2-047)', async () => {
    const { notes, zone, held, settle } = await open();
    expect(notes.control.value).toBe('Sam');
    type(notes.control, 'Sam Okafor');
    expect(held.reactive.value).toBe('Sam Okafor');
    held.reactive.disable();
    await settle();
    expect(notes.control.disabled).toBe(true);

    expect(zone.control.value).toBe('Toronto');
    zone.control.value = 'London';
    zone.control.dispatchEvent(new Event('change'));
    expect(held.model).toBe('London');
  });
});
