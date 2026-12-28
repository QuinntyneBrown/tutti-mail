// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FieldControl } from '../form-field/field-control';
import { TextField } from './text-field';

@Component({
  imports: [FieldControl, ReactiveFormsModule, TextField],
  templateUrl: './text-field.spec.html',
  styleUrl: './text-field.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly help = signal('');
  readonly error = signal('');
  readonly readonly = signal(false);
  readonly required = signal(false);
  readonly name = new FormControl('Sam', { nonNullable: true });
  readonly password = new FormControl('', { nonNullable: true });
  readonly delay = new FormControl(10);
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const fields = [...root.querySelectorAll<HTMLElement>('tm-text-field')];
  const field = (index: number) => ({
    host: fields[index],
    label: fields[index].querySelector('label')!,
    control: fields[index].querySelector('input')!,
    reveal: () => fields[index].querySelector('button'),
    description() {
      const ids = this.control.getAttribute('aria-describedby')?.split(' ') ?? [];
      return ids.map((id) => document.getElementById(id)!.textContent!.trim());
    },
  });
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    name: field(0),
    password: field(1),
    username: field(2),
    find: field(3),
    delay: field(4),
    // A change of the control's own attributes is seen in a microtask, and then drawn.
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

function type(control: HTMLInputElement, value: string) {
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('TextField', () => {
  afterEach(() => document.body.replaceChildren());

  it('names each native input with a label that stays in view (TM-041, L2-048)', async () => {
    const { name, password, username, find, delay } = await open();
    for (const field of [name, password, username, find, delay]) {
      expect(field.label.control).toBe(field.control);
      expect(field.host.classList).toContain('form-field');
    }
    expect(find.label.textContent!.trim()).toBe('Find');
  });

  it('leaves typing, Home, End and paste to the browser (TM-041, L2-048)', async () => {
    const { name } = await open();
    for (const key of ['Home', 'End', 'Enter', 'Escape', 'a']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      name.control.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    name.control.dispatchEvent(paste);
    expect(paste.defaultPrevented).toBe(false);
    expect(name.control.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps the native type, and Angular forms have its value (L2-047)', async () => {
    const { name, delay, held } = await open();
    expect(delay.control.type).toBe('number');
    type(delay.control, '30');
    expect(held.delay.value).toBe(30);
    type(name.control, 'Sam Okafor');
    expect(held.name.value).toBe('Sam Okafor');
  });

  it('shows and hides a password with a named button after the input (TM-041, L2-048)', async () => {
    const { password, name, held, settle } = await open();
    expect(name.reveal()).toBeNull();
    const button = password.reveal()!;
    expect(button.type).toBe('button');
    expect(button.textContent!.trim()).toBe('Show');
    expect(button.getAttribute('aria-label')).toBe('Show password');
    expect(button.getAttribute('aria-controls')).toBe(password.control.id);
    expect(password.control.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    type(password.control, 'correct horse');
    button.focus();
    button.click();
    await settle();
    expect(password.control.type).toBe('text');
    expect(button.textContent!.trim()).toBe('Hide');
    expect(button.getAttribute('aria-label')).toBe('Hide password');
    expect(document.activeElement).toBe(button);
    expect(held.password.value).toBe('correct horse');

    button.click();
    await settle();
    expect(password.control.type).toBe('password');
    expect(button.textContent!.trim()).toBe('Show');
    expect(password.control.value).toBe('correct horse');
  });

  it('keeps a password to the password manager, and out of spelling checks (L2-048)', async () => {
    const { password, form, settle } = await open();
    expect(password.control.autocomplete).toBe('current-password');
    expect(password.control.getAttribute('spellcheck')).toBe('false');
    expect(password.control.getAttribute('autocapitalize')).toBe('off');
    password.reveal()!.click();
    await settle();
    form.requestSubmit();
    await settle();
    expect(password.control.type).toBe('password');
    expect(password.reveal()!.textContent!.trim()).toBe('Show');
  });

  it('disables the reveal button with its input (L2-047)', async () => {
    const { password, held, settle } = await open();
    held.password.disable();
    await settle();
    expect(password.reveal()!.disabled).toBe(true);
    held.password.enable();
    await settle();
    expect(password.reveal()!.disabled).toBe(false);
  });

  it('reads the prefix and suffix with the input, before the help and count (L2-048)', async () => {
    const { username } = await open();
    expect(username.description()).toEqual(['@', '@home.arpa', 'Letters and numbers.', '3 of 40']);
  });

  it('draws an icon beside the input that says nothing (L2-048)', async () => {
    const { find, name } = await open();
    const icon = find.host.querySelector('svg')!;
    expect(icon.getAttribute('aria-hidden')).toBe('true');
    expect(find.control.hasAttribute('aria-describedby')).toBe(false);
    expect(name.host.querySelector('svg')).toBeNull();
  });

  it('marks required, invalid and readonly on the native input (L2-047, L2-048)', async () => {
    const { name, held, settle } = await open();
    held.required.set(true);
    held.readonly.set(true);
    held.error.set('Enter a display name.');
    await settle();
    expect(name.control.required).toBe(true);
    expect(name.label.textContent!.trim()).toBe('Name (required)');
    expect(name.control.readOnly).toBe(true);
    expect(name.control.disabled).toBe(false);
    expect(name.control.value).toBe('Sam');
    expect(name.control.getAttribute('aria-invalid')).toBe('true');
    expect(name.description()).toEqual(['Enter a display name.']);
  });

  it('draws the input at three sizes, medium unless told otherwise (TM-042)', async () => {
    const { name, find, delay } = await open();
    expect([...name.control.classList]).not.toContain('control--sm');
    expect([...name.control.classList]).not.toContain('control--lg');
    expect(find.control.classList).toContain('control--lg');
    expect(delay.control.classList).toContain('control--sm');
  });
});
