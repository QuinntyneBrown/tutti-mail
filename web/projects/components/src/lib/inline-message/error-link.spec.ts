// Traces to: TM-041, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ErrorLink } from './error-link';

@Component({
  imports: [ErrorLink],
  templateUrl: './error-link.spec.html',
  styleUrl: './error-link.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly control = signal('address');
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  return {
    held: fixture.componentInstance,
    link: root.querySelector('a')!,
    input: root.querySelector('input')!,
    settle: () => fixture.whenStable(),
  };
}

/** Clicks, as Enter on a link does, and says whether the browser would still follow the link. */
function follow(link: Element, init: MouseEventInit = {}): boolean {
  let followed = false;
  const seen = (event: Event) => {
    followed = !event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener('click', seen, { once: true });
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  return followed;
}

describe('ErrorLink', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native link to the control, drawn as an error and named by its words (TM-041, L2-048)', async () => {
    const { link } = await open();
    expect([...link.classList].sort()).toEqual(['inline-message', 'inline-message--error']);
    expect(link.getAttribute('href')).toBe('#address');
    expect(link.textContent!.trim()).toBe('Enter your address.');
    expect(link.hasAttribute('role')).toBe(false);
    expect(link.hasAttribute('tabindex')).toBe(false);
  });

  it('focuses the control without leaving the address or erasing what was typed (L2-048)', async () => {
    const { link, input } = await open();
    link.focus();
    expect(follow(link)).toBe(false);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe('quinntyne@home');
    expect(input.hasAttribute('tabindex')).toBe(false);
  });

  it('follows a control that changes, and leaves a missing one to the browser (L2-048)', async () => {
    const { link, held, settle } = await open();
    held.control.set('nowhere');
    await settle();
    expect(link.getAttribute('href')).toBe('#nowhere');
    expect(follow(link)).toBe(true);
  });

  it('leaves a click that opens a tab or a window to the browser (TM-041)', async () => {
    const { link, input } = await open();
    expect(follow(link, { ctrlKey: true })).toBe(true);
    expect(follow(link, { metaKey: true })).toBe(true);
    expect(document.activeElement).not.toBe(input);
  });
});
