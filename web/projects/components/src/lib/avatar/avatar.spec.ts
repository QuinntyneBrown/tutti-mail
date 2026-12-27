// Traces to: L2-045, L2-046, L2-047, L2-048
import { render } from '../../testing/testing';
import { Avatar } from './avatar';

const picture = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
const open = (inputs: Record<string, unknown> = {}) => render(Avatar, { inputs });
const portrait = (host: HTMLElement) => host.querySelector('.avatar__portrait')!;
const classes = (element: Element) => [...element.classList].sort();

describe('Avatar', () => {
  it('draws the initials of a name, hidden from assistive technology by default (TM-042, L2-048)', async () => {
    const { host } = await open({ name: 'Sam Okafor' });
    expect(classes(host)).toEqual(['avatar', 'avatar--initials', 'avatar--md']);
    expect(portrait(host).textContent!.trim()).toBe('SO');
    expect(portrait(host).getAttribute('aria-hidden')).toBe('true');
    expect(portrait(host).hasAttribute('role')).toBe(false);
  });

  it('takes at most two initials, from a name or else an address (TM-042)', async () => {
    const { host, set } = await open({ name: 'avery quinn chen', address: 'avery@home.arpa' });
    const letters = () => portrait(host).textContent!.trim();
    expect(letters()).toBe('AQ');
    await set({ name: ' (Sam) ' });
    expect(letters()).toBe('S');
    await set({ name: '  ' });
    expect(letters()).toBe('AH');
    await set({ name: 'Émile' });
    expect(letters()).toBe('É');
  });

  it('keeps one label colour for one address, or takes the one given (TM-042, L2-047)', async () => {
    const tone = (host: HTMLElement) => classes(portrait(host)).find((name) => name.startsWith('avatar__portrait--'));
    const first = await open({ name: 'Sam', address: 'sam@home.arpa' });
    const second = await open({ name: 'Sam Okafor', address: 'SAM@home.arpa' });
    expect(tone(second.host)).toBe(tone(first.host));
    const given = await open({ name: 'Sam', tone: 'teal' });
    expect(tone(given.host)).toBe('avatar__portrait--teal');
  });

  it('shows the person icon when there is nothing to take initials from (TM-042, L2-048)', async () => {
    const { host, set } = await open({ name: '' });
    expect(classes(host)).toContain('avatar--icon');
    expect(portrait(host).querySelector('svg.icon')).not.toBeNull();
    expect(portrait(host).textContent!.trim()).toBe('');
    expect([...portrait(host).classList].some((name) => name.startsWith('avatar__portrait--'))).toBe(false);
    await set({ name: '...' });
    expect(classes(host)).toContain('avatar--icon');
  });

  it('draws a picture with an empty alternative when decorative (TM-042, L2-048)', async () => {
    const { host } = await open({ name: 'Sam Okafor', src: picture });
    expect(classes(host)).toContain('avatar--image');
    const image = host.querySelector('img')!;
    expect(image.getAttribute('src')).toBe(picture);
    expect(image.getAttribute('alt')).toBe('');
    expect(portrait(host).textContent!.trim()).toBe('');
  });

  it('falls back to the initials when the picture does not load, and tries a new one (L2-045)', async () => {
    const { host, set, fixture } = await open({ name: 'Sam Okafor', src: picture });
    host.querySelector('img')!.dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(host.querySelector('img')).toBeNull();
    expect(portrait(host).textContent!.trim()).toBe('SO');
    await set({ src: `${picture}#2` });
    expect(host.querySelector('img')).not.toBeNull();
  });

  it('gives a labelled portrait one name, without the initials after it (TM-042, L2-048)', async () => {
    const { host, set } = await open({ name: 'Sam Okafor', label: 'Sam Okafor' });
    expect(portrait(host).getAttribute('role')).toBe('img');
    expect(portrait(host).getAttribute('aria-label')).toBe('Sam Okafor');
    expect(portrait(host).hasAttribute('aria-hidden')).toBe(false);
    expect(host.querySelector('.avatar__initials')!.getAttribute('aria-hidden')).toBe('true');
    await set({ name: '' });
    expect(portrait(host).getAttribute('aria-label')).toBe('Sam Okafor');
  });

  it('names a labelled picture through its alternative text (TM-042, L2-048)', async () => {
    const { host } = await open({ src: picture, label: 'Tutti' });
    expect(host.querySelector('img')!.getAttribute('alt')).toBe('Tutti');
    expect(portrait(host).hasAttribute('role')).toBe(false);
    expect(portrait(host).hasAttribute('aria-hidden')).toBe(false);
  });

  it('says the status in words after the portrait, with a decorative dot (TM-042, L2-048)', async () => {
    const { host } = await open({ name: 'Sam Okafor' });
    expect(host.querySelector('.avatar__status')).toBeNull();
    const held = await open({ name: 'Sam Okafor', status: 'Online' });
    expect(classes(held.host)).toContain('avatar--status');
    const status = held.host.querySelector('.avatar__status')!;
    expect(status.closest('[aria-hidden]')).toBeNull();
    expect(status.querySelector('[aria-hidden="true"]')!.textContent).toBe('●');
    expect(status.textContent!.replace('●', '').trim()).toBe('Online');
    expect(portrait(held.host).nextElementSibling).toBe(status);
  });

  it('comes in four sizes (TM-042, L2-046)', async () => {
    const { host, set } = await open({ name: 'Sam', size: 'xs' });
    for (const size of ['xs', 'sm', 'md', 'lg']) {
      await set({ size });
      expect(classes(host)).toContain(`avatar--${size}`);
    }
  });

  it('stays outside the tab order in every variant (TM-041, L2-048)', async () => {
    for (const inputs of [{ name: 'Sam' }, {}, { src: picture, label: 'Sam' }, { name: 'Sam', status: 'Online' }]) {
      const { host } = await open(inputs);
      expect(host.querySelectorAll('[tabindex], a, button, input')).toHaveLength(0);
      expect(host.hasAttribute('tabindex')).toBe(false);
    }
  });
});
