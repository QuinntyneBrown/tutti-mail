// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render } from '../../testing/testing';
import { ProgressBar, type ProgressBarVariant } from './progress-bar';

@Component({
  imports: [ProgressBar],
  templateUrl: './progress-bar.spec.html',
  styleUrl: './progress-bar.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly value = signal(10);
  readonly variant = signal<ProgressBarVariant>('determinate');
}

const open = (inputs: Record<string, unknown> = {}) =>
  render(ProgressBar, {
    inputs: { label: 'Attachment', value: 42, max: 100, variant: 'determinate', ...inputs },
  });

const words = (element: Element) => element.textContent!.replace(/\s+/g, ' ').trim();

describe('ProgressBar', () => {
  afterEach(() => document.body.replaceChildren());

  it('is determinate unless told otherwise, and takes each variant (TM-042)', async () => {
    const unset = TestBed.createComponent(ProgressBar);
    unset.componentRef.setInput('label', 'Attachment');
    await unset.whenStable();
    expect([...unset.nativeElement.classList].sort()).toEqual(['progress-bar', 'progress-bar--determinate']);
    const { host, set } = await open();
    for (const variant of ['determinate', 'indeterminate', 'label', 'success', 'danger']) {
      await set({ variant });
      expect([...host.classList].sort()).toEqual(['progress-bar', `progress-bar--${variant}`]);
    }
  });

  it('is a native progress bar, named by its visible label, with the value (TM-041, L2-048)', async () => {
    const { set, get } = await open();
    const bar = get<HTMLProgressElement>('progress');
    expect([...bar.labels].map(words)).toEqual(['Attachment']);
    expect([bar.value, bar.max, bar.position]).toEqual([42, 100, 0.42]);
    await set({ value: 512, max: 2048 });
    expect([bar.value, bar.max]).toEqual([25, 100]);
  });

  it('never rounds up to done, and keeps the value inside its range (TM-041)', async () => {
    const { set, get } = await open({ value: 999, max: 1000 });
    const bar = get<HTMLProgressElement>('progress');
    expect(bar.value).toBe(99);
    await set({ value: 1200 });
    expect(bar.value).toBe(100);
    await set({ value: -5 });
    expect(bar.value).toBe(0);
  });

  it('gives no value when the amount or the total is unknown (TM-041, L2-048)', async () => {
    const { set, get, host } = await open({ variant: 'label' });
    const bar = get<HTMLProgressElement>('progress');
    for (const unknown of [
      { value: null },
      { value: undefined },
      { value: NaN },
      { value: 5, max: 0 },
      { value: 5, max: null },
      { value: 5, max: Infinity },
    ]) {
      await set({ max: 100, ...unknown });
      expect(bar.hasAttribute('value'), JSON.stringify(unknown)).toBe(false);
      expect(bar.position).toBe(-1);
      expect(host.querySelector('.progress-bar__amount')).toBeNull();
    }
    // The indeterminate variant ignores any number it is given.
    await set({ variant: 'indeterminate', value: 42, max: 100 });
    expect(bar.hasAttribute('value')).toBe(false);
  });

  it('draws the amount only in the label variant, outside the bar’s name (TM-041, TM-042, L2-048)', async () => {
    const { set, get, host } = await open({ label: 'Uploading' });
    expect(host.querySelector('.progress-bar__amount')).toBeNull();
    await set({ variant: 'label' });
    expect(words(get('.progress-bar__label'))).toBe('Uploading 42%');
    // The value is read from the bar, so the name stays the same while it moves.
    expect(get('.progress-bar__amount').getAttribute('aria-hidden')).toBe('true');
    await set({ value: 43 });
    expect(words(get('.progress-bar__amount'))).toBe('43%');
  });

  it('is full when it succeeded and keeps where it stopped when it failed (TM-042)', async () => {
    const { set, get } = await open({ label: 'Attached', variant: 'success', value: null });
    const bar = get<HTMLProgressElement>('progress');
    expect(bar.value).toBe(100);
    await set({ label: 'Transfer failed', variant: 'danger', value: 42 });
    expect(bar.value).toBe(42);
    await set({ value: null });
    expect(bar.hasAttribute('value')).toBe(false);
  });

  it('says how a transfer ended, once, and nothing for one that had already ended (TM-041, L2-048)', async () => {
    const { set, get } = await open({ label: 'Uploading' });
    const status = get('[role="status"]');
    expect(words(status)).toBe('');
    await set({ value: 80 });
    expect(words(status)).toBe('');
    await set({ variant: 'success', label: 'Attached' });
    expect(words(status)).toBe('Attached');
    await set({ variant: 'determinate', label: 'Uploading' });
    expect(words(status)).toBe('');
    await set({ variant: 'danger', label: 'Transfer failed' });
    expect(words(status)).toBe('Transfer failed');

    document.body.replaceChildren();
    const earlier = await open({ label: 'Attached', variant: 'success' });
    expect(words(earlier.get('[role="status"]'))).toBe('');
    await earlier.set({ label: 'thermostat.pdf attached' });
    expect(words(earlier.get('[role="status"]'))).toBe('');
  });

  it('adds no tab stop and leaves the keyboard focus where it was (TM-041, L2-048)', async () => {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await fixture.whenStable();
    const button = root.querySelector('button')!;
    button.focus();
    for (const variant of ['determinate', 'indeterminate', 'label', 'success', 'danger'] as const) {
      fixture.componentInstance.variant.set(variant);
      fixture.componentInstance.value.update((value) => value + 10);
      await fixture.whenStable();
      expect(document.activeElement).toBe(button);
      expect(root.querySelector('tm-progress-bar :is([tabindex], a, button, input)')).toBeNull();
    }
  });
});
