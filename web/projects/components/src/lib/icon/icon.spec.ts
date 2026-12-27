// Traces to: L2-045, L2-047
import { render } from '../../testing/testing';
import { Icon } from './icon';
import { ICON_NAMES, ICONS } from './icons';

describe('Icon', () => {
  it('draws the shapes of the named icon from the local set (TM-045)', async () => {
    const view = await render(Icon, { inputs: { tmIcon: 'archive' } });
    const shapes = view.host.querySelectorAll('rect, path');
    expect(shapes).toHaveLength(ICONS.archive.length);
    expect(shapes[0].namespaceURI).toBe('http://www.w3.org/2000/svg');
    expect(shapes[1].getAttribute('d')).toBe(ICONS.archive[1][1]['d']);
    expect(view.host.getAttribute('viewBox')).toBe('0 0 24 24');

    await view.set({ tmIcon: 'x' });
    expect(view.host.querySelectorAll('rect')).toHaveLength(0);
    expect(view.host.querySelectorAll('path')).toHaveLength(2);
  });

  it('draws every icon of the set (TM-044)', async () => {
    const view = await render(Icon, { inputs: { tmIcon: ICON_NAMES[0] } });
    for (const name of ICON_NAMES) {
      await view.set({ tmIcon: name });
      expect(view.host.querySelectorAll('circle, line, path, polyline, rect'), name).toHaveLength(ICONS[name].length);
    }
  });

  it('is hidden from assistive technology and takes a size (TM-042)', async () => {
    const view = await render(Icon, { inputs: { tmIcon: 'star', scale: 'md' } });
    expect(view.host.getAttribute('aria-hidden')).toBe('true');
    expect(view.host.classList.contains('icon')).toBe(true);
    await view.set({ scale: 'sm' });
    expect(view.host.classList.contains('icon--sm')).toBe(true);
    await view.set({ scale: 'lg' });
    expect([...view.host.classList]).toEqual(expect.arrayContaining(['icon--lg']));
    expect(view.host.classList.contains('icon--sm')).toBe(false);
  });
});
