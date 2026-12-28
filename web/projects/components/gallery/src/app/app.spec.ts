// Traces to: L2-046, L2-047
import { TestBed } from '@angular/core/testing';
import { registry, storyNames } from '../registry';
import { App, GALLERY_ADDRESS } from './app';

async function open(address: string) {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: GALLERY_ADDRESS, useValue: address }] });
  const fixture = TestBed.createComponent(App);
  const host = fixture.nativeElement as HTMLElement;
  await vi.waitFor(async () => {
    await fixture.whenStable();
    expect(host.querySelector('[data-ready]')).not.toBeNull();
  });
  return host;
}

describe('gallery', () => {
  afterEach(() => delete document.documentElement.dataset['theme']);

  // Each component gets its own result and the same timeout as the library grows.
  for (const [id, load] of Object.entries(registry)) {
    it(`draws every ${id} story by its address (TM-042)`, async () => {
      const names = storyNames(await load());
      expect(names.length, id).toBeGreaterThan(0);
      expect(new Set(names).size, id).toBe(names.length);
      for (const name of names) {
        expect(name.trim(), id).not.toBe('');
        const host = await open(`?story=${id}/${name}`);
        expect(host.querySelector('[data-story] > * > *'), `${id}/${name}`).not.toBeNull();
        expect(host.querySelector('h1')?.textContent).toBe(`${id}/${name}`);
      }
    });
  }

  it('shows a story in either theme (TM-042)', async () => {
    await open('?story=icon/md&theme=dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    await open('?story=icon/md');
    expect(document.documentElement.dataset['theme']).toBe('light');
  });

  it('lists every story with its address (TM-041)', async () => {
    const host = await open('');
    const links = [...host.querySelectorAll('a')].map((link) => link.getAttribute('href'));
    expect(links).toContain('?story=icon/all');
    expect(links).toContain('?story=icon/all&theme=dark');
    const addresses = new Set(links);
    for (const [id, load] of Object.entries(registry)) {
      for (const name of storyNames(await load())) {
        const address = `?story=${id}/${name}`;
        expect(addresses.has(address), address).toBe(true);
        expect(addresses.has(`${address}&theme=dark`), `${address} in Night`).toBe(true);
      }
    }
  });

  it('says so when no story has the address (L2-047)', async () => {
    for (const address of ['?story=icon/none', '?story=nothing/md', '?story=constructor/x']) {
      expect((await open(address)).querySelector('h1')?.textContent).toContain('No such story');
    }
  });
});
