// Traces to: L2-046, L2-047, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { Link, type LinkVariant } from './link';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class Page {}

@Component({
  imports: [Link, RouterLink],
  templateUrl: './link.spec.html',
  styleUrl: './link.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<LinkVariant | ''>('');
  readonly url = signal('#guide');
  readonly disabled = signal(false);
  readonly arrow = signal(false);
  clicks = 0;
  clicked(event: Event) {
    // Stops jsdom from trying to leave the page.
    if ((event.currentTarget as Element).id === 'subject') event.preventDefault();
    this.clicks++;
  }
}

async function open() {
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'inbox', component: Page }])] });
  const fixture = TestBed.createComponent(Host);
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await fixture.whenStable();
  const get = (id: string) => root.querySelector<HTMLAnchorElement>(`#${id}`)!;
  const settle = () => fixture.whenStable();
  return { held: fixture.componentInstance, get, link: get('subject'), settle };
}

const name = (link: Element) => {
  const copy = link.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return copy.textContent!.replace(/\s+/g, ' ').trim();
};

describe('Link', () => {
  afterEach(() => document.body.replaceChildren());

  it('is a native anchor that keeps its destination, so Enter and history are the browser’s (TM-041, L2-048)', async () => {
    const { link, held } = await open();
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('#guide');
    expect(link.getAttribute('role')).toBeNull();
    expect(link.getAttribute('tabindex')).toBeNull();
    expect(name(link)).toBe('settings guide');
    link.click();
    expect(held.clicks).toBe(1);
  });

  it('takes each variant, inline by default (TM-042)', async () => {
    const { link, held, settle } = await open();
    expect([...link.classList].sort()).toEqual(['link', 'link--inline']);
    for (const variant of ['standalone', 'external', 'inline'] as const) {
      held.variant.set(variant);
      await settle();
      expect([...link.classList].sort()).toEqual(['link', `link--${variant}`]);
    }
  });

  it('shows an arrow that is not part of the name (TM-042)', async () => {
    const { link, held, settle } = await open();
    expect(link.textContent).not.toContain('→');
    held.arrow.set(true);
    await settle();
    expect(link.textContent).toBe('settings guide\u00a0→');
    expect(name(link)).toBe('settings guide');
  });

  it('opens an external destination in a new tab and says so, without referrer or opener (TM-042, L2-048)', async () => {
    const { get, link, held, settle } = await open();
    const external = get('external');
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toBe('noopener noreferrer');
    expect(external.textContent).toBe('Help\u00a0↗ (opens in new tab)');
    expect(name(external)).toBe('Help (opens in new tab)');
    expect(link.hasAttribute('target')).toBe(false);
    held.variant.set('external');
    await settle();
    expect(link.getAttribute('target')).toBe('_blank');
    held.variant.set('inline');
    await settle();
    expect(link.hasAttribute('target')).toBe(false);
    expect(link.hasAttribute('rel')).toBe(false);
    expect(name(link)).toBe('settings guide');
  });

  it('has no destination and does nothing while disabled, then gets it back (TM-041, L2-048)', async () => {
    const { link, held, settle } = await open();
    held.disabled.set(true);
    await settle();
    expect(link.hasAttribute('href')).toBe(false);
    expect(link.getAttribute('role')).toBe('link');
    expect(link.getAttribute('aria-disabled')).toBe('true');
    link.click();
    expect(held.clicks).toBe(0);
    held.url.set('#other');
    await settle();
    expect(link.hasAttribute('href')).toBe(false);
    held.disabled.set(false);
    await settle();
    expect(link.getAttribute('href')).toBe('#other');
    expect(link.hasAttribute('role')).toBe(false);
    expect(link.hasAttribute('aria-disabled')).toBe(false);
  });

  it('works with a router link, which it does not follow while disabled (L2-048)', async () => {
    const { get, held, settle } = await open();
    const routed = get('routed');
    const router = TestBed.inject(Router);
    expect(routed.getAttribute('href')).toBe('/inbox');
    held.disabled.set(true);
    await settle();
    expect(routed.hasAttribute('href')).toBe(false);
    routed.click();
    await settle();
    expect(router.url).toBe('/');
    expect(held.clicks).toBe(0);
    held.disabled.set(false);
    await settle();
    expect(routed.getAttribute('href')).toBe('/inbox');
    routed.click();
    await settle();
    expect(router.url).toBe('/inbox');
    expect(held.clicks).toBe(1);
  });

  it('leaves an unsafe address sanitised, as Angular gives it (L2-048)', async () => {
    const { link, held, settle } = await open();
    held.url.set('javascript:alert(1)');
    await settle();
    expect(link.getAttribute('href')).toMatch(/^unsafe:/);
    held.disabled.set(true);
    await settle();
    held.disabled.set(false);
    await settle();
    expect(link.getAttribute('href')).toMatch(/^unsafe:/);
  });
});
