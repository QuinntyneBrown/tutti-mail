// Traces to: TM-041, TM-042, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { render } from '../../testing/testing';
import { Spinner, type SpinnerVariant } from './spinner';

@Component({
  imports: [Spinner],
  templateUrl: './spinner.spec.html',
  styleUrl: './spinner.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly pending = signal(false);
  readonly variant = signal<SpinnerVariant>('standalone');
  readonly label = signal('Sending…');
}

const classes = (element: Element) => [...element.classList].sort();

/** What a screen reader gets from the element: its text without the hidden parts. */
const spoken = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent!.trim();
};

describe('Spinner', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a medium standalone ring unless told otherwise, and takes each variant and size (TM-042)', async () => {
    const { host, set, get } = await render(Spinner, { inputs: { label: 'Loading mail', variant: 'standalone', size: 'md' } });
    const unset = TestBed.createComponent(Spinner);
    unset.componentRef.setInput('label', 'Loading mail');
    await unset.whenStable();
    expect(classes(unset.nativeElement)).toEqual(['spinner', 'spinner--md', 'spinner--standalone']);
    for (const variant of ['standalone', 'inline']) {
      for (const size of ['sm', 'md', 'lg']) {
        await set({ variant, size });
        expect(classes(host)).toEqual(['spinner', `spinner--${size}`, `spinner--${variant}`].sort());
        expect(get('.spinner__ring').getAttribute('aria-hidden')).toBe('true');
      }
    }
  });

  it('shows its words only when inline, and always names the wait (TM-041, L2-048)', async () => {
    const { host, set, get } = await render(Spinner, { inputs: { label: 'Loading mail', variant: 'standalone' } });
    expect(host.querySelector('.spinner__label')).toBeNull();
    await vi.waitFor(() => expect(spoken(host)).toBe('Loading mail'));
    await set({ variant: 'inline' });
    expect(get('.spinner__label').textContent!.trim()).toBe('Loading mail');
    // The visible copy is not read a second time.
    expect(spoken(host)).toBe('Loading mail');
  });

  it('is an empty status region first, then says the action once (TM-041, L2-048)', async () => {
    const { host } = await render(Spinner, { inputs: { label: 'Sending…', variant: 'inline' } });
    expect(host.getAttribute('role')).toBe('status');
    expect(spoken(host)).toBe('');
    const said: string[] = [];
    const watch = new MutationObserver(() => said.push(spoken(host)));
    watch.observe(host, { subtree: true, childList: true, characterData: true });
    await vi.waitFor(() => expect(spoken(host)).toBe('Sending…'));
    await new Promise((done) => setTimeout(done, 250));
    watch.disconnect();
    expect(said).toEqual(['Sending…']);
  });

  it('adds no tab stop and leaves the keyboard focus where it was (TM-041, L2-048)', async () => {
    const fixture = TestBed.createComponent(Host);
    const root = fixture.nativeElement as HTMLElement;
    document.body.append(root);
    await fixture.whenStable();
    const button = root.querySelector('button')!;
    button.focus();
    for (const [pending, variant] of [[true, 'standalone'], [true, 'inline'], [false, 'inline']] as const) {
      fixture.componentInstance.pending.set(pending);
      fixture.componentInstance.variant.set(variant);
      await fixture.whenStable();
      expect(document.activeElement).toBe(button);
      expect(root.querySelector('tm-spinner [tabindex], tm-spinner[tabindex], tm-spinner :is(a, button, input)')).toBeNull();
    }
  });

  it('can be removed before it has spoken (L2-048)', async () => {
    const { fixture } = await render(Spinner, { inputs: { label: 'Loading mail' } });
    expect(() => fixture.destroy()).not.toThrow();
  });
});
