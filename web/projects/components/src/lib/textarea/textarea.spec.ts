// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField } from '../form-field/form-field';
import { press } from '../../testing/testing';
import { Textarea } from './textarea';

@Component({
  imports: [FormField, ReactiveFormsModule, Textarea],
  templateUrl: './textarea.spec.html',
  styleUrl: './textarea.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly grow = signal(true);
  readonly error = signal('');
  readonly readonly = signal(false);
  readonly sendKey = signal(true);
  readonly body = new FormControl('Thank you.', { nonNullable: true });
  sent = 0;
}

// jsdom lays nothing out: each line of the value is 20 px, as a browser would report it.
function layOut(box: HTMLTextAreaElement) {
  Object.defineProperty(box, 'scrollHeight', {
    configurable: true,
    get: () => 20 * Math.max(Number(box.getAttribute('rows')), box.value.split('\n').length),
  });
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  const boxes = [...root.querySelectorAll('textarea')];
  boxes.forEach(layOut);
  await fixture.whenStable();
  const [message, note, bare] = boxes;
  return {
    held: fixture.componentInstance,
    form: root.querySelector('form')!,
    message,
    note,
    bare,
    label: root.querySelector('label')!,
    described: () =>
      (message.getAttribute('aria-describedby')?.split(' ') ?? []).map((id) =>
        document.getElementById(id)!.textContent!.trim(),
      ),
    counter: () => root.querySelectorAll('.form-field__counter'),
    settle: async () => {
      await new Promise((done) => setTimeout(done));
      await fixture.whenStable();
    },
  };
}

function type(box: HTMLTextAreaElement, value: string) {
  box.value = value;
  box.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Textarea', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native textarea named by its field, three lines tall (TM-041, L2-048)', async () => {
    const { message, label } = await open();
    expect(label.control).toBe(message);
    expect(message.classList).toContain('control');
    expect(message.classList).toContain('textarea');
    expect(message.rows).toBe(3);
    expect(message.value).toBe('Thank you.');
  });

  it('never draws fewer than two lines (TM-042)', async () => {
    const { note, bare } = await open();
    expect(note.rows).toBe(2);
    expect(bare.rows).toBe(5);
  });

  it('leaves Enter and Tab to the browser (TM-041, L2-048)', async () => {
    const { message, held } = await open();
    expect(press(message, 'Enter')).toBe(true);
    expect(press(message, 'Enter', { shiftKey: true })).toBe(true);
    expect(press(message, 'Tab')).toBe(true);
    expect(press(message, 'Escape')).toBe(true);
    expect(message.hasAttribute('tabindex')).toBe(false);
    expect(held.sent).toBe(0);
  });

  it('sends on Ctrl or Command and Enter where the page asks for it (L2-048)', async () => {
    const { message, held } = await open();
    expect(press(message, 'Enter', { ctrlKey: true })).toBe(false);
    expect(press(message, 'Enter', { metaKey: true })).toBe(false);
    expect(held.sent).toBe(2);
  });

  it('does not send while composing, on a held key, readonly or unasked (L2-048)', async () => {
    const { message, note, held, settle } = await open();
    expect(press(message, 'Enter', { ctrlKey: true, isComposing: true })).toBe(true);
    expect(press(message, 'Enter', { ctrlKey: true, shiftKey: true })).toBe(true);
    // A held key is still taken, so that no page around it sends a second time.
    expect(press(message, 'Enter', { ctrlKey: true, repeat: true })).toBe(false);
    expect(press(note, 'Enter', { ctrlKey: true })).toBe(true);
    held.readonly.set(true);
    await settle();
    expect(press(message, 'Enter', { ctrlKey: true })).toBe(true);
    expect(held.sent).toBe(0);
  });

  it('grows and shrinks with what is typed (TM-042)', async () => {
    const { message } = await open();
    expect(message.classList).toContain('textarea--grow');
    expect(message.style.height).toBe('60px');
    type(message, 'a\nb\nc\nd\ne\nf');
    expect(message.style.height).toBe('120px');
    type(message, 'a');
    expect(message.style.height).toBe('60px');
  });

  it('grows for a value that Angular forms write (L2-047)', async () => {
    const { message, held, settle } = await open();
    held.body.setValue('1\n2\n3\n4');
    await settle();
    expect(message.style.height).toBe('80px');
  });

  it('goes back to its own height when its form is reset (L2-047)', async () => {
    const { bare, form, settle } = await open();
    type(bare, '1\n2\n3\n4\n5\n6\n7');
    expect(bare.style.height).toBe('140px');
    form.reset();
    await settle();
    expect(bare.style.height).toBe('100px');
  });

  it('keeps the height the reader gave it unless it grows (TM-042)', async () => {
    const { note, message, held, settle } = await open();
    type(note, '1\n2\n3\n4\n5');
    expect(note.style.height).toBe('');
    expect(note.classList).not.toContain('textarea--grow');
    held.grow.set(false);
    await settle();
    expect(message.style.height).toBe('');
  });

  it('counts with its field, and keeps the native limit (L2-048)', async () => {
    const { note, described, counter, settle } = await open();
    expect(note.maxLength).toBe(200);
    expect(counter()[0].textContent!.trim()).toBe('10 of 200');
    expect(note.getAttribute('aria-describedby')).toBe(counter()[0].id);
    type(note, 'Thank you,\nSam');
    await settle();
    expect(counter()[0].textContent!.trim()).toBe('14 of 200');
    expect(described()).toEqual([]);
  });

  it('marks invalid, readonly and disabled on the native textarea (L2-047, L2-048)', async () => {
    const { message, held, described, settle } = await open();
    held.error.set('Write a message before sending.');
    held.readonly.set(true);
    await settle();
    expect(message.getAttribute('aria-invalid')).toBe('true');
    expect(described()).toEqual(['Write a message before sending.']);
    expect(message.readOnly).toBe(true);
    expect(message.disabled).toBe(false);
    held.body.disable();
    await settle();
    expect(message.disabled).toBe(true);
  });
});
