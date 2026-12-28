// Traces to: TM-041, TM-042, L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SkipLink } from './skip-link';

@Component({
  imports: [SkipLink],
  templateUrl: './skip-link.spec.html',
  styleUrl: './skip-link.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly target = signal('');
}

async function open() {
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`#${id}`)!;
  const settle = () => fixture.whenStable();
  return { held: fixture.componentInstance, get, link: get<HTMLAnchorElement>('plain'), settle };
}

/** Clicks, as Enter on a link does, and says whether the browser would still follow the link. */
function follow(link: Element, init: MouseEventInit = {}): boolean {
  let followed = false;
  // Records what the component left to the browser, then stops jsdom from trying to navigate.
  const seen = (event: Event) => {
    followed = !event.defaultPrevented;
    event.preventDefault();
  };
  document.addEventListener('click', seen, { once: true });
  link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  return followed;
}

describe('SkipLink', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native anchor to the main landmark, first in the tab order, named Skip to content (TM-041, L2-048)', async () => {
    const { link } = await open();
    expect(link.tagName).toBe('A');
    expect([...link.classList]).toEqual(['skip-link']);
    expect(link.getAttribute('href')).toBe('#main');
    expect(link.getAttribute('tabindex')).toBeNull();
    expect(link.getAttribute('role')).toBeNull();
    expect(link.textContent!.trim()).toBe('Skip to content');
  });

  it('takes its words and its destination from the host (TM-042)', async () => {
    const { get, held, settle } = await open();
    const worded = get('worded');
    expect(worded.textContent!.trim()).toBe('Skip to mail');
    held.target.set('results');
    await settle();
    expect(worded.getAttribute('href')).toBe('#results');
    held.target.set('');
    await settle();
    expect(worded.getAttribute('href')).toBe('#main');
  });

  it('moves focus to the main landmark, without leaving the address (L2-047, L2-048)', async () => {
    const { get, link } = await open();
    const main = get('main');
    const scrolled = vi.fn();
    main.scrollIntoView = scrolled;
    link.focus();
    expect(follow(link)).toBe(false);
    expect(document.activeElement).toBe(main);
    expect(main.getAttribute('tabindex')).toBe('-1');
    expect(scrolled).toHaveBeenCalledWith({ block: 'start' });
  });

  it('leaves a destination that already takes focus as it is (L2-048)', async () => {
    const { get, link, held, settle } = await open();
    held.target.set('search');
    await settle();
    follow(get('worded'));
    const search = get('search');
    expect(document.activeElement).toBe(search);
    expect(search.hasAttribute('tabindex')).toBe(false);
    get('results').setAttribute('tabindex', '0');
    held.target.set('results');
    await settle();
    follow(get('worded'));
    expect(document.activeElement).toBe(get('results'));
    expect(get('results').getAttribute('tabindex')).toBe('0');
    expect(link.getAttribute('href')).toBe('#main');
  });

  it('leaves the link to the browser when there is nothing to focus (L2-048)', async () => {
    const { get, held, settle } = await open();
    held.target.set('nowhere');
    await settle();
    expect(follow(get('worded'))).toBe(true);
  });

  it('leaves a click that opens a tab or a window to the browser (TM-041)', async () => {
    const { get, link } = await open();
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }]) {
      expect(follow(link, init), JSON.stringify(init)).toBe(true);
    }
    expect(document.activeElement).not.toBe(get('main'));
  });
});
