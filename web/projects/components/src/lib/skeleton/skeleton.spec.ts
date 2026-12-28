// Traces to: TM-041, TM-042, L2-048
import { TestBed } from '@angular/core/testing';
import { render } from '../../testing/testing';
import { Skeleton } from './skeleton';

const variants = ['text', 'title', 'circle', 'rectangle', 'row'] as const;

const shapes = (host: Element) => [...host.querySelectorAll('.skeleton')].map((bone) => bone.className);

describe('Skeleton', () => {
  afterEach(() => document.body.replaceChildren());

  it('draws the shapes of each variant, a line of text unless told otherwise (TM-042)', async () => {
    const unset = TestBed.createComponent(Skeleton);
    await unset.whenStable();
    expect(shapes(unset.nativeElement)).toEqual(['skeleton skeleton--text']);
    const { host, set } = await render(Skeleton, { inputs: { variant: 'text' } });
    for (const variant of variants) {
      await set({ variant });
      expect([...host.classList].sort()).toEqual(['skeleton-group', `skeleton-group--${variant}`]);
      expect(shapes(host)).toEqual(
        variant === 'row'
          ? ['skeleton skeleton--row', 'skeleton skeleton--text']
          : [`skeleton skeleton--${variant}`],
      );
    }
  });

  it('reserves as many lines of text as are coming, and at least one (TM-042)', async () => {
    const { host, set } = await render(Skeleton, { inputs: { lines: 3, variant: 'text' } });
    expect(shapes(host)).toHaveLength(3);
    for (const lines of [0, -2, Number.NaN]) {
      await set({ lines });
      expect(shapes(host)).toHaveLength(1);
    }
    await set({ lines: 3, variant: 'title' });
    expect(shapes(host)).toHaveLength(1);
  });

  it('marks the region busy and hides every bone from assistive technology (TM-041, L2-048)', async () => {
    const { host, set } = await render(Skeleton, { inputs: { variant: 'text' } });
    for (const variant of variants) {
      await set({ variant });
      const bones = [...host.querySelectorAll('.skeleton')];
      expect(bones.length).toBeGreaterThan(0);
      for (const bone of bones) {
        expect(bone.getAttribute('aria-hidden')).toBe('true');
        expect(bone.closest('[aria-busy="true"]')).not.toBeNull();
      }
    }
  });

  it('adds no tab stop (TM-041, L2-048)', async () => {
    const { host, set } = await render(Skeleton, { inputs: { variant: 'text', label: 'Loading mail' } });
    for (const variant of variants) {
      await set({ variant });
      expect(host.querySelector('[tabindex], a, button, input')).toBeNull();
      expect(host.hasAttribute('tabindex')).toBe(false);
    }
  });

  it('says nothing unless the region is given words (L2-048)', async () => {
    const { host } = await render(Skeleton);
    expect(host.querySelector('[role="status"]')).toBeNull();
    expect(host.textContent!.trim()).toBe('');
  });

  it('says a given wait once, from a status region outside the busy one (TM-041, L2-048)', async () => {
    const { host, get } = await render(Skeleton, { inputs: { label: 'Loading mail', variant: 'row' } });
    const status = get('[role="status"]');
    // A busy region may hold its changes back, so the words cannot live inside it.
    expect(status.closest('[aria-busy="true"]')).toBeNull();
    expect(status.textContent!.trim()).toBe('');
    const said: string[] = [];
    const watch = new MutationObserver(() => said.push(status.textContent!.trim()));
    watch.observe(status, { subtree: true, childList: true, characterData: true });
    await vi.waitFor(() => expect(status.textContent!.trim()).toBe('Loading mail'));
    await new Promise((done) => setTimeout(done, 250));
    watch.disconnect();
    expect(said).toEqual(['Loading mail']);
  });

  it('can be removed before it has spoken (L2-048)', async () => {
    const { fixture } = await render(Skeleton, { inputs: { label: 'Loading mail' } });
    expect(() => fixture.destroy()).not.toThrow();
  });
});
