// Traces to: TM-041, TM-042, L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { InlineMessage, type InlineMessageVariant } from './inline-message';

@Component({
  imports: [InlineMessage],
  templateUrl: './inline-message.spec.html',
  styleUrl: './inline-message.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<InlineMessageVariant | ''>('');
  readonly words = signal('Shown on outgoing mail.');
}

async function open(variant: InlineMessageVariant | '' = '') {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.variant.set(variant);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  return {
    held: fixture.componentInstance,
    message: root.querySelector('small')!,
    input: root.querySelector('input')!,
    settle: () => fixture.whenStable(),
  };
}

describe('InlineMessage', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native small element with the words it is given, a hint unless told otherwise (TM-042)', async () => {
    const { message } = await open();
    expect([...message.classList].sort()).toEqual(['inline-message', 'inline-message--hint']);
    expect(message.textContent!.trim()).toBe('Shown on outgoing mail.');
    expect(message.children).toHaveLength(0);
  });

  it('takes each of the guide’s variants, one at a time (TM-042)', async () => {
    const { message, held, settle } = await open();
    for (const variant of ['error', 'success', 'hint'] as const) {
      held.variant.set(variant);
      await settle();
      expect([...message.classList].sort(), variant).toEqual(['inline-message', `inline-message--${variant}`]);
    }
  });

  it('is read with its control through aria-describedby (TM-041, L2-048)', async () => {
    const { message, input } = await open('error');
    expect(message.id).toBe('name-help');
    expect(input.getAttribute('aria-describedby')).toBe(message.id);
    expect(message.closest('[aria-hidden]')).toBeNull();
    expect(message.closest('label')).toBeNull();
  });

  it('is a polite status region before its words change, so a new error or success is heard (L2-048)', async () => {
    const { message, held, settle } = await open();
    expect(message.getAttribute('role')).toBe('status');
    held.variant.set('success');
    held.words.set('Name saved.');
    await settle();
    expect(message.getAttribute('role')).toBe('status');
    expect(message.textContent!.trim()).toBe('Name saved.');
  });

  it('adds no tab stop and leaves what was typed alone (TM-041)', async () => {
    const { message, input, held, settle } = await open();
    input.value = 'quinntyne@home';
    input.focus();
    held.variant.set('error');
    held.words.set('Enter the whole address.');
    await settle();
    expect(message.hasAttribute('tabindex')).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('quinntyne@home');
  });
});
